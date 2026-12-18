import { useEffect, useMemo, useRef, useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import type { Job } from "@/domain/schemas";
import { useJobs } from "@/ui/hooks/useJobs";
import { useStore } from "@/state/createStore";
import { apiKeys, appliedStore, resultsStore, settingsStore } from "@/state/stores";
import { canTailor, pendingJobs, tailorBatch } from "@/services/batchTailor";
import { Segmented } from "@/ui/components/Segmented";
import { Chevron, Empty, LargeTitle, Monogram, Pill } from "@/ui/components/primitives";
import { toast } from "@/ui/components/Toast";

type Tab = "open" | "new" | "applied";
export interface OpeningsContext { jobs: Job[]; loading: boolean }

export function OpeningsPage() {
  const nav = useNavigate();
  const { feed, tracked, error, loading, refresh } = useJobs();
  const applied = useStore(appliedStore);
  const results = useStore(resultsStore);
  const [tab, setTab] = useState<Tab>("open");
  const [q, setQ] = useState("");
  const [company, setCompany] = useState("");
  const [batch, setBatch] = useState<{ done: number; total: number } | null>(null);

  const jobs = useMemo(() => feed?.jobs ?? [], [feed]);
  const companies = useMemo(() => [...new Set(jobs.map((j) => j.company))].sort(), [jobs]);
  const list = jobs.filter((j) =>
    (!company || j.company === company) && (!q || `${j.title} ${j.company}`.toLowerCase().includes(q.toLowerCase())) &&
    (tab === "applied" ? applied[j.id] : tab === "new" ? j.is_new && !applied[j.id] : !applied[j.id]));
  const skipped = (feed?.errors ?? []).map((e) => e.split(":")[0]!.trim()).filter(Boolean);
  const tailoredCount = Object.keys(results).filter((k) => !k.startsWith("ext:")).length;
  const gen = feed ? new Date(feed.generated_at) : null;

  const todo = pendingJobs(jobs);
  const settings = useStore(settingsStore);
  async function runBatch(manual: boolean) {
    if (manual && !canTailor()) return toast(apiKeys().length === 0 ? "Add your Gemini key first." : "Fill in your profile first.");
    const out = await tailorBatch(jobs, (done, total) => setBatch(done < total ? { done, total } : null));
    setBatch(null);
    if (out.error) toast(out.error);
    else if (manual && out.done) toast("Resumes are ready. Open a role to download.");
  }
  const autoKey = useRef("");
  useEffect(() => {
    if (!settings.auto || jobs.length === 0 || !feed || autoKey.current === feed.generated_at) return;
    autoKey.current = feed.generated_at;
    void runBatch(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per feed load
  }, [feed, settings.auto, settings.keys]);

  let i = 0;
  const group = (title: string, l: Job[]) => l.length === 0 ? null : (
    <>
      <h2 className="sec">{title}<span className="count">{l.length}</span></h2>
      <div className="group">
        {l.map((j) => {
          const r = results[j.id];
          return (
            <button key={j.id} className={`item rise${applied[j.id] ? " done" : ""}`} style={{ "--i": i++ } as React.CSSProperties} onClick={() => nav(`/openings/${encodeURIComponent(j.id)}`)}>
              <Monogram name={j.company} />
              <div><div className="t">{j.title}</div>
                <div className="m"><span>{j.company}</span><span>{j.location}</span>{j.is_new && <Pill tone="new">New</Pill>}{applied[j.id] && <Pill>Applied {applied[j.id]}</Pill>}</div></div>
              <span className="end">{r && <Pill tone={r.coverage.score >= 70 ? "new" : "warn"}>Tailored {r.coverage.score}</Pill>}<Chevron /></span>
            </button>
          );
        })}
      </div>
    </>
  );

  return (
    <>
      <LargeTitle title="Openings">Entry-level SDE roles from company career APIs, refreshed every morning. Open one to tailor a resume and download it.</LargeTitle>
      <div className="stats">
        {[[jobs.length, "matching roles"], [feed?.new_today ?? 0, "new today"], [Object.keys(applied).length, "applied"], [tailoredCount, "tailored"]].map(([n, l]) => <div className="stat" key={l}><b>{loading && !feed ? "–" : n}</b><span>{l}</span></div>)}
        {gen && <div className="stat"><b style={{ fontSize: 16, paddingTop: 6 }}>{gen.toLocaleDateString(undefined, { day: "numeric", month: "short" })}</b><span>last refresh, {gen.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span></div>}
      </div>
      <div className="tools">
        <input className="field" type="search" placeholder="Search role or company" aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="field" aria-label="Company" style={{ flex: "none", width: "auto" }} value={company} onChange={(e) => setCompany(e.target.value)}>
          <option value="">All companies</option>{companies.map((c) => <option key={c}>{c}</option>)}
        </select>
        <Segmented<Tab> label="Show" value={tab} onChange={setTab} options={[{ value: "open", label: "To apply" }, { value: "new", label: "New" }, { value: "applied", label: "Applied" }]} />
        <button className="btn sm" onClick={() => refresh().then(() => toast("Up to date."))}>Refresh</button>
        {todo.length > 0 && <button className="btn sm primary" disabled={!!batch} onClick={() => runBatch(true)}>{batch ? `Tailoring ${batch.done + 1} of ${batch.total}` : `Tailor ${Math.min(todo.length, 12)} new`}</button>}
      </div>

      {error ? <Empty>{error}</Empty>
        : loading && !feed ? <div className="group"><div className="item"><span className="shimmer" style={{ width: 44, height: 44, borderRadius: 12 }} /><div><div className="shimmer" style={{ width: "60%" }} /></div></div></div>
        : list.length === 0 ? <Empty>{tab === "applied" ? "Nothing marked applied yet." : tab === "new" ? "No new postings today." : jobs.length ? "No roles match." : "No open matches right now. Try the Companies tab."}</Empty>
        : <>{group("Other companies", list.filter((j) => j.company !== "Amazon"))}{group("Amazon", list.filter((j) => j.company === "Amazon"))}</>}

      {skipped.length > 0 && <>
        <h2 className="sec">Not scanned this run</h2>
        <div className="group">{skipped.map((n) => {
          const t = tracked.find((x) => x.name === n);
          return <a key={n} className="item" href={t?.url} target="_blank" rel="noopener noreferrer"><Monogram name={n} /><div><div className="t">{n}</div><div className="m">Rate limited. Open the careers page by hand.</div></div><span className="end"><Chevron /></span></a>;
        })}</div></>}
      <Outlet context={{ jobs, loading } satisfies OpeningsContext} />
    </>
  );
}
