#!/usr/bin/env node
/**
 * Every automatic check of the OpenSpec specs in one run. Read-only: never
 * edits a file.
 *
 *   1. coverage.mjs stale   cited test lines that no longer open a test
 *   2. coverage.mjs lint    requirement bodies of 500 characters or more,
 *                           control characters, a line break written as text
 *   3. openspec validate --all --strict   the structure of every main spec
 *                           and change; the same command the pre-push gate
 *                           runs when the pushed commits touch openspec/
 *
 * All three run even when one fails, so one run shows every finding; the
 * exit code is 1 if any of them failed. The validator's version is read from
 * lefthook.yml, so the pin stays in one place. The first run downloads it and
 * needs the network.
 *
 * None of this checks that a requirement is true: a CODE-ONLY or SERVER-SPEC
 * row is only as good as the reading behind it.
 *
 * Usage: pnpm test:openspec   (or node .claude/scripts/openspec/check.mjs)
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const COVERAGE = join(ROOT, ".claude/scripts/openspec/coverage.mjs");

const pin = readFileSync(join(ROOT, "lefthook.yml"), "utf8").match(
  /@fission-ai\/openspec@[\w.-]+/,
)?.[0];

if (!pin) {
  console.error("lefthook.yml names no @fission-ai/openspec version");
  process.exit(1);
}

const run = (command, args, options = {}) =>
  spawnSync(command, args, {
    cwd: ROOT,
    stdio: "inherit",
    env: { ...process.env, OPENSPEC_TELEMETRY: "0" },
    ...options,
  }).status === 0;

const steps = [
  {
    name: "Cited test lines (coverage.mjs stale)",
    ok: () => run(process.execPath, [COVERAGE, "stale"]),
  },
  {
    name: "Requirement lint (coverage.mjs lint)",
    ok: () => run(process.execPath, [COVERAGE, "lint"]),
  },
  {
    name: `Structure (${pin} validate --all --strict)`,
    // One command line through the shell: npx is npx.cmd on Windows.
    ok: () => run(`npx -y ${pin} validate --all --strict`, [], { shell: true }),
  },
];

const results = steps.map(({ name, ok }) => {
  console.log(`\n=== ${name}\n`);
  return { name, passed: ok() };
});

console.log("\n=== OpenSpec checks\n");
for (const { name, passed } of results)
  console.log(`${passed ? "ok  " : "FAIL"}  ${name}`);

process.exit(results.every(({ passed }) => passed) ? 0 : 1);
