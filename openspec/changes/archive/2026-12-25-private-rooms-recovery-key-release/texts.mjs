// Puts the present English texts of Common.json into the tables of texts.md and
// fails when a key of the recovery key is missing there. Run from the repository
// root: node openspec/changes/private-rooms-recovery-key-release/texts.mjs
import { readFileSync, writeFileSync } from "node:fs";

const file = new URL("texts.md", import.meta.url);
const texts = JSON.parse(readFileSync("public/locales/en/Common.json", "utf8"));
const cell = (key) => texts[key].replaceAll("|", "\\|").replaceAll("\n", " ");
const listed = new Set();

const page = readFileSync(file, "utf8").replace(
  /^\| `(\w+)` \| ([^|]*) \| .* \|$/gm,
  (_row, key, place) => {
    if (!(key in texts)) throw new Error(`${key} is not in Common.json`);
    listed.add(key);
    return `| \`${key}\` | ${place} | ${cell(key)} |`;
  },
);

// the last column of the table of corrected texts
const corrected = page.replace(/^\| (\w+) \| (.*) \| .* \|$/gm, (row, key, before) =>
  key in texts ? `| ${key} | ${before} | ${cell(key)} |` : row,
);

const wanted = Object.keys(texts).filter(
  (key) =>
    /RecoveryKey|^OrganizationKey|^RestoreAccess|^RequestAccessAgain/.test(key) ||
    key === "RoomUserAddedByOrganization" ||
    `${key}WithRecoveryKey` in texts,
);
const missing = wanted.filter((key) => !listed.has(key));
if (missing.length > 0) throw new Error(`Not in texts.md: ${missing.join(", ")}`);
writeFileSync(file, corrected);
console.log(`${listed.size} texts in texts.md, ${wanted.length} in Common.json`);
