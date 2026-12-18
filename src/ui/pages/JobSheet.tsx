import { useCallback } from "react";
import { useLocation, useNavigate, useOutletContext, useParams } from "react-router-dom";
import { Sheet } from "@/ui/components/Sheet";
import { Monogram } from "@/ui/components/primitives";
import { toast } from "@/ui/components/Toast";
import { useStore } from "@/state/createStore";
import { appliedStore } from "@/state/stores";
import { TailorPanel } from "@/ui/tailor/TailorPanel";
import type { OpeningsContext } from "./OpeningsPage";

/** A listed opening, presented as a sheet over the list. The URL is /openings/:jobId, so Back closes it. */
export function JobSheet() {
  const { jobId = "" } = useParams();
  const id = decodeURIComponent(jobId);
  const { jobs, loading } = useOutletContext<OpeningsContext>();
  const nav = useNavigate();
  const loc = useLocation();
  const applied = useStore(appliedStore);
  const job = jobs.find((j) => j.id === id);

  const close = useCallback(() => { if (loc.key === "default") nav("/openings", { replace: true }); else nav(-1); }, [loc.key, nav]);
  if (!job) {
    if (loading) return null;
    return <Sheet title="Opening" small onDismiss={close}><div className="empty">This opening is no longer in the list. It may have been filled.</div></Sheet>;
  }
  const done = applied[job.id];
  const toggleApplied = () => {
    appliedStore.set((p) => { const n = { ...p }; if (n[job.id]) delete n[job.id]; else n[job.id] = new Date().toLocaleDateString(undefined, { day: "numeric", month: "short" }); return n; });
    toast(done ? "Back in your list." : "Marked applied.");
  };

  return (
    <Sheet title={job.company} onDismiss={close}>
      <div className="jobhead"><Monogram name={job.company} /><div><div className="t">{job.title}</div><div className="m">{job.location}{job.first_seen ? ` · seen ${job.first_seen}` : ""}</div></div></div>
      <div className="actions">
        <a className="btn dark" href={job.url} target="_blank" rel="noopener noreferrer">Apply ↗</a>
        <button className="btn" onClick={toggleApplied}>{done ? `Applied ${done} · Undo` : "Mark applied"}</button>
      </div>
      <TailorPanel resultKey={job.id} autoRun defaults={{ company: job.company, role: job.title, url: job.url, jd: job.description }} />
    </Sheet>
  );
}
