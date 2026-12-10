/*
 * Copyright (C) Ascensio System SIA, 2009-2026
 *
 * This program is a free software product. You can redistribute it and/or
 * modify it under the terms of the GNU Affero General Public License (AGPL)
 * version 3 as published by the Free Software Foundation, together with the
 * additional terms provided in the LICENSE file.
 *
 * This program is distributed WITHOUT ANY WARRANTY, without even the implied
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

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ValidationStatus } from "@docspace/shared/enums";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { getCorrectDate } from "@onlyoffice/apps-ui-kit/utils/date/getCorrectDate";

import { PrivateLinkPage } from "..";

const validatePublicRoomKey = vi.hoisted(() => vi.fn());
const getFileInfo = vi.hoisted(() => vi.fn());
const getFolder = vi.hoisted(() => vi.fn());
const visitor = vi.hoisted(() => ({
  openVisitorLink: vi.fn(),
  readVisitorFileName: vi.fn(),
  decryptVisitorFile: vi.fn(),
}));
const triggerFileDownload = vi.hoisted(() => vi.fn());

vi.mock("@docspace/shared/api/rooms", () => ({ validatePublicRoomKey }));
vi.mock("@docspace/shared/api/files", () => ({
  getFileInfo,
  getFolder,
  getSettingsFiles: async () => ({ extsImagePreviewed: [".png"] }),
}));
vi.mock("@docspace/shared/api/files/filter", () => ({
  default: { getDefault: () => ({}) },
}));
vi.mock(
  "@docspace/shared/services/private-room/private-link-visitor",
  async (io) => ({ ...((await io()) as object), ...visitor }),
);
vi.mock("@docspace/shared/services/private-room/encrypted-download", () => ({
  triggerFileDownload,
}));
const store = vi.hoisted(() => ({
  getIcon: () => "file.svg",
  getFolderIcon: () => "folder.svg",
  setFilesSettings: vi.fn(),
  extsWebEncrypt: [".docx", ".odt"] as string[],
  extsMustConvert: [".odt"] as string[],
}));
vi.mock("SRC_DIR/store/useStore", () => ({ useStore: () => store }));
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { error: vi.fn() },
}));
vi.mock("@onlyoffice/apps-ui-kit/components/portal", () => ({
  Portal: ({ element }: { element: React.ReactNode }) => element,
}));

type TViewerProps = {
  playlist: { fileId: number; title: string; src: string }[];
  currentFileId: number;
  resolveTitle: (item: { id: number; title: string }) => string;
  decryptFile: (params: object) => Promise<{ fileName?: string } | null>;
  onClickDownload: (file: object) => void;
  onClose: () => void;
};
const viewer = vi.hoisted(() => ({ props: null as TViewerProps | null }));
vi.mock("@onlyoffice/apps-ui-kit/media-viewer/MediaViewer", () => ({
  default: (props: TViewerProps) => {
    viewer.props = props;
    const current = props.playlist.find(
      (item) => item.fileId === props.currentFileId,
    );
    return (
      <div data-testid="media_viewer">
        {current ? props.resolveTitle({ id: current.fileId, title: current.title }) : ""}
      </div>
    );
  },
}));

// 43 characters of the alphabet, ending in one of the sixteen a secret ends in.
const SECRET = `${"a".repeat(42)}A`;
const link = { key: "k", linkId: "l", identity: {} };

const renderAt = (address: string) =>
  render(
    <MemoryRouter initialEntries={[address]}>
      <PrivateLinkPage />
    </MemoryRouter>,
  );

const status = (over: object = {}) => ({
  status: ValidationStatus.Password,
  id: null,
  type: null,
  isPrivate: true,
  passwordRequired: false,
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  validatePublicRoomKey.mockResolvedValue(status());
  visitor.openVisitorLink.mockResolvedValue({
    state: "open",
    link,
    status: status({ status: ValidationStatus.Ok, id: "21", type: 2 }),
  });
  visitor.readVisitorFileName.mockResolvedValue("Report.docx");
  getFileInfo.mockResolvedValue({ id: 21, title: "stored", viewUrl: "/v" });
});

describe("A visitor opens an external link without an account", () => {
  it("Address without the secret", async () => {
    renderAt("/share/encrypted?key=k");

    expect(
      await screen.findByText("Common:PrivateLinkIncompleteHeader"),
    ).toBeInTheDocument();
    expect(validatePublicRoomKey).not.toHaveBeenCalled();
  });

  it("Secret cut short", async () => {
    renderAt(`/share/encrypted?key=k#${SECRET.slice(0, 30)}`);

    expect(
      await screen.findByText("Common:PrivateLinkIncompleteHeader"),
    ).toBeInTheDocument();
    expect(visitor.openVisitorLink).not.toHaveBeenCalled();
  });

  it("Link to a file", async () => {
    visitor.decryptVisitorFile.mockResolvedValue({
      success: true,
      file: new File(["x"], "Report.docx"),
    });
    renderAt(`/share/encrypted?key=k#${SECRET}`);

    expect(await screen.findByText("Report.docx")).toBeInTheDocument();
    expect(visitor.openVisitorLink).toHaveBeenCalledWith("k", SECRET, undefined);
    // The request for the status carries the key, never the secret.
    expect(validatePublicRoomKey).toHaveBeenCalledWith("k");

    await userEvent.click(screen.getByTestId("private_link_download_21"));

    await waitFor(() => expect(triggerFileDownload).toHaveBeenCalled());
  });

  it("Document opened through a link", async () => {
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    renderAt(`/share/encrypted?key=k#${SECRET}`);

    await userEvent.click(await screen.findByText("Report.docx"));

    // The editor gets the key of the link in its address; the secret stays
    // after #, as on this page (the test router keeps no real location).
    expect(open.mock.calls[0][0]).toContain(
      "/doceditor?fileid=21&share=k&action=view",
    );
    open.mockRestore();
  });

  it("Portal in another time zone", async () => {
    const updated = "2026-12-01T23:30:00.0000000Z";
    const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const portalZone =
      browserZone === "Pacific/Kiritimati" ? "UTC" : "Pacific/Kiritimati";
    const w = window as unknown as { timezone?: string };
    const before = w.timezone;
    w.timezone = portalZone;
    getFileInfo.mockResolvedValue({ id: 21, title: "stored", viewUrl: "/v", updated });
    renderAt(`/share/encrypted?key=k#${SECRET}`);

    await screen.findByText("Report.docx");
    // The page formats in the language of the test's i18n, which is not set.
    const language = undefined as unknown as string;
    const inBrowserZone = getCorrectDate(language, updated, "L", "LT", browserZone);
    expect(getCorrectDate(language, updated)).not.toBe(inBrowserZone);
    expect(document.body.textContent).toContain(inBrowserZone);
    w.timezone = before;
  });

  it("Supported document", async () => {
    renderAt(`/share/encrypted?key=k#${SECRET}`);

    await userEvent.click(await screen.findByText("Report.docx"));

    expect(triggerFileDownload).not.toHaveBeenCalled();
  });

  it("Document of another format", async () => {
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    visitor.readVisitorFileName.mockResolvedValue("Report.odt");
    visitor.decryptVisitorFile.mockResolvedValue({
      success: true,
      file: new File(["x"], "Report.odt"),
    });
    renderAt(`/share/encrypted?key=k#${SECRET}`);

    await userEvent.click(await screen.findByText("Report.odt"));

    await waitFor(() => expect(triggerFileDownload).toHaveBeenCalled());
    expect(open).not.toHaveBeenCalled();
    open.mockRestore();
  });

  it("Settings not read", async () => {
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    const list = store.extsWebEncrypt;
    store.extsWebEncrypt = [];
    visitor.decryptVisitorFile.mockResolvedValue({
      success: true,
      file: new File(["x"], "Report.docx"),
    });
    renderAt(`/share/encrypted?key=k#${SECRET}`);

    await userEvent.click(await screen.findByText("Report.docx"));

    await waitFor(() => expect(triggerFileDownload).toHaveBeenCalled());
    expect(open).not.toHaveBeenCalled();
    store.extsWebEncrypt = list;
    open.mockRestore();
  });

  it("Wrong password", async () => {
    validatePublicRoomKey.mockResolvedValue(status({ passwordRequired: true }));
    visitor.openVisitorLink.mockResolvedValue({ state: "wrong-proof" });
    renderAt(`/share/encrypted?key=k#${SECRET}`);

    await userEvent.type(
      await screen.findByPlaceholderText("Common:Password"),
      "guess",
    );
    await userEvent.click(screen.getByTestId("private_link_open"));

    expect(
      await screen.findByText("Common:PrivateLinkWrongPasswordOrAddress"),
    ).toBeInTheDocument();
    // Address with a changed part after the hash sign: the page cannot tell
    // it from a wrong password, so it does not blame the password alone.
    expect(screen.queryByText("Common:IncorrectPassword")).toBeNull();
    expect(visitor.openVisitorLink).toHaveBeenCalledWith("k", SECRET, "guess");
    expect(getFileInfo).not.toHaveBeenCalled();
  });

  it("Revoked or expired link", async () => {
    validatePublicRoomKey.mockResolvedValue(
      status({ status: ValidationStatus.Invalid }),
    );
    renderAt(`/share/encrypted?key=k#${SECRET}`);

    expect(
      await screen.findByText("Common:LinkNoLongerAvailable"),
    ).toBeInTheDocument();
    expect(visitor.openVisitorLink).not.toHaveBeenCalled();
  });

  it("File the link has no key for", async () => {
    visitor.readVisitorFileName.mockResolvedValue("not-ready");
    renderAt(`/share/encrypted?key=k#${SECRET}`);

    expect(
      (await screen.findAllByText("Common:PrivateLinkFileNotReady")).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByTestId("private_link_download_21")).toBeNull();
  });

  it("Link to a folder or a room", async () => {
    visitor.openVisitorLink.mockResolvedValue({
      state: "open",
      link,
      status: status({ status: ValidationStatus.Ok, type: 1, id: "5" }),
    });
    getFolder.mockResolvedValue({
      folders: [{ id: 8, title: "Drafts" }],
      files: [{ id: 21, title: "stored", viewUrl: "/v" }],
    });
    renderAt(`/share/encrypted?key=k&folder=7#${SECRET}`);

    expect(await screen.findByText("Drafts")).toBeInTheDocument();
    expect(await screen.findByText("Report.docx")).toBeInTheDocument();
    expect(getFolder.mock.calls[0][0]).toBe(7);
  });

  it("Image opened through a link", async () => {
    visitor.openVisitorLink.mockResolvedValue({
      state: "open",
      link,
      status: status({ status: ValidationStatus.Ok, type: 1, id: "5" }),
    });
    const image = {
      id: 31,
      title: "stored-image",
      fileExst: ".png",
      viewUrl: "/img",
      viewAccessibility: { ImageView: true },
    };
    getFolder.mockResolvedValue({
      folders: [],
      files: [image, { id: 21, title: "stored", viewUrl: "/v" }],
    });
    visitor.readVisitorFileName.mockImplementation(async (_l, file) =>
      file.id === 31 ? "Photo.png" : "Report.docx",
    );
    visitor.decryptVisitorFile.mockResolvedValue({
      success: true,
      file: new File(["x"], "Photo.png"),
    });
    renderAt(`/share/encrypted?key=k&folder=7#${SECRET}`);

    await userEvent.click(await screen.findByText("Photo.png"));

    expect(await screen.findByTestId("media_viewer")).toHaveTextContent(
      "Photo.png",
    );
    // Only the image goes to the viewer; the document opens in the editor.
    expect(viewer.props?.playlist.map((item) => item.fileId)).toEqual([31]);
    expect(document.querySelector("img[src^='blob:']")).toBeNull();

    const decrypted = await viewer.props?.decryptFile({
      fileId: 31,
      title: "stored-image",
      src: "/img",
      signal: new AbortController().signal,
    });
    expect(visitor.decryptVisitorFile).toHaveBeenCalledWith(link, {
      id: 31,
      title: "stored-image",
      viewUrl: "/img",
    });
    expect(decrypted?.fileName).toBe("Photo.png");
  });

  it("Decryption fails", async () => {
    visitor.decryptVisitorFile.mockRejectedValue(new Error("Network Error"));
    renderAt(`/share/encrypted?key=k#${SECRET}`);

    await userEvent.click(
      await screen.findByTestId("private_link_download_21"),
    );

    await waitFor(() =>
      expect(toastr.error).toHaveBeenCalledWith(
        "Common:PrivateLinkDecryptFailed",
      ),
    );
    expect(triggerFileDownload).not.toHaveBeenCalled();
  });

  it("Download from the viewer cannot be decrypted", async () => {
    visitor.openVisitorLink.mockResolvedValue({
      state: "open",
      link,
      status: status({ status: ValidationStatus.Ok, type: 1, id: "5" }),
    });
    const image = {
      id: 31,
      title: "stored-image",
      fileExst: ".png",
      viewUrl: "/img",
      viewAccessibility: { ImageView: true },
    };
    getFolder.mockResolvedValue({ folders: [], files: [image] });
    visitor.readVisitorFileName.mockResolvedValue("Photo.png");
    visitor.decryptVisitorFile.mockRejectedValue(new Error("Network Error"));
    renderAt(`/share/encrypted?key=k&folder=7#${SECRET}`);
    await userEvent.click(await screen.findByText("Photo.png"));
    await screen.findByTestId("media_viewer");

    viewer.props?.onClickDownload(image);

    await waitFor(() =>
      expect(toastr.error).toHaveBeenCalledWith(
        "Common:PrivateLinkDecryptFailed",
      ),
    );
    expect(triggerFileDownload).not.toHaveBeenCalled();
    expect(screen.getByTestId("media_viewer")).toBeInTheDocument();
  });

  it("Subfolder cannot be read", async () => {
    visitor.openVisitorLink.mockResolvedValue({
      state: "open",
      link,
      status: status({ status: ValidationStatus.Ok, type: 1, id: "5" }),
    });
    const root = { current: { title: "Root" }, folders: [{ id: 8, title: "Drafts" }], files: [] };
    getFolder.mockImplementation((id: number) =>
      id === 8 ? Promise.reject(new Error("Network Error")) : Promise.resolve(root),
    );
    renderAt(`/share/encrypted?key=k&folder=7#${SECRET}`);

    await userEvent.click(await screen.findByText("Drafts"));

    expect(
      await screen.findByText("Common:LinkNoLongerAvailable"),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByTestId("private_link_back"));

    expect(await screen.findByText("Drafts")).toBeInTheDocument();
    expect(screen.queryByText("Common:LinkNoLongerAvailable")).toBeNull();
  });

  it("Item of the link cannot be read", async () => {
    visitor.openVisitorLink.mockResolvedValue({
      state: "open",
      link,
      status: status({ status: ValidationStatus.Ok, type: 1, id: "5" }),
    });
    getFolder.mockRejectedValue(new Error("Network Error"));
    renderAt(`/share/encrypted?key=k&folder=7#${SECRET}`);

    expect(
      await screen.findByText("Common:LinkNoLongerAvailable"),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("private_link_back")).toBeNull();
  });

  it("Folder left while it loads", async () => {
    visitor.openVisitorLink.mockResolvedValue({
      state: "open",
      link,
      status: status({ status: ValidationStatus.Ok, type: 1, id: "5" }),
    });
    const root = { current: { title: "Root" }, folders: [{ id: 8, title: "Drafts" }], files: [] };
    let openInner!: (value: unknown) => void;
    getFolder.mockImplementation((id: number) =>
      id === 8
        ? new Promise((resolve) => {
            openInner = resolve;
          })
        : Promise.resolve(root),
    );
    renderAt(`/share/encrypted?key=k&folder=7#${SECRET}`);

    await userEvent.click(await screen.findByText("Drafts"));
    await userEvent.click(await screen.findByTestId("private_link_back"));
    expect(await screen.findByText("Drafts")).toBeInTheDocument();

    openInner({ current: { title: "Inner" }, folders: [{ id: 9, title: "Old" }], files: [] });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(screen.queryByText("Old")).toBeNull();
    expect(screen.getByText("Drafts")).toBeInTheDocument();
  });

  it("Link for DocSpace users only opened without signing in", async () => {
    validatePublicRoomKey.mockResolvedValue(
      status({ status: ValidationStatus.ExternalAccessDenied }),
    );
    renderAt(`/share/encrypted?key=k#${SECRET}`);

    expect(
      await screen.findByRole("button", { name: "Common:LoginButton" }),
    ).toBeInTheDocument();
    expect(visitor.openVisitorLink).not.toHaveBeenCalled();
  });

  describe("Member of the room opens a link", () => {
    const replace = vi.fn();
    beforeEach(() => {
      vi.stubGlobal("location", { ...window.location, replace });
    });
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it.each([
      ["of the room", { type: 1, id: "18" }, "", "/encrypted-rooms/18/filter?folder=18"],
      ["of a folder opened at a subfolder", { type: 1, id: "18" }, "&folder=7", "/encrypted-rooms/7/filter?folder=7"],
      ["of a file", { type: 2, id: "21" }, "", "/encrypted-rooms/9/filter?folder=9"],
    ])("Link %s", async (_name, over, query, target) => {
      validatePublicRoomKey.mockResolvedValue(
        status({ ...over, isRoomMember: true, passwordRequired: true }),
      );
      getFileInfo.mockResolvedValue({ id: 21, folderId: 9 });
      renderAt(`/share/encrypted?key=k${query}#${SECRET}`);

      await waitFor(() => expect(replace).toHaveBeenCalledWith(target));
      expect(replace.mock.calls[0][0]).not.toContain(SECRET);
      expect(visitor.openVisitorLink).not.toHaveBeenCalled();
      expect(screen.queryByText("Common:Password")).toBeNull();
    });
  });
});
