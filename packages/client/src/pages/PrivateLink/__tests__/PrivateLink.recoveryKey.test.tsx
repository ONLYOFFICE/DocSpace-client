// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";

import { ValidationStatus } from "@docspace/shared/enums";

const pin = vi.hoisted(() => ({
  getRecoveryKeyPin: vi.fn(async () => ({})),
  setRecoveryKeyPin: vi.fn(async () => ({})),
}));
const validatePublicRoomKey = vi.hoisted(() => vi.fn());
const getFileInfo = vi.hoisted(() => vi.fn());
const visitor = vi.hoisted(() => ({
  openVisitorLink: vi.fn(),
  readVisitorFileName: vi.fn(),
  decryptVisitorFile: vi.fn(),
}));
const toast = vi.hoisted(() => ({
  info: vi.fn(),
  error: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
}));

vi.mock("@docspace/shared/api/privacy", () => pin);
vi.mock("@docspace/shared/api/rooms", () => ({ validatePublicRoomKey }));
vi.mock("@docspace/shared/api/files", () => ({
  getFileInfo,
  getFolder: vi.fn(),
  getSettingsFiles: async () => ({ extsImagePreviewed: [".png"] }),
}));
vi.mock("@docspace/shared/api/files/filter", () => ({
  default: { getDefault: () => ({}) },
}));
vi.mock(
  "@docspace/shared/services/private-room/private-link-visitor",
  async (io) => Object.assign({}, await io(), visitor),
);
vi.mock("@docspace/shared/services/private-room/encrypted-download", () => ({
  triggerFileDownload: vi.fn(),
}));
vi.mock("SRC_DIR/store/useStore", () => ({
  useStore: () => ({
    getIcon: () => "file.svg",
    getFolderIcon: () => "folder.svg",
    setFilesSettings: vi.fn(),
    extsWebEncrypt: [".docx"],
    extsMustConvert: [],
  }),
}));
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({ toastr: toast }));
// The page lies under the encryption provider of the client, unlocked here
// so that nothing but the visitor's state keeps the trust component quiet.
vi.mock("@docspace/shared/context/encryption", () => ({
  useEncryption: () => ({
    isUnlocked: true,
    isKeyChangePending: false,
    getIdentity: () => ({ publicKey: new Uint8Array(32) }),
  }),
}));

import { getTrustedRecoveryKey } from "@docspace/shared/services/encryption/recovery-key-trust";

import { RecoveryKeyTrust } from "SRC_DIR/components/RecoveryKeyTrust";
import { PrivateLinkPage } from "..";

const SECRET = `${"a".repeat(42)}A`;
const KEY = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  publicKey: "B".repeat(43) + "=",
  fingerprint: "0123456789abcdef".repeat(4),
};

describe("The editor and the link visitor page take no part in recovery-key trust", () => {
  it("Link visitor", async () => {
    const status = {
      status: ValidationStatus.Ok,
      id: "21",
      type: 2,
      isPrivate: true,
      passwordRequired: false,
    };
    validatePublicRoomKey.mockResolvedValue(status);
    visitor.openVisitorLink.mockResolvedValue({
      state: "open",
      link: { key: "k", linkId: "l", identity: {} },
      status,
    });
    visitor.readVisitorFileName.mockResolvedValue("Report.docx");
    getFileInfo.mockResolvedValue({ id: 21, title: "stored", viewUrl: "/v" });

    // As in the client: the trust component is mounted next to every page;
    // a visitor has no account, whatever the settings say about the key.
    const { container } = render(
      <MemoryRouter initialEntries={[`/share/encrypted?key=k#${SECRET}`]}>
        <RecoveryKeyTrust activeRecoveryKey={KEY} userId={undefined} />
        <PrivateLinkPage />
      </MemoryRouter>,
    );
    expect(await screen.findByText("Report.docx")).toBeInTheDocument();

    expect(pin.getRecoveryKeyPin).not.toHaveBeenCalled();
    expect(pin.setRecoveryKeyPin).not.toHaveBeenCalled();
    const requests = [validatePublicRoomKey, getFileInfo]
      .concat(Object.values(visitor))
      .flatMap((fn) => fn.mock.calls);
    expect(JSON.stringify(requests).toLowerCase()).not.toContain("recovery");
    expect(toast.info).not.toHaveBeenCalled();
    expect(container.textContent).not.toMatch(/RecoveryKey/);
    expect(getTrustedRecoveryKey()).toBeNull();
  });
});
