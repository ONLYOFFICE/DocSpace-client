// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from "vitest";

import enCommon from "PUBLIC_DIR/locales/en/Common.json";

const common = enCommon as Record<string, string>;
const SUFFIX = "WithRecoveryKey";

describe("Texts about who can open the files have a wording for a portal with a recovery key", () => {
  const second = Object.keys(common).filter((key) => key.endsWith(SUFFIX));

  it("Second wording read", () => {
    expect(second).toHaveLength(11);
    for (const key of second) {
      expect(common[key.slice(0, -SUFFIX.length)], key).toBeDefined();
      expect(common[key].toLowerCase(), key).not.toContain("end-to-end");
      expect(common[key], key).toContain("recovery key");
    }
  });
});
