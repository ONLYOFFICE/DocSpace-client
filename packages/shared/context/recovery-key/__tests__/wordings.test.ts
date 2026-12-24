// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only
import { describe, expect, it } from "vitest";

import enCommon from "PUBLIC_DIR/locales/en/Common.json";

const common = enCommon as Record<string, string>;
const SUFFIX = "WithRecoveryKey";

const ACCESS_TEXTS = [
  "KeySetupNotStored",
  "KeySetupPassphraseWarningText",
  "RecoveryKitWhatText",
  "RecoveryPhraseHint",
  "RecoveryPhraseWarning",
  "RecoveryPhraseWarningText",
  "ResetEncryptionKeysHint",
  "ResetEncryptionKeysWarning",
  "DeleteKeyAffectedRooms",
  "DeleteKeyWarning",
  "UnusedEncryptionKeysNotice",
  "EncryptedFileKeyReplaced",
  "PrivateRoomReplacedKeyBarTitle",
  "PrivateRoomReplacedKeyBarText",
  "GhostStateDetected",
].map((key) => key + SUFFIX);

describe("Texts about who can open the files have a wording for a portal with a recovery key", () => {
  const second = Object.keys(common).filter(
    (key) => key.endsWith(SUFFIX) && !ACCESS_TEXTS.includes(key),
  );

  it("Second wording read", () => {
    expect(second).toHaveLength(11);
    for (const key of second) {
      expect(common[key.slice(0, -SUFFIX.length)], key).toBeDefined();
      expect(common[key].toLowerCase(), key).not.toContain("end-to-end");
      expect(common[key], key).toContain("recovery key");
    }
  });
});

describe("Texts that say access cannot be restored have a wording for a portal with a recovery key", () => {
  it("Each affected text", () => {
    for (const key of ACCESS_TEXTS) {
      expect(common[key], key).toBeDefined();
      expect(common[key], key).toContain("administrator");
      expect(common[key], key).not.toMatch(/onlyoffice|docspace/i);
    }
  });
});

describe("Texts of the recovery key name what it does not reach", () => {
  it.each([
    ["Readers listed", SUFFIX],
    ["Readers listed without a recovery key", ""],
  ])("%s", (_name, suffix) => {
    for (const key of [
      "DashboardE2eRoomsDescription",
      "EncryptedRoomsNoKeyDescription",
      "PrivateRoomDescription",
      "PrivateRoomDisclosureBody",
      "PrivateRoomPanelDescription",
      "PrivateRoomsListEmptyDescription",
      "PrivateRoomsSectionNote",
    ]) {
      expect(common[key + suffix], key).toContain("people who have a link");
    }
  });

  it("Stored keys deleted", () => {
    for (const key of [
      "OrganizationKeyDisableText",
      "OrganizationKeyDeleteNowText",
      "OrganizationKeyFormerDeleteText",
      "OrganizationKeyReplaceExposedText",
    ]) {
      expect(common[key], key).toMatch(/Copies of the database made .* still contain them/);
    }
  });
});
