import { useMemo, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { CATEGORIES, COMPANIES } from "@/domain/companies";
import type { Company } from "@/domain/companies";
import { useJobs } from "@/ui/hooks/useJobs";
import { useStore } from "@/state/createStore";
import { customCompaniesStore, pinsStore, visitsStore } from "@/state/stores";
import { Empty, LargeTitle, Monogram, Pill } from "@/ui/components/primitives";
import { Sheet } from "@/ui/components/Sheet";
import { toast } from "@/ui/components/Toast";

const today = () => new Date().toLocaleDateString(undefined, { day: "numeric", month: "short" });

export function CompaniesPage() {
  const { feed, tracked } = useJobs();
  const pins = useStore(pinsStore), visits = useStore(visitsStore), custom = useStore(customCompaniesStore);
  const [cat, setCat] = useState<string>("All");
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);

  const open = useMemo(() => { const m: Record<string, number> = {}; (feed?.jobs ?? []).forEach((j) => { m[j.company] = (m[j.company] ?? 0) + 1; }); return m; }, [feed]);
  const trackedNames = useMemo(() => new Set(tracked.map((t) => t.name)), [tracked]);

  const all: Company[] = [...custom.map((c) => ({ ...c, custom: true })), ...COMPANIES]
    .filter((c) => (!q || c.name.toLowerCase().includes(q.toLowerCase())) && (cat === "All" || (cat === "Starred" ? pins.includes(c.name) : c.cat === cat)));
  const starred = all.filter((c) => pins.includes(c.name)), rest = all.filter((c) => !pins.includes(c.name));

  const card = (c: Company, i: number) => (
    <div className="co rise" key={c.name} style={{ "--i": i } as CSSProperties}>
      {c.custom && <button className="del" aria-label={`Remove ${c.name}`} onClick={() => customCompaniesStore.set((p) => p.filter((x) => x.name !== c.name))}>×</button>}
      <div className="hd"><Monogram name={c.name} /><div><b>{c.name}</b><small>{c.cat}</small></div></div>
      <div className="ft">
        <span>{trackedNames.has(c.name) ? <Pill tone="new">Radar{open[c.name] ? ` · ${open[c.name]} open` : ""}</Pill> : visits[c.name] ? <Pill>Opened {visits[c.name]}</Pill> : null}</span>
        <span style={{ display: "flex", gap: 4, alignItems: "center" }}>
          <button className="star" aria-pressed={pins.includes(c.name)} aria-label={`Star ${c.name}`} onClick={() => pinsStore.set((p) => (p.includes(c.name) ? p.filter((x) => x !== c.name) : [...p, c.name]))}>{pins.includes(c.name) ? "★" : "☆"}</button>
          <a className="btn dark sm" href={c.url} target="_blank" rel="noopener noreferrer" onClick={() => visitsStore.set((v) => ({ ...v, [c.name]: today() }))}>Careers ↗</a>
        </span>
      </div>
    </div>
  );
  const section = (title: string, l: Company[]) => l.length ? <div key={title}><h2 className="sec">{title}<span className="count">{l.length}</span></h2><div className="cgrid">{l.map(card)}</div></div> : null;

  return (
    <>
      <LargeTitle title="Companies">Career pages of top tech employers hiring in India. Star the ones you check often. <Pill tone="new">Radar</Pill> means the daily scan covers them too.</LargeTitle>
      <div className="tools">
        <input className="field" type="search" placeholder="Search companies" aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn primary" onClick={() => setAdding(true)}>Add company</button>
      </div>
      <div className="chips" role="group" aria-label="Category">
        {["All", "Starred", ...CATEGORIES].map((c) => <button key={c} aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}
      </div>
      {all.length === 0 ? <div style={{ marginTop: 14 }}><Empty>{cat === "Starred" ? "Star a company to keep it here." : "No companies match."}</Empty></div>
        : cat === "Starred" ? <div className="cgrid" style={{ marginTop: 14 }}>{starred.map(card)}</div>
        : <>{section("Starred", starred)}{CATEGORIES.map((k) => section(k, rest.filter((c) => c.cat === k)))}{section("Yours", rest.filter((c) => !CATEGORIES.includes(c.cat as never)))}</>}
      <footer className="foot">Links go to each company's own careers site. A few block automated checks, so filters are not confirmed for every page.</footer>
      {adding && <AddCompany onDismiss={() => setAdding(false)} />}
    </>
  );
}

function AddCompany({ onDismiss }: { onDismiss: () => void }) {
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const f = new FormData(e.currentTarget); const name = String(f.get("name")).trim();
    customCompaniesStore.set((p) => [...p.filter((c) => c.name !== name), { name, url: String(f.get("url")), cat: String(f.get("cat")) }]);
    toast(`${name} added.`); onDismiss();
  };
  return (
    <Sheet title="Add a company" small onDismiss={onDismiss}>
      <form className="stack" onSubmit={submit}>
        <label className="f">Name<input className="field" name="name" required /></label>
        <label className="f">Careers link <span className="h">Ideally a search already filtered to your role and city</span><input className="field" name="url" type="url" required placeholder="https://" /></label>
        <label className="f">Group<select className="field" name="cat">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <button className="btn primary wide">Add</button>
      </form>
    </Sheet>
  );
}
