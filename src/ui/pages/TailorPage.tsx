import { useState } from "react";
import { useStore } from "@/state/createStore";
import { resultsStore } from "@/state/stores";
import { Chevron, LargeTitle, Pill } from "@/ui/components/primitives";
import { TailorPanel } from "@/ui/tailor/TailorPanel";
import { Monogram } from "@/ui/components/primitives";

/** Outside openings: anything found on a company site, LinkedIn or via a referral. */
export function TailorPage() {
  const results = useStore(resultsStore);
  const recent = Object.values(results).filter((r) => r.key.startsWith("ext:")).sort((a, b) => b.at - a.at);
  const [active, setActive] = useState<string | undefined>(undefined);
  const [epoch, setEpoch] = useState(0); // remounts the panel when switching between postings

  return (
    <>
      <LargeTitle title="Tailor">For openings you found outside this list: a company site, LinkedIn, a referral. Paste the description or the link.</LargeTitle>
      <div className="stack" style={{ maxWidth: 820 }}>
        {recent.length > 0 && <>
          <h2 className="sec" style={{ marginTop: 6 }}>Recent<span className="count">{recent.length}</span></h2>
          <div className="group">{recent.slice(0, 6).map((r) => (
            <button className="item" key={r.key} onClick={() => { setActive(r.key); setEpoch((n) => n + 1); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
              <Monogram name={r.company || "?"} />
              <div><div className="t">{r.role || r.analysis.role_title || "Untitled role"}</div><div className="m"><span>{r.company || "Unknown company"}</span><span>{new Date(r.at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span></div></div>
              <span className="end"><Pill tone={r.coverage.score >= 70 ? "new" : "warn"}>{r.coverage.score}</Pill><Chevron /></span>
            </button>))}</div>
          <div><button className="btn" onClick={() => { setActive(undefined); setEpoch((n) => n + 1); }}>New posting</button></div>
        </>}
        <TailorPanel key={epoch} external resultKey={active} onKey={setActive} />
      </div>
    </>
  );
}
