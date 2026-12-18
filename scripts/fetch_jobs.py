#!/usr/bin/env python3
"""
Daily job fetcher for job-scanner.

Pulls open positions from each company's public job-board API (see
config/companies.json) ONCE, then filters that same pool separately per
person profile (see PROFILES below) - e.g. entry-level SDE-1 for Nithin,
SDE-2 for Jaswanth - in South Indian tech hubs. Dedupes against
previously-seen postings per profile and writes one JSON file per person
for the dashboard to render.
"""
import html as htmllib
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
CONFIG_PATH = ROOT / "config" / "companies.json"
SEEN_PATH = ROOT / "data" / "seen.json"
DATA_DIR = ROOT / "public" / "data"

HEADERS = {"User-Agent": "job-scanner/1.0 (personal job search tool)"}
TIMEOUT = 20

# --- shared filtering building blocks ---------------------------------------

LOCATION_INCLUDE = re.compile(
    r"\b(hyderabad|bengaluru|bangalore|india)\b", re.IGNORECASE
)

# The job families both profiles care about (SDE/SWE and close synonyms).
ROLE_FAMILY_INCLUDE = re.compile(
    r"\b(software\s*(development\s*|dev\s*)?engineer(ing)?(\s*(in|-)\s*test)?|"
    r"system(s)?\s*(development\s*|dev\s*)?engineer|"
    r"engineer,\s*software|"
    r"software\s*developer|application\s*(software\s*)?(engineer|developer)|"
    r"sde|swe|sdet|member\s*of\s*technical\s*staff|mts|"
    r"(back[- ]?end|front[- ]?end|full[- ]?stack|web|java|python|golang|node(\.?js)?|react|mobile|"
    r"android|ios)\s*(software\s*)?(engineer|developer)|"
    r"platform\s*engineer|devops\s*engineer|cloud\s*engineer|"
    r"(graduate|trainee)\s*(software\s*)?engineer)\b",
    re.IGNORECASE,
)

# Seniority words that disqualify a role for EITHER profile - nobody here is
# looking for Staff/Principal/Manager-track postings.
SENIORITY_EXCLUDE = re.compile(
    r"\b(senior|sr\.?|staff|principal|lead|manager|director|architect|"
    r"intermediate|intern(ship)?|vp|head\s*of)\b",
    re.IGNORECASE,
)

# Level markers glued to "Engineer/Developer/SDE/SWE", e.g. "...Engineer II",
# "SDE-2", "SDE III", "Engineer-Test". Grouped by numeral so each profile can
# require/exclude the levels it cares about.
LEVEL1_MARKER = re.compile(r"(engineer|developer|sde|swe)\s*[-,]?\s*(i|1)\b", re.IGNORECASE)
LEVEL2_MARKER = re.compile(r"(engineer|developer|sde|swe)\s*[-,]?\s*(ii|2)\b", re.IGNORECASE)
LEVEL3PLUS_MARKER = re.compile(
    r"(engineer|developer|sde|swe)\s*[-,]?\s*(iii|iv|v|[3-9]|test)\b", re.IGNORECASE
)

# Explicit "this is a fresh-grad role" signals - the only thing that should
# make an otherwise-unmarked title at a non-Amazon company count as entry
# level (see matches_entry_level for why unmarked defaults to NOT entry).
ENTRY_SIGNAL = re.compile(
    r"\b(new\s*grad(uate)?|university|entry[- ]?level|junior|jr\.?|trainee|graduate\s*engineer|"
    r"associate|early[- ]?career|campus|fresher)\b",
    re.IGNORECASE,
)

# Catches explicit experience-range call-outs in the title itself, e.g.
# "(3-5 Years)" or "5+ Years".
YEARS_IN_TITLE = re.compile(r"(\d+)\s*(?:-\s*\d+\s*)?\+?\s*years?", re.IGNORECASE)

# For Amazon specifically: a plain "SDE" / "Software Development Engineer"
# title does NOT reliably signal level - e.g. "SDE, Alexa For Shopping" asks
# for 3+ years while "Software Development Engineer I, FinOps FP&A" asks for
# 1+. Amazon's own basic_qualifications text is the real signal, so Amazon
# postings additionally carry a "min_years" field extracted from it.
YEARS_IN_TEXT = re.compile(r"(\d+)\+?\s*(?:-\s*\d+\s*)?\s*years?", re.IGNORECASE)


def min_years_required(text: str):
    # Amazon's basic_qualifications always leads with the headline experience
    # bar (e.g. "3+ years of non-internship professional software development
    # experience") and only THEN lists secondary bullets that often cite a
    # smaller number for one sub-skill (e.g. "1+ years of Object Oriented
    # Design"). Taking the min across every bullet was wrong - it let a
    # posting that actually demands 3+ years slip through because a later,
    # unrelated bullet happened to say "1+ years" for something narrower. The
    # first number mentioned is reliably the real, overall experience floor.
    if not text:
        return None
    match = YEARS_IN_TEXT.search(text)
    return int(match.group(1)) if match else None


def title_states_years_over(title: str, cap: int) -> bool:
    for m in YEARS_IN_TITLE.finditer(title):
        if int(m.group(1)) > cap:
            return True
    return False


def base_eligible(job: dict) -> bool:
    """Location + role-family + seniority checks shared by every profile."""
    title, location = job.get("title", ""), job.get("location", "")
    if not title or not location:
        return False
    if not LOCATION_INCLUDE.search(location):
        return False
    if SENIORITY_EXCLUDE.search(title):
        return False
    return bool(ROLE_FAMILY_INCLUDE.search(title))


def matches_entry_level(job: dict, company_name: str) -> bool:
    """Nithin's profile: SDE-1 / ~1 YOE."""
    if not base_eligible(job):
        return False
    title = job["title"]
    if LEVEL2_MARKER.search(title) or LEVEL3PLUS_MARKER.search(title):
        return False
    if title_states_years_over(title, 2):
        return False
    min_years = job.get("min_years")
    if min_years is not None:
        return min_years <= 1
    # No ground-truth experience text available (only Amazon provides one -
    # see min_years_required). Amazon's own convention is that an unmarked
    # title ("Software Development Engineer", no "I"/"II") means L4/entry,
    # so it's safe to accept there. Every other company in this list
    # (Stripe, Coinbase, GitLab, Nvidia, Okta, Rubrik, Zscaler, ...) does
    # NOT follow that convention - a generic, unmarked "Software Engineer"
    # posting from them is routinely a 3-8 YOE lateral-hire role in
    # practice, title notwithstanding. So for anyone else, require an
    # explicit entry-level signal instead of assuming one.
    if company_name == "Amazon":
        return True
    return bool(LEVEL1_MARKER.search(title) or ENTRY_SIGNAL.search(title))


def matches_sde2(job: dict, company_name: str) -> bool:
    """Jaswanth's profile: SDE-2 / "Software Development Engineer II"."""
    if not base_eligible(job):
        return False
    title = job["title"]
    if LEVEL3PLUS_MARKER.search(title):
        return False
    min_years = job.get("min_years")
    if min_years is not None:
        return 2 <= min_years <= 5
    if LEVEL2_MARKER.search(title):
        return True
    if company_name == "Amazon":
        return False  # no quals text and no explicit "II" - too ambiguous
    # Same reasoning as matches_entry_level, mirrored: an unmarked title at
    # a non-Amazon company is NOT reliably entry-level, so by default it
    # fits Jaswanth's ~2-5 YOE band better - unless it explicitly says
    # otherwise (an "I"/"1" marker or a fresh-grad signal).
    if LEVEL1_MARKER.search(title) or ENTRY_SIGNAL.search(title):
        return False
    return True


PROFILES = {
    "nithin": {
        "label": "Nithin — SDE 1 (entry level, ~1 YOE)",
        "matches": matches_entry_level,
    },
    "jaswanth": {
        "label": "Jaswanth — SDE 2 / Software Development Engineer II",
        "matches": matches_sde2,
    },
}


# --- per-ATS fetchers --------------------------------------------------------
# Each fetcher returns a list of dicts: {raw_id, title, location, url}
# (Amazon additionally sets "min_years" when its own JD states a floor.)

def fetch_greenhouse(cfg):
    token = cfg["token"]
    url = f"https://boards-api.greenhouse.io/v1/boards/{token}/jobs?content=false"
    r = requests.get(url, headers=HEADERS, timeout=TIMEOUT)
    r.raise_for_status()
    out = []
    for j in r.json().get("jobs", []):
        out.append(
            {
                "raw_id": str(j.get("id")),
                "title": j.get("title", ""),
                "location": (j.get("location") or {}).get("name", ""),
                "url": j.get("absolute_url", ""),
            }
        )
    return out


def fetch_workday(cfg):
    tenant, host, site = cfg["tenant"], cfg["wdHost"], cfg["site"]
    base = f"https://{tenant}.{host}.myworkdayjobs.com"
    api_url = f"{base}/wday/cxs/{tenant}/{site}/jobs"
    out = []
    offset = 0
    page_size = 20
    max_pages = 15  # safety cap
    for _ in range(max_pages):
        body = {
            "limit": page_size,
            "offset": offset,
            "searchText": "engineer",
        }
        r = requests.post(api_url, json=body, headers=HEADERS, timeout=TIMEOUT)
        r.raise_for_status()
        data = r.json()
        postings = data.get("jobPostings", [])
        if not postings:
            break
        for p in postings:
            path = p.get("externalPath", "")
            out.append(
                {
                    "raw_id": path,
                    "title": p.get("title", ""),
                    "location": p.get("locationsText", ""),
                    "url": f"{base}/{site}{path}",
                }
            )
        offset += page_size
        if offset >= data.get("total", 0):
            break
    return out


def fetch_lever(cfg):
    token = cfg["token"]
    url = f"https://api.lever.co/v0/postings/{token}?mode=json"
    r = requests.get(url, headers=HEADERS, timeout=TIMEOUT)
    r.raise_for_status()
    out = []
    for j in r.json():
        categories = j.get("categories", {}) or {}
        out.append(
            {
                "raw_id": j.get("id", ""),
                "title": j.get("text", ""),
                "location": categories.get("location", ""),
                "url": j.get("hostedUrl", ""),
                "description": clean_text(j.get("descriptionPlain", "") + "\n" + "\n".join(
                    f"{x.get('text', '')}\n{clean_text(x.get('content', ''))}" for x in j.get("lists", []) or [])),
            }
        )
    return out


def fetch_oracle_fusion(cfg):
    # Oracle's own careers site (careers.oracle.com) runs on Oracle Fusion
    # Cloud Recruiting. host/site_number are per-company Fusion tenant info.
    host, site_number, keyword = cfg["host"], cfg["siteNumber"], cfg["keyword"]
    base = f"https://{host}/hcmRestApi/resources/latest/recruitingCEJobRequisitions"
    out = []
    offset = 0
    page_size = 25
    max_pages = 10
    for _ in range(max_pages):
        finder = (
            f"findReqs;siteNumber={site_number},limit={page_size},"
            f"offset={offset},keyword=%22{keyword}%22"
        )
        url = f"{base}?onlyData=true&expand=requisitionList.secondaryLocations&finder={finder}"
        r = requests.get(url, headers=HEADERS, timeout=TIMEOUT)
        r.raise_for_status()
        item = r.json()["items"][0]
        reqs = item.get("requisitionList", [])
        if not reqs:
            break
        for j in reqs:
            out.append(
                {
                    "raw_id": str(j.get("Id", "")),
                    "title": j.get("Title", ""),
                    "location": j.get("PrimaryLocation", ""),
                    "url": f"https://{host}/hcmUI/CandidateExperience/en/sites/{site_number}/job/{j.get('Id', '')}",
                }
            )
        offset += page_size
        if offset >= item.get("TotalJobsCount", 0):
            break
    return out


def fetch_smartrecruiters(cfg):
    company = cfg["company"]
    url = f"https://api.smartrecruiters.com/v1/companies/{company}/postings?limit=100"
    r = requests.get(url, headers=HEADERS, timeout=TIMEOUT)
    r.raise_for_status()
    out = []
    for p in r.json().get("content", []):
        loc = p.get("location", {}) or {}
        location = ", ".join(filter(None, [loc.get("city"), loc.get("country")]))
        out.append(
            {
                "raw_id": p.get("id", ""),
                "title": p.get("name", ""),
                "location": location,
                "url": p.get("applyUrl") or p.get("ref", ""),
            }
        )
    return out


def fetch_amazon(cfg):
    # Query both the software and systems development engineer tracks, and
    # attach each posting's real experience floor (from basic_qualifications)
    # so downstream per-profile matching can gate on it - title alone lies
    # about level at Amazon often enough to matter (see module docstring).
    queries = [
        "software+development+engineer",
        "systems+development+engineer",
        "software+development+engineer+in+test",
        "sde",
    ]
    seen_ids = set()
    out = []
    for base_query in queries:
        offset = 0
        page_size = 100
        max_pages = 10
        for _ in range(max_pages):
            url = (
                "https://www.amazon.jobs/en/search.json"
                f"?base_query={base_query}&loc_query=India"
                f"&offset={offset}&result_limit={page_size}"
            )
            r = requests.get(url, headers=HEADERS, timeout=TIMEOUT)
            r.raise_for_status()
            data = r.json()
            jobs = data.get("jobs", [])
            if not jobs:
                break
            for j in jobs:
                raw_id = str(j.get("id_icims") or j.get("job_path", ""))
                if raw_id in seen_ids:
                    continue
                seen_ids.add(raw_id)
                city = j.get("city", "")
                country = j.get("country_code", "")
                out.append(
                    {
                        "raw_id": raw_id,
                        "title": j.get("title", ""),
                        "location": f"{city}, {country}",
                        "url": "https://www.amazon.jobs" + j.get("job_path", ""),
                        "min_years": min_years_required(j.get("basic_qualifications", "")),
                        "description": clean_text("\n".join(filter(None, [
                            j.get("description", ""),
                            "Basic qualifications:\n" + (j.get("basic_qualifications") or ""),
                            "Preferred qualifications:\n" + (j.get("preferred_qualifications") or ""),
                        ]))),
                    }
                )
            offset += page_size
            if offset >= data.get("hits", 0):
                break
    return out


DESC_LIMIT = 6000


def clean_text(raw: str) -> str:
    """HTML (possibly entity-escaped, as Greenhouse sends it) to readable plain text."""
    t = htmllib.unescape(htmllib.unescape(raw or ""))
    t = re.sub(r"(?i)<br\s*/?>|</p>|</li>|</h\d>|</div>", "\n", t)
    t = re.sub(r"(?i)<li[^>]*>", "- ", t)
    t = re.sub(r"<[^>]+>", " ", t)
    t = re.sub(r"[ \t\u00a0]+", " ", t)
    t = re.sub(r"\n\s*\n+", "\n\n", t)
    return t.strip()[:DESC_LIMIT]


def describe(cfg: dict, job: dict) -> str:
    """Fetch the full posting text for one matched job. Lever and Amazon already carry it
    in the list payload; Greenhouse and Workday need one extra call per job. Never raises."""
    try:
        ctype = cfg.get("type")
        if ctype == "greenhouse":
            r = requests.get(f"https://boards-api.greenhouse.io/v1/boards/{cfg['token']}/jobs/{job['raw_id']}", headers=HEADERS, timeout=TIMEOUT)
            r.raise_for_status()
            return clean_text(r.json().get("content", ""))
        if ctype == "workday":
            base = f"https://{cfg['tenant']}.{cfg['wdHost']}.myworkdayjobs.com"
            r = requests.get(f"{base}/wday/cxs/{cfg['tenant']}/{cfg['site']}{job['raw_id']}", headers=HEADERS, timeout=TIMEOUT)
            r.raise_for_status()
            return clean_text((r.json().get("jobPostingInfo") or {}).get("jobDescription", ""))
    except Exception:  # noqa: BLE001 - a missing description just means the app reads the link instead
        pass
    return ""


FETCHERS = {
    "greenhouse": fetch_greenhouse,
    "lever": fetch_lever,
    "workday": fetch_workday,
    "oracle_fusion": fetch_oracle_fusion,
    "smartrecruiters": fetch_smartrecruiters,
    "amazon": fetch_amazon,
}


def portal_url_for(cfg: dict):
    """The human-facing careers page for a company, for the sidebar link -
    distinct from the JSON API endpoint the fetcher itself calls."""
    ctype = cfg.get("type")
    if cfg.get("url"):
        return cfg["url"]
    if ctype == "greenhouse":
        return f"https://job-boards.greenhouse.io/{cfg['token']}"
    if ctype == "lever":
        return f"https://jobs.lever.co/{cfg['token']}"
    if ctype == "workday":
        return f"https://{cfg['tenant']}.{cfg['wdHost']}.myworkdayjobs.com/{cfg['site']}"
    if ctype == "oracle_fusion":
        return f"https://{cfg['host']}/hcmUI/CandidateExperience/en/sites/{cfg['siteNumber']}/requisitions"
    if ctype == "smartrecruiters":
        return f"https://jobs.smartrecruiters.com/{cfg['company']}"
    if ctype == "amazon":
        return "https://www.amazon.jobs/en/search?base_query=software+development+engineer&loc_query=India"
    return None


def load_json(path: Path, default):
    if path.exists():
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            return default
    return default


def main():
    config = load_json(CONFIG_PATH, {"companies": []})
    seen = load_json(SEEN_PATH, {})
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    raw_by_company = []  # [(company_name, [raw_job, ...]), ...]
    errors = []
    all_configs_by_name = {}

    for company in config["companies"]:
        name = company.get("name")
        if not name:
            continue  # skip stray/comment entries in the config
        all_configs_by_name[name] = company
        ctype = company.get("type")
        if ctype == "manual" or not company.get("verified", True):
            continue
        fetcher = FETCHERS.get(ctype)
        if not fetcher:
            errors.append(f"{name}: no fetcher for type '{ctype}'")
            continue
        try:
            raw_jobs = fetcher(company)
        except Exception as exc:  # noqa: BLE001 - keep the run going for other companies
            errors.append(f"{name}: {exc}")
            continue
        raw_by_company.append((name, raw_jobs))

    DATA_DIR.mkdir(parents=True, exist_ok=True)

    # A sidebar list for the dashboard: which companies are auto-tracked
    # right now (each clickable through to its real careers page), vs which
    # ones need a manual check (no simple public API, or a previously-working
    # one that broke) - so nothing gets missed.
    tracked_names = sorted(name for name, _ in raw_by_company)
    tracked_companies = [
        {"name": name, "url": portal_url_for(all_configs_by_name[name])}
        for name in tracked_names
    ]
    manual_companies = []
    for company in config["companies"]:
        name = company.get("name")
        if not name or name in tracked_names:
            continue
        url = company.get("url") or (
            "https://www.google.com/search?q="
            + requests.utils.quote(f"{name} careers software engineer India")
        )
        manual_companies.append({"name": name, "url": url})
    manual_companies.sort(key=lambda c: c["name"])

    (DATA_DIR / "companies.json").write_text(
        json.dumps(
            {
                "generated_at": datetime.now(timezone.utc).isoformat(),
                "tracked": tracked_companies,
                "manual": manual_companies,
            },
            indent=2,
        ),
        encoding="utf-8",
    )

    # Descriptions already fetched on earlier runs are reused so a daily run only fetches new postings.
    known = {}
    for pk in PROFILES:
        for old in load_json(DATA_DIR / f"jobs-{pk}.json", {}).get("jobs", []):
            if old.get("description"):
                known[old["id"].split("::", 1)[1]] = old["description"]

    summary_lines = []

    for profile_key, profile in PROFILES.items():
        results = []
        for company_name, raw_jobs in raw_by_company:
            for j in raw_jobs:
                if not profile["matches"](j, company_name):
                    continue
                job_id = f"{profile_key}::{company_name}::{j['raw_id']}"
                is_new = job_id not in seen
                first_seen = seen.get(job_id, today)
                seen[job_id] = first_seen
                cache_key = f"{company_name}::{j['raw_id']}"
                if cache_key not in known:
                    known[cache_key] = j.get("description") or describe(all_configs_by_name[company_name], j)
                results.append(
                    {
                        "id": job_id,
                        "description": known[cache_key],
                        "company": company_name,
                        "title": j["title"],
                        "location": j["location"],
                        "url": j["url"],
                        "first_seen": first_seen,
                        "is_new": is_new,
                    }
                )

        # newest first, then company, then title
        results.sort(key=lambda r: (not r["is_new"], r["company"], r["title"]))

        output_path = DATA_DIR / f"jobs-{profile_key}.json"
        output_path.write_text(
            json.dumps(
                {
                    "profile": profile_key,
                    "label": profile["label"],
                    "generated_at": datetime.now(timezone.utc).isoformat(),
                    "total": len(results),
                    "new_today": sum(1 for r in results if r["is_new"]),
                    "errors": errors,
                    "jobs": results,
                },
                indent=2,
            ),
            encoding="utf-8",
        )
        new_count = sum(1 for r in results if r["is_new"])
        summary_lines.append(f"{profile_key}: {len(results)} matching jobs ({new_count} new)")

    SEEN_PATH.parent.mkdir(parents=True, exist_ok=True)
    SEEN_PATH.write_text(json.dumps(seen, indent=2, sort_keys=True), encoding="utf-8")

    print("Fetched -", " | ".join(summary_lines))
    if errors:
        print("Errors:", *errors, sep="\n  - ")


if __name__ == "__main__":
    sys.exit(main())
