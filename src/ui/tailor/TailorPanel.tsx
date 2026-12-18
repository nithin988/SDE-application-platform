import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { Resume } from "@/domain/schemas";
import { coverage } from "@/domain/coverage";
import { apiKeys, profileStore, resultsStore, saveResult } from "@/state/stores";
import { useStore } from "@/state/createStore";
import { UnreadablePostingError } from "@/services/gemini/tailorService";
import { tailorService } from "@/services/container";
import { downloadPdf, resumeAsPlainText } from "@/services/pdf/pdf";
import { readBack } from "@/services/resume/readBack";
import { toast } from "@/ui/components/Toast";
import { haptic } from "@/ui/components/primitives";
import { Paper } from "./Paper";
import type { FitInfo, PaperHandle } from "./Paper";
import { Insights, Progress, ScoreRing } from "./Results";
import type { RunStep } from "./Results";

export interface TailorDefaults { company: string; role: string; url: string }
interface Props {
  /** Fixed key for a listed job; omit for outside postings (a key is minted on first run). */
  resultKey?: string;
  defaults?: Partial<TailorDefaults & { jd: string }>;
  /** Start tailoring as soon as the panel opens, when the posting text is already known. */
  autoRun?: boolean;
  /** Outside postings let the user type company, role and link. */
  external?: boolean;
  onKey?: (key: string) => void;
}

const ready = (p: { contact: { name: string }; experience: unknown[]; projects: unknown[] }) => !!(p.contact.name && (p.experience.length || p.projects.length));

export function TailorPanel({ resultKey, defaults, autoRun, external, onKey }: Props) {
  const profile = useStore(profileStore);
  const results = useStore(resultsStore);
  const [key, setKey] = useState(resultKey);
  const result = key ? results[key] : undefined;

  const [meta, setMeta] = useState<TailorDefaults>({ company: result?.company ?? defaults?.company ?? "", role: result?.role ?? defaults?.role ?? "", url: result?.url ?? defaults?.url ?? "" });
  const [jd, setJd] = useState(result?.jd ?? defaults?.jd ?? "");
  const [notes, setNotes] = useState(result?.notes ?? "");
  const [step, setStep] = useState<RunStep | null>(null);
  const [editing, setEditing] = useState(false);
  const [fit, setFit] = useState<FitInfo | null>(null);
  const [downloading, setDownloading] = useState(false);
  const paper = useRef<PaperHandle>(null);
  const jdField = useRef<HTMLTextAreaElement>(null);
  const onFit = useCallback((f: FitInfo) => setFit(f), []);

  const noKey = apiKeys().length === 0, noProfile = !ready(profile);
  const m = external ? meta : { company: defaults?.company ?? "", role: defaults?.role ?? "", url: defaults?.url ?? "" };

  async function run(improve = false) {
    if (noProfile) return toast("Fill in your profile first.");
    if (noKey) return toast("Add your Gemini key first.");
    if (!jd.trim() && !m.url) return toast("Paste a description or a link.");
    const k = key ?? `ext:${Date.now()}`;
    setStep(jd.trim() ? "analyze" : "read");
    try {
      const r = await tailorService.tailor({
        profile, key: k, company: m.company, role: m.role, url: m.url, jd, notes, onStep: (s) => setStep(s),
        ...(improve && result ? { improve: { previous: result, fixes: `Work these in where your profile truthfully supports them, never invent: ${result.coverage.omitted.join(", ")}` } } : {}),
      });
      saveResult(r); setJd(r.jd); setKey(k); onKey?.(k); haptic(12);
      await new Promise((res) => setTimeout(res, 380));
    } catch (e) {
      toast(e instanceof Error ? e.message : "Something went wrong.");
      if (e instanceof UnreadablePostingError) jdField.current?.focus();
    } finally { setStep(null); }
  }

  const started = useRef(false);
  useEffect(() => {
    if (!autoRun || started.current || result || !jd.trim() || noKey || noProfile) return;
    started.current = true;
    void run(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once on open
  }, []);

  async function toggleEdit() {
    const el = paper.current?.element;
    if (editing && el && result) {
      const resume: Resume = readBack(el, result.resume);
      saveResult({ ...result, resume, coverage: coverage(result.analysis, resume, profile) });
      toast("Edits saved. The PDF uses them.");
    }
    setEditing(!editing);
  }

  async function download() {
    if (!result) return; setDownloading(true);
    try { const out = await downloadPdf(result.resume, result.company); toast(out.fitsOnePage ? "PDF downloaded." : "Downloaded, but it runs past one page."); haptic(10); }
    catch (e) { toast(e instanceof Error ? e.message : "Could not build the PDF."); }
    setDownloading(false);
  }
  const copy = async () => { if (!result) return; try { await navigator.clipboard.writeText(resumeAsPlainText(result.resume)); toast("Copied as plain text."); } catch { toast("Copy was blocked by the browser."); } };

  const busy = step !== null;
  return (
    <div className="stack">
      {(noProfile || noKey) && <div className="note">{noProfile ? <>Your profile is empty. <Link to="/profile">Fill it in first</Link>, then tailor.</> : "Add your Gemini key (top right) to tailor."}</div>}

      <section className="panel">
        {!result && <><h2>{external ? "Outside opening" : "Tailor for this job"}</h2><p className="sub">{external ? "Paste the description or a link. Gemini works out what they want, then rewrites your real experience to match." : defaults?.jd ? "The posting was read during the daily scan. Your resume is tailored to it automatically." : "This posting had no readable description. Paste it for the best result, or leave it empty and Gemini will try the link."}</p></>}
        <div className="stack" style={{ gap: 12 }}>
          {external && <>
            <label className="f">Job link<input className="field" type="url" placeholder="https://..." value={meta.url} onChange={(e) => setMeta({ ...meta, url: e.target.value })} /></label>
            <div className="row2">
              <label className="f">Company<input className="field" value={meta.company} onChange={(e) => setMeta({ ...meta, company: e.target.value })} /></label>
              <label className="f">Role<input className="field" value={meta.role} onChange={(e) => setMeta({ ...meta, role: e.target.value })} /></label>
            </div></>}
          <details open={!result && !defaults?.jd}>
            <summary style={{ cursor: "pointer", fontWeight: 600, color: "var(--muted)", fontSize: 14, marginBottom: 10, display: result || defaults?.jd ? "block" : "none" }}>Posting and notes</summary>
            <div className="stack" style={{ gap: 12 }}>
              <label className="f">Job description<textarea ref={jdField} className="field" rows={result ? 5 : 8} placeholder="Paste the posting here" value={jd} onChange={(e) => setJd(e.target.value)} /></label>
              <label className="f">Steer it <span className="h">optional</span><input className="field" placeholder="e.g. lead with the cloud cost work" value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
            </div>
          </details>
          <button className="btn primary wide" disabled={busy} onClick={() => run(false)}>{result ? "Regenerate" : autoRun && defaults?.jd && !noKey && !noProfile ? "Tailor again" : "Tailor resume"}</button>
        </div>
      </section>

      {step && <Progress step={step} usesLink={!jd.trim()} />}

      {result && (
        <div className="stack" style={{ opacity: busy ? 0.35 : 1, transition: "opacity .3s" }}>
          <section className="panel">
            <div className="score">
              <ScoreRing key={result.at} score={result.coverage.score} />
              <div><h2 style={{ margin: 0 }}>Keyword match</h2>
                <div className="sub" style={{ margin: "2px 0 0" }}>{result.company} {result.role || result.analysis.role_title} · {result.coverage.hit.length} of {result.coverage.hit.length + result.coverage.omitted.length + result.coverage.gaps.length} terms covered</div></div>
            </div>
            <div className="actions" style={{ margin: "16px 0 0" }}>
              <button className="btn primary" onClick={download} disabled={downloading}>{downloading ? "Building..." : "Download PDF"}</button>
              <button className={`btn${editing ? " dark" : ""}`} onClick={toggleEdit}>{editing ? "Done editing" : "Edit text"}</button>
              <button className="btn" onClick={copy}>Copy text</button>
              {result.coverage.omitted.length > 0 && <button className="btn" onClick={() => run(true)} disabled={busy}>Improve match</button>}
            </div>
          </section>
          <div className="paperbox"><Paper ref={paper} resume={result.resume} editable={editing} onFit={onFit} /></div>
          {fit && <span className={`pill ${fit.ok ? "new" : "bad"}`} style={{ justifySelf: "start" }}>{fit.ok ? `One page · ${fit.fontSize}pt` : "Over one page: trim a bullet"}</span>}
          <Insights result={result} />
        </div>
      )}
    </div>
  );
}
