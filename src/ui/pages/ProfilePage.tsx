import { useRef, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import { ProfileSchema, emptyProfile } from "@/domain/schemas";
import type { Profile } from "@/domain/schemas";
import { STARTER_PROFILE } from "@/domain/starter";
import { useStore } from "@/state/createStore";
import { profileStore } from "@/state/stores";
import { tailorService } from "@/services/container";
import { LargeTitle } from "@/ui/components/primitives";
import { Sheet } from "@/ui/components/Sheet";
import { toast } from "@/ui/components/Toast";

const update = (fn: (p: Profile) => void) => profileStore.set((prev) => { const n = structuredClone(prev); fn(n); return n; });

function Text({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return <label className="f">{label}<input className="field" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} /></label>;
}

/** A textarea that edits a list of lines. Keeps its own raw text so typing Enter does not swallow the new line. */
function Lines({ label, hint, value, rows = 4, onChange }: { label: string; hint?: string; value: string[]; rows?: number; onChange: (v: string[]) => void }) {
  const [raw, setRaw] = useState(value.join("\n"));
  return (
    <label className="f">{label} {hint && <span className="h">{hint}</span>}
      <textarea className="field" rows={rows} value={raw} onChange={(e) => { setRaw(e.target.value); onChange(e.target.value.split("\n").map((x) => x.trim()).filter(Boolean)); }} />
    </label>
  );
}

function Section({ title, sub, action, children }: { title: string; sub?: string; action?: ReactNode; children: ReactNode }) {
  return <section className="panel"><div className="ph"><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>{action}</div>{children}</section>;
}
const Entry = ({ label, onRemove, children }: { label: string; onRemove: () => void; children: ReactNode }) => (
  <div className="entry"><div className="bar"><span>{label}</span><button className="btn sm" onClick={onRemove}>Remove</button></div>{children}</div>
);

export function ProfilePage() {
  const P = useStore(profileStore);
  const [importing, setImporting] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const notesFile = useRef<HTMLInputElement>(null);
  const loadNotes = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    const text = await f.text();
    update((p) => { p.facts = p.facts.trim() ? `${p.facts.trim()}\n\n${text}` : text; }); setEpoch((n) => n + 1);
    toast("Notes added."); e.target.value = "";
  };
  const [epoch, setEpoch] = useState(0); // remount the line editors after a bulk replace
  const replace = (p: Profile) => { profileStore.set(p); setEpoch((n) => n + 1); };
  const hasData = P.experience.length + P.projects.length + P.skills.length > 0;

  const restore = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    try { replace(ProfileSchema.parse(JSON.parse(await f.text()))); toast("Restored."); } catch { toast("That file is not a valid backup."); }
    e.target.value = "";
  };
  const backup = () => {
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(P, null, 2)], { type: "application/json" }));
    a.download = "fitted-profile.json"; a.click(); URL.revokeObjectURL(a.href); toast("Backup downloaded. Keep it out of public repos.");
  };

  return (
    <div key={epoch}>
      <LargeTitle title="Profile">Everything the tailor is allowed to use. Add skills and work here, never in a tailored copy. It saves in this browser only; nothing goes to the repo.</LargeTitle>
      <div className="actions">
        <button className="btn" onClick={() => { if (hasData && !confirm("Replace the form with the starter from your portfolio resume?")) return; replace(structuredClone(STARTER_PROFILE)); toast("Starter loaded. Add your email and phone."); }}>Load starter from my resume</button>
        <button className="btn" onClick={() => setImporting(true)}>Import from text</button>
        <button className="btn" onClick={backup}>Back up</button>
        <button className="btn" onClick={() => file.current?.click()}>Restore</button>
        <input ref={file} type="file" accept=".json" hidden onChange={restore} />
      </div>

      <div className="stack">
        <Section title="Master notes" sub="Everything about you in one place. Paste your full resume, project write-ups, certifications, what you built with Claude, real numbers. The tailor picks what fits each opening. Use Import from text above to also fill the sections below from it.">
          <div className="actions" style={{ margin: "0 0 10px" }}><button className="btn sm" onClick={() => notesFile.current?.click()}>Upload a .txt or .md file</button><input ref={notesFile} type="file" accept=".txt,.md,text/plain,text/markdown" hidden onChange={loadNotes} /></div>
          <textarea className="field" rows={10} aria-label="Master notes" placeholder="Paste anything true about your work here." value={P.facts} onChange={(e) => update((p) => { p.facts = e.target.value; })} />
        </Section>
        <Section title="Contact and summary" sub="Shown at the top of every resume.">
          <div className="row3">
            <Text label="Full name" value={P.contact.name} onChange={(v) => update((p) => { p.contact.name = v; })} />
            <Text label="Email" value={P.contact.email} onChange={(v) => update((p) => { p.contact.email = v; })} />
            <Text label="Phone" value={P.contact.phone} onChange={(v) => update((p) => { p.contact.phone = v; })} />
          </div>
          <div className="row3" style={{ marginTop: 12 }}>
            <Text label="LinkedIn" value={P.contact.linkedin} placeholder="linkedin.com/in/..." onChange={(v) => update((p) => { p.contact.linkedin = v; })} />
            <Text label="GitHub" value={P.contact.github} onChange={(v) => update((p) => { p.contact.github = v; })} />
            <Text label="Portfolio" value={P.contact.portfolio} onChange={(v) => update((p) => { p.contact.portfolio = v; })} />
          </div>
          <div style={{ marginTop: 12 }}><Text label="Location line" value={P.contact.location} placeholder="Hyderabad, India" onChange={(v) => update((p) => { p.contact.location = v; })} /></div>
          <div style={{ marginTop: 12 }}><label className="f">Default summary <span className="h">Optional. The tailor rewrites it for each job.</span><textarea className="field" rows={3} value={P.summary} onChange={(e) => update((p) => { p.summary = e.target.value; })} /></label></div>
        </Section>

        <Section title="Skills" sub="Confirmed skills only. Group them the way they should appear." action={<button className="btn sm" onClick={() => update((p) => { p.skills.push({ label: "", items: "" }); })}>+ Group</button>}>
          {P.skills.length === 0 && <div className="empty">No skills yet.</div>}
          {P.skills.map((s, i) => (
            <div className="skillrow" key={i}>
              <input className="field" aria-label="Group name" placeholder="Group" value={s.label} onChange={(e) => update((p) => { p.skills[i]!.label = e.target.value; })} />
              <input className="field" aria-label="Skills" placeholder="Comma separated" value={s.items} onChange={(e) => update((p) => { p.skills[i]!.items = e.target.value; })} />
              <button className="btn sm" onClick={() => update((p) => { p.skills.splice(i, 1); })}>Remove</button>
            </div>))}
        </Section>

        <Section title="Experience" sub="One card per role, newest first. Cards for the same company merge under one heading." action={<button className="btn sm" onClick={() => update((p) => { p.experience.unshift({ company: "", title: "", location: "", dates: "", bullets: [] }); setEpoch((n) => n + 1); })}>+ Role</button>}>
          {P.experience.length === 0 && <div className="empty">No roles yet.</div>}
          {P.experience.map((x, i) => (
            <Entry key={i} label={`Role ${i + 1}`} onRemove={() => { update((p) => { p.experience.splice(i, 1); }); setEpoch((n) => n + 1); }}>
              <div className="row2"><Text label="Company" value={x.company} onChange={(v) => update((p) => { p.experience[i]!.company = v; })} /><Text label="Title" value={x.title} onChange={(v) => update((p) => { p.experience[i]!.title = v; })} /></div>
              <div className="row2"><Text label="Location" value={x.location} onChange={(v) => update((p) => { p.experience[i]!.location = v; })} /><Text label="Dates" value={x.dates} placeholder="Aug 2025 – Apr 2026" onChange={(v) => update((p) => { p.experience[i]!.dates = v; })} /></div>
              <Lines label="Bullets" hint="One per line. Keep real numbers exactly." rows={5} value={x.bullets} onChange={(v) => update((p) => { p.experience[i]!.bullets = v; })} />
            </Entry>))}
        </Section>

        <Section title="Projects" sub="Side projects, hackathons, open source." action={<button className="btn sm" onClick={() => update((p) => { p.projects.push({ name: "", tech: "", link: "", bullets: [] }); })}>+ Project</button>}>
          {P.projects.length === 0 && <div className="empty">No projects yet.</div>}
          {P.projects.map((x, i) => (
            <Entry key={i} label={`Project ${i + 1}`} onRemove={() => { update((p) => { p.projects.splice(i, 1); }); setEpoch((n) => n + 1); }}>
              <div className="row2"><Text label="Name" value={x.name} onChange={(v) => update((p) => { p.projects[i]!.name = v; })} /><Text label="Tech" value={x.tech} placeholder="React, Node.js" onChange={(v) => update((p) => { p.projects[i]!.tech = v; })} /></div>
              <Text label="Link" value={x.link} placeholder="github.com/..." onChange={(v) => update((p) => { p.projects[i]!.link = v; })} />
              <Lines label="Bullets" hint="One per line." value={x.bullets} onChange={(v) => update((p) => { p.projects[i]!.bullets = v; })} />
            </Entry>))}
        </Section>

        <Section title="Education, certifications and achievements" action={<button className="btn sm" onClick={() => update((p) => { p.education.push({ school: "", degree: "", dates: "" }); })}>+ School</button>}>
          {P.education.map((x, i) => (
            <Entry key={i} label={`School ${i + 1}`} onRemove={() => update((p) => { p.education.splice(i, 1); })}>
              <div className="row2"><Text label="School" value={x.school} onChange={(v) => update((p) => { p.education[i]!.school = v; })} /><Text label="Dates" value={x.dates} onChange={(v) => update((p) => { p.education[i]!.dates = v; })} /></div>
              <Text label="Degree and grade" value={x.degree} onChange={(v) => update((p) => { p.education[i]!.degree = v; })} />
            </Entry>))}
          <div style={{ marginTop: 12 }}><Lines label="Certifications" hint="One per line, for example the MERN stack certification. Always printed on the resume." rows={3} value={P.certifications} onChange={(v) => update((p) => { p.certifications = v; })} /></div>
          <div style={{ marginTop: 12 }}><Lines label="Achievements" hint="One per line." rows={3} value={P.achievements} onChange={(v) => update((p) => { p.achievements = v; })} /></div>
        </Section>

        <Section title="Truth rules for the tailor" sub="This is how it stays honest. It may only claim what is confirmed above. Stretch is allowed but gets listed so you can prepare.">
          <div className="stack" style={{ gap: 12 }}>
            <label className="f">Stretch skills <span className="h">Things you have touched and can learn fast. The tailor may list them when a job asks, and flags each for you to study.</span><textarea className="field" rows={3} value={P.stretch} onChange={(e) => update((p) => { p.stretch = e.target.value; })} /></label>
            <label className="f">Never claim <span className="h">Things you do not have. These never appear on any resume.</span><textarea className="field" rows={3} value={P.never} onChange={(e) => update((p) => { p.never = e.target.value; })} /></label>
            <label className="f">Work style <span className="h">Words for how you work: ownership, speed, talking to clients, cost awareness. The tailor uses a few where your real work backs them up, and only when the job values them.</span><textarea className="field" rows={3} value={P.personality} onChange={(e) => update((p) => { p.personality = e.target.value; })} /></label>
          </div>
        </Section>
      </div>
      {importing && <ImportSheet onDone={(p) => { replace(p); setImporting(false); toast("Imported. Check each section."); }} onDismiss={() => setImporting(false)} />}
    </div>
  );
}

function ImportSheet({ onDone, onDismiss }: { onDone: (p: Profile) => void; onDismiss: () => void }) {
  const [text, setText] = useState(""); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  const go = async () => {
    if (text.trim().length < 80) return setMsg("Paste more text first.");
    setBusy(true); setMsg("Reading...");
    try { onDone({ ...emptyProfile(), ...(await tailorService.importProfile(text)) }); } catch (e) { setMsg(e instanceof Error ? e.message : "Import failed."); setBusy(false); }
  };
  return (
    <Sheet title="Import from text" small onDismiss={onDismiss}>
      <div className="stack">
        <p className="sub" style={{ margin: 0 }}>Paste your resume text, or notes about work you did. Gemini turns it into the fields. It replaces what is there now, so back up first if needed.</p>
        <textarea className="field" style={{ minHeight: 240 }} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste resume text here" />
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}><span className="sub" style={{ margin: 0, flex: 1 }}>{msg}</span><button className="btn primary" disabled={busy} onClick={go}>Import with Gemini</button></div>
      </div>
    </Sheet>
  );
}
