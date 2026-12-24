#!/usr/bin/env node
/**
 * Resumable review of every locale string, split into units that independent
 * reviewers (agents or people) can take one at a time.
 *
 *   node .claude/scripts/i18n/translation-audit.mjs <command>
 *
 *   prepare                      split the keys into units (keeps existing units, adds units for new keys)
 *   status [--json]              what is done and what is left, per language
 *   show <lang> <unit>           write the reading files of a unit, print their paths
 *   terms <lang>                 write the terminology reading file of a language, print its path
 *   grep <lang> <enRe> [trRe]    pairs whose English matches enRe and translation matches trRe ("!re" negates)
 *   key <Namespace:Key> [lang]   everything known about one key
 *   submit <lang> <unit> <file>  validate and store the findings of a unit (unit "terms" for terminology)
 *   verify-show <lang>           write the findings of a language for a second reviewer, print paths
 *   verify <lang> <file>         store the second reviewer's verdicts, then write the .meta issues
 *   meta [lang...]               (re)write confirmed findings into .meta
 *   report                       write docs/translation-audit/*.md
 *
 * State lives in docs/translation-audit/state and is written per unit, so an
 * interrupted run continues from the first unit `status` lists as pending.
 * Nothing here edits a locale file. Point $AUDIT_BASE at a
 * snapshot of the locale folders made by `git archive` to mark keys whose English
 * was reworded while the translation stayed the same.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const OUT = path.join(ROOT, "docs/translation-audit");
const STATE = path.join(OUT, "state");
const WORK = process.env.AUDIT_WORK || path.join(os.tmpdir(), "translation-audit");
const LOCALES = ["public/locales", "packages/client/public/locales", "packages/doceditor/public/locales",
  "packages/login/public/locales", "packages/management/public/locales"];
const UNITS = 6;
const WIDE = 20; // languages with a finding that make a key worth a look in English
const PART_CHARS = 36000;
const BY = "translation-audit";

// The first five are the types the translation app already knows.
export const TYPES = ["incorrect_translation", "missing_content", "wrong_language", "missing_variable", "missing_tag",
  "extra_content", "grammar", "spelling", "terminology", "inconsistency", "stale_translation", "punctuation", "style", "source_error"];
const SEVERITIES = ["critical", "major", "minor"];

const readJson = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : d);
const writeFile = (f, s) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(`${f}.${process.pid}.tmp`, s);
  fs.renameSync(`${f}.${process.pid}.tmp`, f);
};
const writeJson = (f, o) => writeFile(f, `${JSON.stringify(o, null, 1)}\n`);
const die = (m) => { console.error(m); process.exit(1); };
const hash = (s, n = 4) => createHash("sha1").update(s).digest("hex").slice(0, n);
const enc = (s) => JSON.stringify(s).slice(1, -1).replace(/\\"/g, '"');

/** id -> value; two namespaces called Errors exist, the login one is prefixed */
const load = (lang, base = ROOT) => {
  const map = new Map();
  for (const loc of LOCALES) {
    const dir = path.join(base, loc, lang);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json")).sort()) {
      const ns = f.slice(0, -5);
      const id = ns === "Errors" && loc.includes("/login/") ? "login/Errors" : ns;
      for (const [k, v] of Object.entries(readJson(path.join(dir, f)))) map.set(`${id}:${k}`, { value: v, loc, ns, key: k });
    }
  }
  return map;
};
const languages = () => fs.readdirSync(path.join(ROOT, LOCALES[0])).filter((l) => !l.startsWith(".")).sort();
const metaFile = (e) => path.join(ROOT, e.loc, ".meta", e.ns, `${e.key}.json`);
const planFile = path.join(STATE, "plan.json");
const plan = () => readJson(planFile) || die("run prepare first");
const unitFile = (lang, unit) => path.join(STATE, lang, `${unit}.json`);
const pairHash = (en, tr) => hash(`${en}\u0000${tr}`);

const count = (s, re) => (s.match(re) || []).map((x) => x.replace(/\s+/g, "")).sort().join(" ");
const vars = (s) => count(s, /\{\{[^}]+\}\}/g);
const tags = (s) => count(s, /<\/?[a-zA-Z0-9][^>]*>/g);
const DENSE = new Set(["ja-JP", "zh-CN", "ko-KR", "ar-SA", "lo-LA", "si", "hy-AM", "el-GR"]);

const flagsOf = (id, en, tr, lang, base) => {
  const out = [];
  if (vars(en) !== vars(tr)) out.push("VARS DIFFER");
  if (tags(en) !== tags(tr)) out.push("TAGS DIFFER");
  if (lang !== "en" && en === tr && /[a-z]{3}/.test(en)) out.push("SAME AS ENGLISH");
  const mixed = tr.match(/\p{L}*(?:\p{Script=Cyrillic}\p{Script=Latin}|\p{Script=Latin}\p{Script=Cyrillic}|\p{Script=Greek}\p{Script=Latin}|\p{Script=Latin}\p{Script=Greek})\p{L}*/gu);
  if (mixed) out.push(`MIXED SCRIPT: ${[...new Set(mixed)].join(", ")}`);
  if (/[\u200b\u00ad\ufeff\ufffd]/.test(tr)) out.push("INVISIBLE CHARACTER");
  if (base) {
    const [be, bt] = [base.en.get(id)?.value, base.tr.get(id)?.value];
    if (be !== undefined && bt === tr && be.toLowerCase() !== en.toLowerCase()) out.push(`MAYBE STALE, English used to be: ${enc(be)}`);
  }
  return out;
};
const baseFor = (lang) => {
  const dir = process.env.AUDIT_BASE;
  return dir && lang !== "en" && fs.existsSync(dir) ? { en: load("en", dir), tr: load(lang, dir) } : null;
};
const englishFindings = () => new Map(confirmed("en").map((f) => [f.id, f]));

/* ---------------------------------------------------------------- units */

const prepare = () => {
  const en = load("en");
  const old = readJson(planFile, { units: {} });
  const known = new Set(Object.values(old.units).flat());
  const fresh = [...en.keys()].filter((id) => !known.has(id)).sort((a, b) => {
    const [na, nb] = [a.split(":")[0], b.split(":")[0]];
    return na === nb ? (a < b ? -1 : 1) : na < nb ? -1 : 1;
  });
  const weight = (id) => en.get(id).value.length * 2 + 60;
  const total = fresh.reduce((s, id) => s + weight(id), 0);
  const parts = known.size ? Math.ceil(total / 130000) : UNITS;
  let n = Object.keys(old.units).length, acc = 0, cur = [];
  for (const id of fresh) {
    cur.push(id); acc += weight(id);
    if (acc >= total / parts) { old.units[`u${String(++n).padStart(2, "0")}`] = cur; cur = []; acc = 0; }
  }
  if (cur.length) old.units[`u${String(++n).padStart(2, "0")}`] = cur;
  writeJson(planFile, old);
  for (const [u, ids] of Object.entries(old.units)) console.log(u, ids.length, "keys", ids[0], "…", ids.at(-1));
};

/** keys of a unit that still need a reviewer: all of them, or the ones that changed since */
const todo = (lang, unit, en = load("en"), tr = load(lang)) => {
  const ids = plan().units[unit] || die(`no unit ${unit}`);
  const live = ids.filter((id) => en.has(id) && tr.has(id));
  const st = readJson(unitFile(lang, unit));
  if (!st) return live;
  const seen = new Map(ids.map((id, i) => [id, st.hashes.slice(i * 4, i * 4 + 4)]));
  return live.filter((id) => seen.get(id) !== pairHash(en.get(id).value, tr.get(id).value));
};

const status = () => {
  const en = load("en");
  const res = {};
  for (const lang of languages()) {
    const tr = load(lang);
    const pending = {};
    for (const u of Object.keys(plan().units)) { const n = todo(lang, u, en, tr).length; if (n) pending[u] = n; }
    const all = findings(lang);
    res[lang] = {
      pending, terms: lang === "en" || fs.existsSync(unitFile(lang, "terms")),
      findings: all.length, unverified: all.filter((f) => !f.verdict).length,
      verified: fs.existsSync(unitFile(lang, "verify")),
    };
  }
  return res;
};

const show = (lang, unit) => {
  const en = load("en"), tr = load(lang), base = baseFor(lang), ef = lang === "en" ? new Map() : englishFindings();
  const ids = plan().units[unit];
  const parts = [[]];
  let size = 0;
  for (const id of todo(lang, unit, en, tr)) {
    const [e, t] = [en.get(id), tr.get(id)];
    const lines = [`@${ids.indexOf(id) + 1} ${id}`, `E: ${enc(e.value)}`];
    if (lang !== "en") lines.push(`T: ${enc(t.value)}`);
    const comment = readJson(metaFile(e), {}).comment?.text || "";
    if (comment && (lang === "en" || e.value.length <= 40)) lines.push(`C: ${comment.length > 170 ? `${comment.slice(0, 170)}…` : comment}`);
    for (const f of flagsOf(id, e.value, t.value, lang, base)) lines.push(`! ${f}`);
    if (ef.has(id)) lines.push(`! ENGLISH IS WRONG: ${ef.get(id).d} => ${enc(ef.get(id).s || "")}`);
    const block = lines.join("\n");
    // Non-Latin scripts cost more tokens per character.
    const cost = block.length * (DENSE.has(lang) ? 1.7 : /Cyrl|ru|uk|bg/.test(lang) ? 1.25 : 1);
    if (size + cost > PART_CHARS && parts.at(-1).length) { parts.push([]); size = 0; }
    parts.at(-1).push(block); size += cost;
  }
  if (!parts[0].length) return console.log("nothing left to review in this unit");
  parts.forEach((p, i) => {
    const f = path.join(WORK, lang, `${unit}-${i + 1}.txt`);
    writeFile(f, `${p.join("\n")}\n== end of part ${i + 1}/${parts.length}, code ${hash(`${lang}${unit}${i}`, 6)} ==\n`);
    console.log(f);
  });
  console.log(`write findings to ${path.join(WORK, lang, `${unit}.out.json`)}`);
};

const CORE = ["room", "folder", "file", "form", "template", "workspace", "member", "guest", "user", "group", "owner", "manager", "administrator",
  "editor", "viewer", "reviewer", "commenter", "form filler", "content creator", "quota", "storage", "backup", "restore", "plugin", "add-on", "subscription",
  "plan", "payment", "wallet", "top up", "credit", "invoice", "billing", "link", "share", "access rights", "invite", "archive", "trash", "tag", "logo",
  "branding", "webhook", "API key", "third-party", "domain", "portal", "sign in", "log out", "password", "two-factor", "backup code", "encryption",
  "watermark", "vectorization", "knowledge base", "skill", "MCP server", "AI provider", "prompt", "chat", "tool", "dashboard", "submission", "fill out",
  "version history", "notification", "activity", "session", "device", "theme", "language", "upload", "download", "copy", "move", "rename", "delete", "remove",
  "disable", "enable", "save", "apply", "cancel", "settings"];
const termsShow = (lang) => {
  const en = load("en"), tr = load(lang), groups = new Map(), out = ["# A. Same English, different translations"];
  for (const [id, e] of en) {
    const k = e.value.trim().toLowerCase().replace(/[.…]+$/, "");
    if (!groups.has(k)) groups.set(k, new Map());
    const t = tr.get(id)?.value ?? "", n = t.trim().toLowerCase().replace(/[.…。։]+$/, "");
    groups.get(k).set(n, [...(groups.get(k).get(n) || []), `${id} = ${enc(t)}`]);
  }
  for (const [k, g] of groups) if (g.size > 1) out.push(`E: ${enc(k)}`, ...[...g.values()].flat().map((x) => `  ${x}`));
  out.push("", "# B. Core terms, shortest strings containing each");
  for (const term of CORE) {
    const re = new RegExp(`(?<![\\p{L}])${term}s?(?![\\p{L}])`, "iu");
    const hits = [...en].filter(([, e]) => re.test(e.value)).sort((a, b) => a[1].value.length - b[1].value.length);
    if (hits.length) out.push(`## ${term} (${hits.length} strings)`, ...hits.slice(0, 9).map(([id, e]) => `  ${id}: ${enc(e.value).slice(0, 90)} => ${enc(tr.get(id)?.value ?? "").slice(0, 110)}`));
  }
  const parts = [""];
  for (const l of out) { if (parts.at(-1).length + l.length > PART_CHARS / (DENSE.has(lang) ? 1.7 : 1)) parts.push(""); parts[parts.length - 1] += `${l}\n`; }
  parts.forEach((p, i) => {
    const f = path.join(WORK, lang, `terms-${i + 1}.txt`);
    writeFile(f, `${p}== end of part ${i + 1}/${parts.length}, code ${hash(`${lang}terms${i}`, 6)} ==\n`);
    console.log(f);
  });
  console.log(`write findings to ${path.join(WORK, lang, "terms.out.json")}`);
};

/* ------------------------------------------------------------- findings */

const checkSuggestion = (lang, en, cur, s) => {
  if (typeof s !== "string" || !s.trim()) return "no suggestion";
  if (s === cur) return "suggestion equals the current value";
  if (lang !== "en") {
    if (vars(s) !== vars(en)) return `{{variables}} differ from English: [${vars(s)}] vs [${vars(en)}]`;
    if (tags(s) !== tags(en)) return `<tags> differ from English: [${tags(s)}] vs [${tags(en)}]`;
    if ((s.match(/\n/g) || []).length !== (en.match(/\n/g) || []).length) return "number of \\n differs from English";
  }
  if (/\S {2,}\S/.test(s) && !/ {2,}/.test(en)) return "double space";
  if (/onlyoffice|docspace/i.test(s) && !/onlyoffice|docspace/i.test(en)) return "hardcoded brand name";
  if (/\\n|\\"/.test(s)) return "literal backslash escape inside the value";
  return null;
};

const submit = (lang, unit, file) => {
  const en = load("en"), tr = load(lang), isTerms = unit === "terms";
  const data = readJson(file) || die(`no ${file}`);
  const ids = isTerms ? null : plan().units[unit] || die(`no unit ${unit}`);
  const errors = [], out = [];
  const nParts = fs.readdirSync(path.join(WORK, lang)).filter((f) => new RegExp(`^${unit}-\\d+\\.txt$`).test(f)).length;
  const want = Array.from({ length: nParts }, (_, i) => hash(`${lang}${unit}${i}`, 6));
  const miss = want.filter((c) => !(data.codes || []).includes(c));
  if (miss.length) errors.push(`${miss.length} of ${nParts} part codes are missing in "codes": read every part to its end`);
  if (!Array.isArray(data.findings)) errors.push('"findings" must be an array');
  const dup = new Set();
  for (const f of data.findings || []) {
    const id = f.id || ids?.[f.n - 1];
    const tag = `finding ${f.n ?? f.id}`;
    if (!id || !en.has(id) || !tr.has(id)) { errors.push(`${tag}: unknown key`); continue; }
    if (!isTerms && f.k !== id.split(":").pop()) { errors.push(`${tag}: "k" must be the key name printed next to the number; number ${f.n} is ${id}, check that the finding is about this key`); continue; }
    if (dup.has(id)) { errors.push(`${tag}: second finding for ${id}, merge them`); continue; }
    dup.add(id);
    if (!TYPES.includes(f.type)) errors.push(`${tag}: type must be one of ${TYPES.join(", ")}`);
    if (!SEVERITIES.includes(f.sev)) errors.push(`${tag}: sev must be one of ${SEVERITIES.join(", ")}`);
    if (!f.d) errors.push(`${tag}: no description`);
    const bad = checkSuggestion(lang, en.get(id).value, tr.get(id).value, f.s);
    if (bad) errors.push(`${tag} (${id}): ${bad}`);
    out.push({ id, type: f.type, sev: f.sev, d: f.d, was: tr.get(id).value, s: f.s });
  }
  if (isTerms && (!data.terms || Object.keys(data.terms).length < 20)) errors.push('"terms" must map at least 20 English terms to the chosen translation');
  if (errors.length) die(`NOT STORED, fix and submit again:\n${errors.slice(0, 40).join("\n")}`);
  const st = { lang, unit, at: new Date().toISOString() };
  if (isTerms) { st.terms = data.terms; st.findings = out; } else {
    const prev = readJson(unitFile(lang, unit), { findings: [] });
    const fresh = new Set(todo(lang, unit, en, tr));
    st.hashes = ids.map((id) => (en.has(id) && tr.has(id) ? pairHash(en.get(id).value, tr.get(id).value) : "----")).join("");
    st.findings = [...prev.findings.filter((f) => !fresh.has(f.id)), ...out];
  }
  writeJson(unitFile(lang, unit), st);
  console.log(`stored ${out.length} findings for ${lang} ${unit}`);
};

/** findings of a language merged per key, with verdicts; drops the ones whose string changed */
function findings(lang) {
  const dir = path.join(STATE, lang);
  if (!fs.existsSync(dir)) return [];
  const tr = load(lang), en = load("en"), map = new Map();
  for (const f of fs.readdirSync(dir).filter((x) => /^(u\d+|terms)\.json$/.test(x)).sort().reverse())
    for (const x of readJson(path.join(dir, f)).findings) {
      if (tr.get(x.id)?.value !== x.was) continue;
      map.set(x.id, [...(map.get(x.id) || []), x]);
    }
  const verdicts = readJson(unitFile(lang, "verify"), { verdicts: {} }).verdicts;
  return [...map].map(([id, list]) => {
    const best = [...list].sort((a, b) => SEVERITIES.indexOf(a.sev) - SEVERITIES.indexOf(b.sev))[0];
    const sig = hash(list.map((x) => x.d + x.s).join("|"), 8);
    const v = verdicts[id]?.sig === sig ? verdicts[id] : null;
    return { ...best, en: en.get(id)?.value, d: v?.d || list.map((x) => x.d).join(" / "), alt: [...new Set(list.map((x) => x.s))], sig, ...(v?.type && { type: v.type }), ...(v?.sev && { sev: v.sev }), s: v?.s || best.s, verdict: v?.v };
  }).sort((a, b) => (a.id < b.id ? -1 : 1));
}
const confirmed = (lang) => findings(lang).filter((f) => f.verdict === "ok");

const verifyShow = (lang) => {
  const list = findings(lang).filter((f) => !f.verdict);
  if (!list.length) return console.log("nothing to verify");
  const terms = readJson(unitFile(lang, "terms"), {}).terms;
  const parts = [terms ? `Terms chosen for this language: ${JSON.stringify(terms)}\n\n` : ""];
  for (const f of list) {
    const c = readJson(metaFile(load.en.get(f.id)), {}).comment?.text || "";
    const b = `@${f.id} [${f.type}, ${f.sev}]\nE: ${enc(f.en)}\n${lang === "en" ? "" : `T: ${enc(f.was)}\n`}D: ${f.d}\n${f.alt.map((s) => `S: ${enc(s)}`).join("\n")}\n${f.alt.length > 1 ? "! CONFLICTING SUGGESTIONS, give the final one\n" : ""}${c ? `C: ${c.slice(0, 200)}\n` : ""}`;
    if (parts.at(-1).length + b.length > PART_CHARS / (DENSE.has(lang) ? 1.7 : 1.1)) parts.push("");
    parts[parts.length - 1] += b;
  }
  parts.forEach((p, i) => { const f = path.join(WORK, lang, `verify-${i + 1}.txt`); writeFile(f, `${p}== end of part ${i + 1}/${parts.length}, code ${hash(`${lang}verify${i}`, 6)} ==\n`); console.log(f); });
  writeJson(path.join(WORK, lang, "verify.parts.json"), { parts: parts.length, sigs: Object.fromEntries(list.map((f) => [f.id, f.sig])) });
  console.log(`${list.length} findings; write verdicts to ${path.join(WORK, lang, "verify.out.json")}`);
};

const verify = (lang, file) => {
  const data = readJson(file) || die(`no ${file}`), { parts, sigs } = readJson(path.join(WORK, lang, "verify.parts.json")) || die("run verify-show first");
  const all = new Map(findings(lang).map((f) => [f.id, f])), en = load("en"), errors = [];
  if (Array.from({ length: parts }, (_, i) => hash(`${lang}verify${i}`, 6)).some((c) => !(data.codes || []).includes(c))) errors.push('part codes are missing in "codes"');
  for (const r of data.reject || []) if (!sigs[r.id] || !r.why) errors.push(`reject ${r.id}: unknown key or no "why"`);
  for (const c of data.change || []) {
    if (!sigs[c.id]) { errors.push(`change ${c.id}: unknown key`); continue; }
    if (c.type && !TYPES.includes(c.type)) errors.push(`change ${c.id}: bad type`);
    if (c.sev && !SEVERITIES.includes(c.sev)) errors.push(`change ${c.id}: bad sev`);
    if (c.s !== undefined) { const bad = checkSuggestion(lang, en.get(c.id).value, all.get(c.id).was, c.s); if (bad) errors.push(`change ${c.id}: ${bad}`); }
  }
  const rej = new Map((data.reject || []).map((r) => [r.id, r])), chg = new Map((data.change || []).map((c) => [c.id, c]));
  for (const id of Object.keys(sigs)) if (all.get(id)?.alt.length > 1 && !rej.has(id) && !chg.get(id)?.s) errors.push(`${id}: conflicting suggestions, put the final "s" into "change"`);
  if (errors.length) die(`NOT STORED, fix and submit again:\n${errors.slice(0, 40).join("\n")}`);
  const st = readJson(unitFile(lang, "verify"), { lang, verdicts: {} });
  st.at = new Date().toISOString();
  for (const [id, sig] of Object.entries(sigs)) {
    const { id: _, ...c } = chg.get(id) || {};
    st.verdicts[id] = rej.has(id) ? { sig, v: "rejected", why: rej.get(id).why } : { sig, v: "ok", ...c };
  }
  writeJson(unitFile(lang, "verify"), st);
  console.log(`${Object.keys(sigs).length} verdicts, ${rej.size} rejected, ${chg.size} changed`);
  meta([lang]);
};

/* ----------------------------------------------------------------- meta */

/** One writer at a time: several languages share each .meta file. */
const locked = (fn) => {
  const lock = path.join(WORK, "meta.lock");
  fs.mkdirSync(WORK, { recursive: true });
  for (let i = 0; ; i++) {
    try { fs.mkdirSync(lock); break; } catch (e) {
      if (e.code !== "EEXIST") throw e;
      if (Date.now() - (fs.statSync(lock, { throwIfNoEntry: false })?.mtimeMs ?? Date.now()) > 120000) { fs.rmSync(lock, { recursive: true, force: true }); continue; }
      if (i > 600) die("meta.lock is held");
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200);
    }
  }
  try { return fn(); } finally { fs.rmSync(lock, { recursive: true, force: true }); }
};

/** Replaces only the issues this script wrote; other checkers' issues and approvals stay. */
const meta = (langs) => locked(() => {
  const en = load("en");
  const want = Object.fromEntries(langs.map((l) => [l, new Map(confirmed(l).map((f) => [f.id, f]))]));
  const at = Object.fromEntries(langs.map((l) => [l, readJson(unitFile(l, "verify"), {}).at]));
  let written = 0;
  for (const [id, e] of en) {
    const file = metaFile(e);
    if (!fs.existsSync(file)) continue;
    const raw = fs.readFileSync(file, "utf8"), m = JSON.parse(raw);
    for (const lang of langs) {
      const f = want[lang].get(id), cur = m.languages?.[lang];
      if (!f && !cur?.ai_spell_check_issues?.some((i) => i.checked_by === BY)) continue;
      m.languages[lang] ??= { ai_translated: false, ai_model: null, ai_spell_check_issues: [], approved_at: null };
      const keep = (m.languages[lang].ai_spell_check_issues || []).filter((i) => i.checked_by !== BY);
      if (f) keep.push({ type: f.type, severity: f.sev, description: f.d, suggestion: f.s, checked_at: at[lang], checked_by: BY });
      m.languages[lang].ai_spell_check_issues = keep;
    }
    const next = JSON.stringify(m, null, 2) + (raw.endsWith("\n") ? "\n" : "");
    if (next !== raw) { writeFile(file, next); written++; }
  }
  console.log(`.meta files changed: ${written}`);
});

/* --------------------------------------------------------------- report */

const cell = (s) => enc(s ?? "").replace(/\|/g, "\\|").replace(/</g, "&lt;").replace(/`/g, "\\`");
/** what the reviewers wrote about a language as a whole */
const remarks = (lang) => {
  const notes = readJson(path.join(STATE, "notes.json"), {});
  const pick = [["terms", "Terminology"], ["verify", "Second review"]].filter(([k]) => notes[`${lang}:${k}`]);
  return pick.length ? `\n## Reviewers' notes\n\n${pick.map(([k, t]) => `- **${t}:** ${notes[`${lang}:${k}`].replace(/</g, "&lt;")}`).join("\n")}\n` : "";
};
const report = () => {
  const st = status(), names = new Intl.DisplayNames(["en"], { type: "language" });
  const rows = [], byKey = new Map(), totals = {};
  for (const lang of languages()) {
    const ok = confirmed(lang), n = (s) => ok.filter((f) => f.sev === s).length;
    const p = Object.keys(st[lang].pending).length, u = Object.keys(plan().units).length;
    for (const f of ok) { totals[f.type] = (totals[f.type] || 0) + 1; if (lang !== "en") byKey.set(f.id, [...(byKey.get(f.id) || []), lang]); }
    rows.push(`| [${lang}](languages/${lang}.md) | ${names.of(lang)} | ${u - p}/${u} | ${st[lang].verified && !st[lang].unverified ? "yes" : "no"} | ${n("critical")} | ${n("major")} | ${n("minor")} | ${ok.length} |`);
    const body = SEVERITIES.map((sev) => {
      const l = ok.filter((f) => f.sev === sev);
      if (!l.length) return "";
      return `\n## ${sev[0].toUpperCase()}${sev.slice(1)} (${l.length})\n\n| Key | Type | English | ${lang === "en" ? "" : "Current | "}Suggested | Problem |\n|---|---|---|---|---|${lang === "en" ? "" : "---|"}\n${l.map((f) => `| ${f.id} | ${f.type} | ${cell(f.en)} | ${lang === "en" ? "" : `${cell(f.was)} | `}${cell(f.s)} | ${cell(f.d)} |`).join("\n")}\n`;
    }).join("");
    writeFile(path.join(OUT, "languages", `${lang}.md`), `# ${names.of(lang)} (${lang})\n\n[Back to the summary](../README.md)\n\nUnits reviewed: ${u - p}/${u}. Confirmed findings: ${ok.length}.\n${remarks(lang)}${body}`);
  }
  const wide = [...byKey].filter(([, l]) => l.length >= WIDE).sort((a, b) => b[1].length - a[1].length);
  const left = Object.entries(st).filter(([, s]) => Object.keys(s.pending).length || !s.terms || !s.verified || s.unverified);
  const summary = fs.existsSync(path.join(OUT, "summary.md")) ? `${fs.readFileSync(path.join(OUT, "summary.md"), "utf8").trim()}\n\n` : "";
  writeFile(path.join(OUT, "README.md"), `# Translation audit

${summary}## Results by language

| Language | Name | Units reviewed | Second review | Critical | Major | Minor | Total |
|---|---|---|---|---|---|---|---|
${rows.join("\n")}

- **Critical**: the string misleads the user or breaks: opposite or wrong meaning, a lost variable, the wrong language.
- **Major**: a visible error: grammar, a missing part of the sentence, the wrong term.
- **Minor**: punctuation, inconsistent wording, style.

## Findings by type

| Type | Count |
|---|---|
${Object.entries(totals).sort((a, b) => b[1] - a[1]).map(([t, n]) => `| ${t} | ${n} |`).join("\n")}

## Keys with findings in ${WIDE} or more languages

These usually point at an unclear or recently reworded English string.

| Key | English | Languages |
|---|---|---|
${wide.map(([id, l]) => `| ${id} | ${cell(load("en").get(id)?.value).slice(0, 160)} | ${l.length}: ${l.join(", ")} |`).join("\n")}

## Continuing an interrupted run

${left.length ? `Still open: ${left.map(([l]) => l).join(", ")}.` : "Nothing is left to review."} Progress is stored per unit in [state](state), so finished units are never repeated.

\`\`\`bash
node .claude/scripts/i18n/translation-audit.mjs status    # what is left
node .claude/scripts/i18n/translation-audit.mjs prepare   # add units for new keys
node .claude/scripts/i18n/translation-audit.mjs meta      # rewrite confirmed findings into .meta
node .claude/scripts/i18n/translation-audit.mjs report    # rebuild these pages
\`\`\`

A string edited after its review counts as pending again, and its old finding is dropped from the pages and, after \`meta\`, from \`.meta\`.
Each confirmed finding is also stored in the key's \`.meta\` file under \`languages.<lang>.ai_spell_check_issues\` with \`checked_by: "${BY}"\`, where the translation app shows it.
`);
  console.log(rows.join("\n"));
};

const [cmd, ...a] = process.argv.slice(2);
load.en = load("en");
const match = (re, s) => (!re ? true : re.startsWith("!") ? !new RegExp(re.slice(1), "iu").test(s) : new RegExp(re, "iu").test(s));
const commands = {
  prepare, show: () => show(a[0], a[1]), terms: () => termsShow(a[0]), submit: () => submit(a[0], a[1], a[2]),
  "verify-show": () => verifyShow(a[0]), verify: () => verify(a[0], a[1]), meta: () => meta(a.length ? a : languages()), report,
  status: () => {
    const s = status();
    if (a.includes("--json")) return console.log(JSON.stringify(s));
    for (const [l, x] of Object.entries(s)) console.log(l.padEnd(11), `pending: ${Object.keys(x.pending).join(",") || "-"}`.padEnd(34), `terms: ${x.terms ? "done" : "-"}`.padEnd(13), `findings: ${x.findings} (${x.unverified} unverified)`);
  },
  grep: () => {
    const tr = load(a[0]);
    const hits = [...load.en].filter(([id, e]) => match(a[1], e.value) && match(a[2], tr.get(id)?.value ?? ""));
    for (const [id, e] of hits.slice(0, 120)) console.log(`${id}: ${enc(e.value).slice(0, 220)} => ${enc(tr.get(id)?.value ?? "").slice(0, 260)}`);
    console.log(`${hits.length} matches${hits.length > 120 ? ", first 120 shown" : ""}`);
  },
  key: () => {
    const e = load.en.get(a[0]) || die("unknown key"), m = readJson(metaFile(e), {});
    console.log(JSON.stringify({ en: e.value, ...(a[1] && { [a[1]]: load(a[1]).get(a[0])?.value }), comment: m.comment?.text, usage: (m.usage || []).slice(0, 3) }, null, 1).slice(0, 6000));
  },
};
(commands[cmd] || (() => die("commands: " + Object.keys(commands).join(", "))))();
