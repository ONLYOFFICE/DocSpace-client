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

import { describe, expect, it, vi } from "vitest";

// The chat package ships stylesheets Node cannot load; nothing here renders it.
vi.mock("@onlyoffice/apps-ui-kit/ai-agent/providers/ai-chat-store", () => ({
  useAiChatStoreOptional: vi.fn(),
}));
vi.mock("@onlyoffice/apps-ui-kit/ai-agent/ai-chat-panel", () => ({
  useOpenAiChat: vi.fn(),
  useAiChatPanel: vi.fn(),
}));
vi.mock("@onlyoffice/apps-ui-kit/ai-agent/providers/files", () => ({
  useAttachHostFilesToChat: vi.fn(),
  notifyAlreadyAttached: vi.fn(),
  notifyAttachmentLimit: vi.fn(),
}));

import DocsLayout from ".";
import { makeDropUpload } from "./drop-upload";
import { makeOpenFile, refusesEncryptedOpen } from "./open-encrypted";

type DocsLayoutProps = Parameters<typeof DocsLayout>[0];

describe("drops on a private page", () => {
  const files = [new File(["x"], "report.docx")];

  it("File dropped on a row of an archived room", async () => {
    const genericUpload = vi.fn(async () => {});
    const drop = makeDropUpload({
      isPrivate: true,
      privateUpload: undefined,
      genericUpload,
      canCreate: false,
    });

    await drop(files, 42);

    expect(genericUpload).not.toHaveBeenCalled();
  });

  it("File dropped without the create right", async () => {
    const genericUpload = vi.fn(async () => {});
    const privateUpload = vi.fn(async () => {});
    const drop = makeDropUpload({
      isPrivate: true,
      privateUpload,
      genericUpload,
      canCreate: false,
    });

    await drop(files, 42);
    await drop(files);

    expect(privateUpload).not.toHaveBeenCalled();
    expect(genericUpload).not.toHaveBeenCalled();
  });

  it("Member uploads a file", async () => {
    const genericUpload = vi.fn(async () => {});
    const privateUpload = vi.fn(async () => {});
    const drop = makeDropUpload({
      isPrivate: true,
      privateUpload,
      genericUpload,
      canCreate: true,
    });

    await drop(files, 42);

    expect(privateUpload).toHaveBeenCalledWith(files, 42);
    expect(genericUpload).not.toHaveBeenCalled();
  });
});

describe("DocsLayout", () => {
  it("No plaintext through a generic page: the private room page offers no AI chat", () => {
    const privatePage = DocsLayout({ isPrivate: true } as DocsLayoutProps);
    const genericPage = DocsLayout({ isPrivate: false } as DocsLayoutProps);

    expect(privatePage.props.ai).toBeUndefined();
    expect(privatePage.type).not.toBe(genericPage.type);
  });
});

describe("refusesEncryptedOpen", () => {
  const encrypted = { encrypted: true };

  it("Capability absent", () => {
    expect(refusesEncryptedOpen(true, encrypted, null)).toBe(true);
    expect(refusesEncryptedOpen(true, encrypted, {})).toBe(true);
    expect(
      refusesEncryptedOpen(true, encrypted, {
        docServiceEncryptionSupported: false,
      }),
    ).toBe(true);
  });

  it("Capability present", () => {
    expect(
      refusesEncryptedOpen(true, encrypted, {
        docServiceEncryptionSupported: true,
      }),
    ).toBe(false);
  });

  it("Plain file, or a page that is not private", () => {
    expect(refusesEncryptedOpen(true, { encrypted: false }, null)).toBe(false);
    expect(refusesEncryptedOpen(false, encrypted, null)).toBe(false);
  });
});

describe("opening a file that must be converted", () => {
  const mustConvert = (encrypted: boolean) =>
    ({ id: 7, encrypted, viewAccessibility: { MustConvert: true } }) as never;

  const open = (
    isPrivate: boolean,
    docServiceEncryptionSupported: boolean,
  ) => {
    const info = vi.fn();
    const requestConvert = vi.fn();
    const openFileInEditor = vi.fn();
    const openFile = makeOpenFile({
      isPrivate,
      filesSettings: { docServiceEncryptionSupported },
      t: (key) => key,
      info,
      requestConvert,
      openFileInEditor,
    });
    return { openFile, info, requestConvert, openFileInEditor };
  };

  it("Encrypted file that must be converted opened", () => {
    const { openFile, info, requestConvert, openFileInEditor } = open(
      true,
      true,
    );

    openFile(mustConvert(true));

    expect(info).toHaveBeenCalledWith("Common:PrivateRoomConvertNotSupported");
    expect(requestConvert).not.toHaveBeenCalled();
    expect(openFileInEditor).not.toHaveBeenCalled();
  });

  it("Encrypted file that must be converted, Document Server without encryption", () => {
    const { openFile, info, requestConvert, openFileInEditor } = open(
      true,
      false,
    );

    openFile(mustConvert(true));

    expect(info).toHaveBeenCalledTimes(1);
    expect(info).toHaveBeenCalledWith("Common:PrivateRoomConvertNotSupported");
    expect(requestConvert).not.toHaveBeenCalled();
    expect(openFileInEditor).not.toHaveBeenCalled();
  });

  // Spec: private-rooms/sdk-surface, "SDK opens only formats the editor opens encrypted"
  const openWithList = () => {
    const info = vi.fn();
    const requestConvert = vi.fn();
    const openFileInEditor = vi.fn();
    const openFile = makeOpenFile({
      isPrivate: true,
      filesSettings: {
        docServiceEncryptionSupported: true,
        extsWebEncrypt: [".docx"],
      },
      t: (key) => key,
      info,
      requestConvert,
      openFileInEditor,
    });
    return { openFile, info, requestConvert, openFileInEditor };
  };
  const encrypted = (fileExst: string) =>
    ({
      id: 8,
      encrypted: true,
      fileExst,
      viewAccessibility: { WebEdit: true },
    }) as never;

  it("Format outside the list opened", () => {
    const { openFile, info, requestConvert, openFileInEditor } = openWithList();

    openFile(encrypted(".docxf"));

    expect(info).toHaveBeenCalledWith("Common:PrivateRoomFormatNotSupported");
    expect(requestConvert).not.toHaveBeenCalled();
    expect(openFileInEditor).not.toHaveBeenCalled();
  });

  it("Format of the list", () => {
    const { openFile, info, openFileInEditor } = openWithList();
    const file = encrypted(".docx");

    openFile(file);

    expect(info).not.toHaveBeenCalled();
    expect(openFileInEditor).toHaveBeenCalledWith(file, undefined);
  });

  it("File outside private rooms that must be converted", () => {
    const { openFile, info, requestConvert } = open(false, false);
    const file = mustConvert(false);

    openFile(file);

    expect(requestConvert).toHaveBeenCalledWith(file);
    expect(info).not.toHaveBeenCalled();
  });
});
