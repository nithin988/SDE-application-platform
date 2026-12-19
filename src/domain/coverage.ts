import type { Analysis, Coverage, Profile, Resume } from "./schemas";

/** Deterministic keyword coverage. We do not ask the model to grade itself. */

const norm = (s: string) => " " + s.toLowerCase().replace(/[^a-z0-9+#./ ]+/g, " ").replace(/\s+/g, " ") + " ";
const contains = (hay: string, term: string) => {
  const t = norm(term).trim();
  return !!t && (hay.includes(` ${t} `) || hay.includes(` ${t}s `));
};

/** Spellings that mean the same thing, so "RESTful" matches "REST" and "NodeJS" matches "Node.js". */
const SAME: string[][] = [
  ["node.js", "nodejs", "node js", "node"], ["react", "react.js", "reactjs"], ["javascript", "js", "ecmascript", "es6"],
  ["typescript", "ts"], ["rest", "restful", "rest api", "rest apis", "restful api", "restful apis", "restful services"],
  ["ci/cd", "cicd", "ci cd", "continuous integration", "continuous delivery", "continuous deployment"],
  ["kubernetes", "k8s"], ["postgres", "postgresql"], ["mongo", "mongodb"], ["aws", "amazon web services"],
  ["gcp", "google cloud", "google cloud platform"], ["oop", "object oriented", "object oriented programming"],
  ["dsa", "data structures and algorithms", "data structures algorithms"], ["websocket", "websockets", "web sockets"],
  ["microservices", "microservice architecture", "microservice"], ["express", "express.js", "expressjs"],
  ["vue", "vue.js", "vuejs"], ["next", "next.js", "nextjs"], ["golang", "go"], ["ml", "machine learning"],
];
/** Things that count as evidence of a broader term: a resume that says MySQL does show SQL. */
const IMPLIES: Record<string, string[]> = {
  sql: ["mysql", "postgresql", "postgres", "sql server", "sqlite"], nosql: ["mongodb", "firestore", "dynamodb", "cassandra", "redis"],
  database: ["mysql", "postgresql", "mongodb", "firestore", "dynamodb"], databases: ["mysql", "postgresql", "mongodb", "firestore"],
  cloud: ["aws", "gcp", "azure", "cloud run"], "ci/cd": ["github actions", "jenkins", "cloud build", "gitlab ci"],
  containerization: ["docker"], containers: ["docker"], "version control": ["git", "github"], git: ["github"],
  testing: ["postman", "jest", "unit test", "test suites"], "api testing": ["postman"], "html/css": ["tailwind", "material ui"],
  "web development": ["react", "node.js"], "full stack": ["react", "node.js"], "full-stack": ["react", "node.js"], mern: ["mongodb", "express", "react", "node.js"],
};
export function forms(term: string, aliases: string[] = []): string[] {
  const base = [term, ...aliases].map((f) => norm(f).trim()).filter(Boolean);
  const out = new Set(base);
  for (const f of base) {
    for (const g of SAME) if (g.includes(f)) g.forEach((x) => out.add(x));
    (IMPLIES[f] ?? []).forEach((x) => out.add(x));
  }
  return [...out];
}

export function resumeText(r: Resume): string {
  return [
    r.summary,
    r.skills.map((s) => `${s.label} ${s.items}`).join(" "),
    r.experience.map((x) => `${x.title} ${x.bullets.join(" ")}`).join(" "),
    r.projects.map((p) => `${p.name} ${p.tech} ${p.bullets.join(" ")}`).join(" "),
    r.achievements.join(" "),
    (r.certifications ?? []).join(" "),
  ].join(" ");
}

export function coverage(analysis: Analysis, resume: Resume, profile: Profile): Coverage {
  const onResume = norm(resumeText(resume));
  const inProfile = norm(JSON.stringify(profile));
  let got = 0, total = 0;
  const hit: string[] = [], omitted: string[] = [], gaps: string[] = [];
  for (const k of analysis.keywords) {
    const fs = forms(k.term, k.aliases);
    total += k.weight;
    if (fs.some((f) => contains(onResume, f))) { got += k.weight; hit.push(k.term); }
    else if (fs.some((f) => contains(inProfile, f))) omitted.push(k.term);
    else gaps.push(k.term);
  }
  return { score: total ? Math.round((100 * got) / total) : 0, hit, omitted, gaps };
}
