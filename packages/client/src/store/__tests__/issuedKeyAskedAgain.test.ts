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

import { beforeEach, describe, expect, it, vi } from "vitest";

// The harnesses register the mocks the stores see; import them first.
import { createTestFilesActionsStore } from "../filesActionsStore/__tests__/testHarness";
import { createTestFilesStore } from "../filesStore/__tests__/testHarness";
import { askIssuedKeyAgain } from "@docspace/shared/services/encryption/recovery-key-trust";
import MediaViewerDataStore from "../MediaViewerDataStore";

vi.mock("@docspace/shared/services/encryption/recovery-key-trust", async (io) => ({
  ...(await io<object>()),
  askIssuedKeyAgain: vi.fn(),
}));

const encrypted = { id: 7, title: "a1b2.docx", encrypted: true };
const plain = { id: 8, title: "Plain.docx", encrypted: false };

// Spec: private-rooms/encryption-core, "An issued file key waits for a confirmed pin of the recovery key"
describe("Asked again after the user's own action", () => {
  beforeEach(() => {
    vi.mocked(askIssuedKeyAgain).mockClear();
    vi.stubGlobal("open", vi.fn());
  });

  // Without a user the action ends right after its start.
  const actions = () =>
    createTestFilesActionsStore({
      userStore: { user: null, encryptionKeys: [{ id: "k1" }] },
    });

  it.each([
    ["download", () => actions().downloadEncryptedFile(encrypted as never)],
    ["archive", () => actions().downloadEncryptedFilesAsZip([encrypted, encrypted] as never)],
    ["copy", () => actions().copyEncryptedFilesToFolder([encrypted, encrypted] as never, 2)],
  ])("%s: one time for the action", async (_name, act) => {
    await act();
    expect(askIssuedKeyAgain).toHaveBeenCalledTimes(1);
  });

  it("editor: an encrypted file only", () => {
    const store = createTestFilesStore({
      filesSettingsStore: { isEncryptedEditingAvailable: true, openOnNewPage: false },
    });
    store.files = [encrypted, plain] as never;

    store.openDocEditor(plain.id);
    expect(askIssuedKeyAgain).not.toHaveBeenCalled();
    store.openDocEditor(encrypted.id);
    expect(askIssuedKeyAgain).toHaveBeenCalledTimes(1);
  });

  it("media viewer: an encrypted file only, and not when it closes", () => {
    const store = new MediaViewerDataStore(
      { files: [encrypted, plain] } as never,
      {} as never,
      {} as never,
    );

    store.setMediaViewerData({ visible: true, id: plain.id });
    store.setMediaViewerData({ visible: false, id: null });
    expect(askIssuedKeyAgain).not.toHaveBeenCalled();
    store.setMediaViewerData({ visible: true, id: encrypted.id });
    expect(askIssuedKeyAgain).toHaveBeenCalledTimes(1);
  });
});
