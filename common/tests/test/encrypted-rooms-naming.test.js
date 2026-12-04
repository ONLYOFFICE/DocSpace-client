import { describe, it, expect } from "vitest";

const fs = require("fs");
const path = require("path");
const { BASE_DIR } = require("../utils/files");

// Spec: private-rooms/sidebar-section, "The section and its rooms are called encrypted"
const localeDirs = [
  path.join(BASE_DIR, "public", "locales", "en"),
  ...fs
    .readdirSync(path.join(BASE_DIR, "packages"))
    .map((name) =>
      path.join(BASE_DIR, "packages", name, "public", "locales", "en"),
    )
    .filter((dir) => fs.existsSync(dir)),
];

describe("Encrypted rooms naming", () => {
  it("No text says private: no English value calls the section or its rooms private", () => {
    const found = [];

    for (const dir of localeDirs) {
      for (const file of fs.readdirSync(dir)) {
        if (!file.endsWith(".json")) continue;
        const values = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
        for (const [key, value] of Object.entries(values)) {
          if (/private[ -]rooms?/i.test(String(value)))
            found.push(`${path.relative(BASE_DIR, dir)}/${file}: ${key}`);
        }
      }
    }

    expect(found).toEqual([]);
  });
});
