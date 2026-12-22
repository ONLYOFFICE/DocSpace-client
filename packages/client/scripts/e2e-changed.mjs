/*
 * Copyright (C) Ascensio System SIA, 2009-2026
 *
 * This program is a free software product. You can redistribute it and/or
 * modify it under the terms of the GNU Affero General Public License (AGPL)
 * version 3 as published by the Free Software Foundation, together with the
 * additional terms provided in the LICENSE file.
 *
 * This program is distributed WITHOUT ANY WARRANTY; without even the implied
 * warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. For
 * details, see the GNU AGPL at: https://www.gnu.org/licenses/agpl-3.0.html
 *
 * You can contact Ascensio System SIA by email at info@onlyoffice.com
 * or by postal mail at 20A-6 Ernesta Birznieka-Upisha Street, Riga,
 * LV-1050, Latvia, European Union.
 *
 * The interactive user interfaces in modified versions of the Program
 * are required to display Appropriate Legal Notices in accordance with
 * Section 5 of the GNU AGPL version 3.
 *
 * No trademark rights are granted under this License.
 *
 * All non-code elements of the Product, including illustrations,
 * icon sets, and technical writing content, are licensed under the
 * Creative Commons Attribution-ShareAlike 4.0 International License:
 * https://creativecommons.org/licenses/by-sa/4.0/legalcode
 *
 * This license applies only to such non-code elements and does not
 * modify or replace the licensing terms applicable to the Program's
 * source code, which remains licensed under the GNU Affero General
 * Public License v3.
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const packageDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const shell = process.platform === "win32";

const git = (...args) => {
  const result = spawnSync("git", args, { cwd: packageDir, encoding: "utf8" });
  return result.status === 0 ? result.stdout.trim() : "";
};

const resolveBase = () => {
  if (process.argv[2]) return process.argv[2];

  const branch = git("rev-parse", "--abbrev-ref", "HEAD");
  const reviewBase = git("config", `branch.${branch}.reviewBase`);

  return reviewBase || "origin/develop";
};

const base = resolveBase();
const mergeBase = git("merge-base", "HEAD", base);

if (!mergeBase) {
  console.error(`Cannot find a common ancestor of HEAD and ${base}.`);
  process.exit(1);
}

const list = spawnSync(
  "pnpm",
  [
    "exec",
    "playwright",
    "test",
    "--list",
    `--only-changed=${mergeBase}`,
    "--reporter=json",
  ],
  { cwd: packageDir, encoding: "utf8", shell, maxBuffer: 64 * 1024 * 1024 },
);

const jsonStart = list.stdout.indexOf("{");

if (jsonStart < 0) {
  process.stderr.write(list.stderr);
  console.error("Playwright did not return a test list.");
  process.exit(1);
}

const report = JSON.parse(list.stdout.slice(jsonStart));
const files = [
  ...new Set((report.suites ?? []).map((suite) => suite.file)),
].sort();

if (files.length === 0) {
  console.log(
    `No spec is affected by the changes since ${base} (${mergeBase.slice(0, 10)}).`,
  );
  console.log(
    "Specs import tests and mocks, never src/: a product change selects nothing, run the full suite for it.",
  );
  process.exit(0);
}

console.log(`Specs affected since ${base} (${mergeBase.slice(0, 10)}):`);
for (const file of files) console.log(`  ${file}`);

const workers = process.env.WORKERS ? ["-e", `WORKERS=${process.env.WORKERS}`] : [];

const run = spawnSync(
  "docker-compose",
  [
    "run",
    "--rm",
    "-T",
    ...workers,
    "tests-local",
    "pnpm",
    "exec",
    "playwright",
    "test",
    ...files.map((file) => `__tests__/${file}`),
  ],
  { cwd: packageDir, stdio: "inherit", shell },
);

process.exit(run.status ?? 1);
