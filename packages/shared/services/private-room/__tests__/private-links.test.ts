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

import { FolderType, RoomsType, ShareAccessRights } from "../../../enums";
import type { TFile, TFileLink, TFolder } from "../../../api/files/types";
import type { TRoom } from "../../../api/rooms/types";
import {
  deriveLinkProof,
  isLinkSecret,
  openLinkKey,
} from "../../encryption/link-key";
import { generateIdentityKeyPair } from "../../encryption/identity";
import { wrapDekForRecoveryKey } from "../../encryption/hpke";
import { arrayBufferToBase64 } from "../../encryption/utils";
import {
  canManagePrivateLinks,
  canManagePrivateRoomLinks,
  canReadPrivateLinkAddress,
  createPrivateItemLink,
  getPrivateLinkAddress,
  readPrivateLinkAddress,
  shareLinkSecretsWithManagers,
  PrivateLinkAddressError,
  PrivateLinkNotSavedError,
  editPrivateItemLink,
  getPrivateLinkNeed,
  revokePrivateItemLink,
  isPrivateLinkReady,
  refreshPrivateLinksReadiness,
  showsArchivedPrivateRoomLinks,
} from "../private-links";

const setPrivateItemLink = vi.hoisted(() => vi.fn());
const getPrivateItemLinks = vi.hoisted(() => vi.fn());
const getEncryptionKeys = vi.hoisted(() => vi.fn());
const getRoomEncryptionKeys = vi.hoisted(() => vi.fn());
const getRoomMissingFileKeys = vi.hoisted(() => vi.fn());
const getFolderPath = vi.hoisted(() => vi.fn());
const hasUnlocked = vi.hoisted(() => vi.fn());
const getCached = vi.hoisted(() => vi.fn());
const verifyMemberKey = vi.hoisted(() => vi.fn());
const requireUnlock = vi.hoisted(() => vi.fn());
const wrapFilesForLink = vi.hoisted(() => vi.fn());

vi.mock("../../../api/privacy", () => ({
  setPrivateItemLink,
  getPrivateItemLinks,
  getEncryptionKeys,
  getRoomEncryptionKeys,
  getRoomMissingFileKeys,
}));
vi.mock("../../../api/files", () => ({ getFolderPath }));
vi.mock("../../encryption/secret-storage", () => ({
  requireUnlock,
  SecretStorage: { hasUnlocked, getCached },
}));
vi.mock("../member-key-verification", () => ({ verifyMemberKey }));
vi.mock("../room-encryption", () => ({ wrapFilesForLink }));

const file = { id: 9, fileExst: ".docx", folderId: 14 } as unknown as TFile;
const folder = { id: 18, isFolder: true, parentId: 14 } as unknown as TFolder;
const SHORT = "https://portal.example/s/abc";

// A creation with a password stretches it with argon2id over 64 MiB before
// its first request: far over the second vi.waitFor gives while the gate
// runs three suites at once.
const STRETCH = { timeout: 30000 };

const stored = (id = "aaaaaaaa-0000-4000-8000-000000000001") =>
  ({
    access: ShareAccessRights.ReadOnly,
    sharedTo: {
      id,
      shareLink: SHORT,
      title: "Shared link",
      primary: true,
      internal: false,
      expirationDate: "2030-01-01T00:00:00.000Z",
    },
  }) as unknown as TFileLink;

/** The server's answer to a request of a link: the wrap made for the caller comes back with it. */
const answerOf =
  (id = "aaaaaaaa-0000-4000-8000-000000000001") =>
  async (_target: unknown, request: { linkSecretWraps?: unknown[] }) =>
    ({
      ...stored(id),
      sharedTo: {
        ...stored(id).sharedTo,
        linkSecretWrap: request.linkSecretWraps?.[0] ?? null,
      },
    }) as unknown as TFileLink;

beforeEach(async () => {
  const identity = await generateIdentityKeyPair();
  setPrivateItemLink.mockReset().mockImplementation(answerOf());
  getPrivateItemLinks.mockReset().mockResolvedValue([]);
  getEncryptionKeys.mockReset().mockResolvedValue([
    {
      id: "key-0",
      userId: "44444444-4444-4444-8444-444444444444",
      publicKey: arrayBufferToBase64(identity.publicKey),
    },
  ]);
  getRoomEncryptionKeys.mockReset().mockResolvedValue([]);
  getRoomMissingFileKeys.mockReset().mockResolvedValue([]);
  getFolderPath.mockReset().mockResolvedValue([{ id: 1 }, { id: 14, roomType: 5 }]);
  hasUnlocked.mockReset().mockReturnValue(true);
  getCached.mockReset().mockReturnValue(null);
  verifyMemberKey
    .mockReset()
    .mockImplementation(async ({ publicKey }) => ({ kind: "ok", publicKey }));
  requireUnlock.mockReset().mockResolvedValue(identity);
  wrapFilesForLink.mockReset().mockResolvedValue({ missingFileIds: [] });
});

describe("canManagePrivateLinks", () => {
  const room = (over: object) =>
    ({
      private: true,
      security: { EditAccess: true },
      rootFolderType: FolderType.Rooms,
      ...over,
    }) as unknown as TRoom;

  it("Member who manages links", () => {
    expect(canManagePrivateLinks(room({}))).toBe(true);
  });

  it("Member who may not change the access", () => {
    expect(
      canManagePrivateLinks(room({ security: { EditAccess: false } })),
    ).toBe(false);
  });

  it("Portal forbids external links of private rooms", () => {
    expect(canManagePrivateLinks(room({}), false)).toBe(false);
    expect(
      canManagePrivateRoomLinks(
        room({ roomType: RoomsType.CustomRoom }),
        false,
      ),
    ).toBe(false);
  });

  it("Room archived", () => {
    expect(
      canManagePrivateLinks(room({ rootFolderType: FolderType.Archive })),
    ).toBe(false);
  });

  it("is false for a room that is not private and for no room", () => {
    expect(canManagePrivateLinks(room({ private: false }))).toBe(false);
    expect(canManagePrivateLinks(null)).toBe(false);
  });
});

describe("canManagePrivateRoomLinks", () => {
  const room = (roomType: RoomsType) =>
    ({
      private: true,
      security: { EditAccess: true },
      rootFolderType: FolderType.Rooms,
      roomType,
    }) as unknown as TRoom;

  it("Members view", () => {
    expect(canManagePrivateRoomLinks(room(RoomsType.CustomRoom))).toBe(true);
  });

  it("Other room type", () => {
    expect(canManagePrivateRoomLinks(room(RoomsType.EditingRoom))).toBe(false);
    expect(canManagePrivateRoomLinks(room(RoomsType.VirtualDataRoom))).toBe(
      false,
    );
  });
});

describe("getPrivateLinkNeed", () => {
  it("Link to a folder or a room without a password", () => {
    expect(getPrivateLinkNeed(folder, { expirationDate: "2030-01-01" })).toBe(
      "password",
    );
  });

  it("End date cleared", () => {
    expect(getPrivateLinkNeed(file, { expirationDate: null })).toBe("end-date");
  });

  it("needs nothing with a password, or for one file with an end date", () => {
    expect(getPrivateLinkNeed(folder, { password: "p" })).toBeNull();
    expect(getPrivateLinkNeed(file, { expirationDate: "2030-01-01" })).toBe(
      null,
    );
  });
});

describe("createPrivateItemLink", () => {
  it("Link to a file to view without a password", async () => {
    const before = Date.now();
    const made = await createPrivateItemLink(file, "44444444-4444-4444-8444-444444444444", { primary: true });

    const [target, request] = setPrivateItemLink.mock.calls[0];
    expect(target).toEqual({ fileId: 9 });
    expect(request).toMatchObject({
      access: ShareAccessRights.ReadOnly,
      passwordRequired: false,
      primary: true,
    });
    expect(request).not.toHaveProperty("password");

    const days =
      (new Date(request.expirationDate).getTime() - before) / 86400000;
    expect(days).toBeGreaterThanOrEqual(7);
    expect(days).toBeLessThan(7.01);

    // The address carries the secret after `#`, and the secret opens what
    // the server was sent.
    // The address is kept for the page, and dropped with the link.
    expect(getPrivateLinkAddress("aaaaaaaa-0000-4000-8000-000000000001")).toBe(made!.address);
    const [address, secret] = made!.address.split("#");
    expect(address).toBe(SHORT);
    expect(isLinkSecret(secret)).toBe(true);
    await expect(openLinkKey(request, secret)).resolves.toBeDefined();
    const proof = Uint8Array.from(atob(await deriveLinkProof(secret)), (c) =>
      c.charCodeAt(0),
    );
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", proof));
    expect(request.linkProofHash).toBe(btoa(String.fromCharCode(...hash)));
  });

  it("Link to a file created: its key is wrapped for the link", async () => {
    wrapFilesForLink.mockResolvedValue({ missingFileIds: [9] });

    const made = await createPrivateItemLink(file, "44444444-4444-4444-8444-444444444444");

    const request = setPrivateItemLink.mock.calls[0][1];
    expect(wrapFilesForLink).toHaveBeenCalledWith(
      { id: 9, isFile: true },
      { id: "aaaaaaaa-0000-4000-8000-000000000001", publicKey: request.linkPublicKey },
      { currentUserId: "44444444-4444-4444-8444-444444444444", identity: expect.anything() },
    );
    expect(made!.missingFileIds).toEqual([9]);
  });

  it("Link to a folder created: the files under it are wrapped for the link", async () => {
    await createPrivateItemLink(folder, "44444444-4444-4444-8444-444444444444", { password: "p" });

    expect(wrapFilesForLink.mock.calls[0][0]).toEqual({
      id: 18,
      isFile: false,
    });
  });

  it("Link to a folder or a room without a password", async () => {
    await expect(createPrivateItemLink(folder, "44444444-4444-4444-8444-444444444444")).rejects.toThrow(
      "password",
    );
    expect(setPrivateItemLink).not.toHaveBeenCalled();
  });

  it("End date cleared", async () => {
    await expect(
      createPrivateItemLink(file, "44444444-4444-4444-8444-444444444444", { expirationDate: null }),
    ).rejects.toThrow("end-date");
    expect(setPrivateItemLink).not.toHaveBeenCalled();
  });

  it("sends a folder link with a password as one that asks for it, and never the password", async () => {
    await createPrivateItemLink(folder, "44444444-4444-4444-8444-444444444444", { password: "Secret-pass" });

    const [target, request] = setPrivateItemLink.mock.calls[0];
    expect(target).toEqual({ folderId: 18 });
    expect(request.passwordRequired).toBe(true);
    expect(JSON.stringify(request)).not.toContain("Secret-pass");
  });

  it("Creator's key locked", async () => {
    requireUnlock.mockResolvedValue(null);

    await expect(createPrivateItemLink(file, "44444444-4444-4444-8444-444444444444")).resolves.toBeNull();
    expect(requireUnlock).toHaveBeenCalledWith("44444444-4444-4444-8444-444444444444");
    expect(setPrivateItemLink).not.toHaveBeenCalled();
  });
});

describe("links that exist", () => {
  it("changes the title, the end date and the audience without key material", async () => {
    await editPrivateItemLink(file, stored());

    expect(setPrivateItemLink).toHaveBeenCalledWith(
      { fileId: 9 },
      {
        linkId: "aaaaaaaa-0000-4000-8000-000000000001",
        access: ShareAccessRights.ReadOnly,
        title: "Shared link",
        expirationDate: "2030-01-01T00:00:00.000Z",
        internal: false,
        primary: true,
      },
    );
  });

  it("Link revoked", async () => {
    await createPrivateItemLink(file, "44444444-4444-4444-8444-444444444444");
    setPrivateItemLink.mockClear();
    expect(getPrivateLinkAddress("aaaaaaaa-0000-4000-8000-000000000001")).toBeDefined();
    await revokePrivateItemLink(file, stored("aaaaaaaa-0000-4000-8000-000000000001"));
    expect(getPrivateLinkAddress("aaaaaaaa-0000-4000-8000-000000000001")).toBeUndefined();

    await revokePrivateItemLink(folder, stored("aaaaaaaa-0000-4000-8000-000000000002"));

    expect(setPrivateItemLink).toHaveBeenLastCalledWith(
      { folderId: 18 },
      { linkId: "aaaaaaaa-0000-4000-8000-000000000002", access: ShareAccessRights.None },
    );
  });
});

describe("The secret of a link is wrapped for those who manage links", () => {
  const USER_ID = "11111111-1111-4111-8111-111111111111";
  const LINK_ID = "33333333-3333-4333-8333-333333333333";

  // Nothing of the link is remembered from the test before.
  beforeEach(async () => {
    await revokePrivateItemLink(folder, stored(LINK_ID));
    setPrivateItemLink.mockClear();
  });

  /** Makes a link as its creator and answers what the server then holds. */
  const make = async () => {
    const identity = await generateIdentityKeyPair();
    const ownKey = {
      id: "key-1",
      userId: USER_ID,
      publicKey: arrayBufferToBase64(identity.publicKey),
    };
    requireUnlock.mockResolvedValue(identity);
    getEncryptionKeys.mockResolvedValue([ownKey]);
    setPrivateItemLink.mockImplementation(answerOf(LINK_ID));

    const made = await createPrivateItemLink(folder, USER_ID, {
      password: "p",
    });
    const [created, wrapped] = setPrivateItemLink.mock.calls.map(
      ([, request]) => request,
    );
    const link = {
      ...stored(LINK_ID),
      sharedTo: {
        ...stored(LINK_ID).sharedTo,
        linkPublicKey: created.linkPublicKey,
        linkSecretWrap: wrapped.linkSecretWraps[0],
      },
    } as TFileLink;
    return { identity, made: made!, created, wrapped, link };
  };

  it("stores a wrap for the creator, with the settings of the link sent again", async () => {
    const { wrapped } = await make();

    expect(wrapped).toMatchObject({
      linkId: LINK_ID,
      title: "Shared link",
      expirationDate: "2030-01-01T00:00:00.000Z",
      primary: true,
    });
    expect(wrapped.linkSecretWraps).toEqual([
      { userId: USER_ID, publicKeyId: "key-1", wrap: expect.any(String) },
    ]);
    expect(wrapped).not.toHaveProperty("linkPrivateKeyEnc");
  });

  it("Manager copies the address: the wrap gives the address the creator got", async () => {
    const { made, link } = await make();
    // Another page: nothing is remembered of the link.
    await revokePrivateItemLink(folder, link);
    expect(getPrivateLinkAddress(LINK_ID)).toBeUndefined();

    expect(canReadPrivateLinkAddress(link)).toBe(true);
    expect(await readPrivateLinkAddress(folder, link, USER_ID)).toBe(
      made.address,
    );
  });

  it("Key locked", async () => {
    const { link } = await make();
    await revokePrivateItemLink(folder, link);
    requireUnlock.mockResolvedValue(null);

    expect(await readPrivateLinkAddress(folder, link, USER_ID)).toBeNull();
  });

  it("Key locked, the address already read on the page", async () => {
    const { made, link } = await make();
    requireUnlock.mockClear();

    expect(await readPrivateLinkAddress(folder, link, USER_ID)).toBe(
      made.address,
    );
    expect(requireUnlock).toHaveBeenCalledWith(USER_ID);
  });

  it("Unlock dismissed, the address already read on the page", async () => {
    const { link } = await make();
    requireUnlock.mockResolvedValue(null);

    expect(await readPrivateLinkAddress(folder, link, USER_ID)).toBeNull();
  });

  it("Member who does not manage links", async () => {
    const bare = stored(LINK_ID);

    expect(canReadPrivateLinkAddress(bare)).toBe(false);
    expect(await readPrivateLinkAddress(folder, bare, USER_ID)).toBeNull();
    expect(requireUnlock).not.toHaveBeenCalled();
  });

  it("gives no address for a wrap made for a key the user replaced", async () => {
    const { link } = await make();
    await revokePrivateItemLink(folder, link);
    getEncryptionKeys.mockResolvedValue([]);

    await expect(
      readPrivateLinkAddress(folder, link, USER_ID),
    ).rejects.toBeInstanceOf(PrivateLinkAddressError);
  });

  it("Version 3 blob offered as the secret of a link: UnsupportedVersionError before any key lookup", async () => {
    const { identity, link } = await make();
    await revokePrivateItemLink(folder, link);
    const version3 = await wrapDekForRecoveryKey({
      dek: new Uint8Array(32).fill(7),
      makerUserId: "22222222-2222-4222-8222-222222222222",
      recoveryPublicKey: identity.publicKey,
      recoveryKeyId: USER_ID,
      fileId: 1,
    });
    const offered = {
      ...link,
      sharedTo: {
        ...link.sharedTo,
        linkSecretWrap: { ...link.sharedTo.linkSecretWrap!, wrap: version3 },
      },
    } as TFileLink;
    getRoomEncryptionKeys.mockClear();
    verifyMemberKey.mockClear();

    await expect(
      readPrivateLinkAddress(folder, offered, USER_ID),
    ).rejects.toBeInstanceOf(PrivateLinkAddressError);
    expect(getRoomEncryptionKeys).not.toHaveBeenCalled();
    expect(verifyMemberKey).not.toHaveBeenCalled();
  });

  describe("with another manager in the room", () => {
    const MANAGER_ID = "22222222-2222-4222-8222-222222222222";

    /** The creator makes a link in a room with a second manager. */
    const makeWithManager = async (lacking: string[]) => {
      const creator = await generateIdentityKeyPair();
      const manager = await generateIdentityKeyPair();
      const keyOf = (id: string, userId: string, pair: typeof creator) => ({
        id,
        userId,
        publicKey: arrayBufferToBase64(pair.publicKey),
      });
      const creatorKey = keyOf("key-1", USER_ID, creator);
      const managerKey = keyOf("key-2", MANAGER_ID, manager);
      requireUnlock.mockResolvedValue(creator);
      getEncryptionKeys.mockResolvedValue([creatorKey]);
      getRoomEncryptionKeys.mockResolvedValue([creatorKey, managerKey]);
      setPrivateItemLink.mockImplementation(async (target, request) => {
        const answer = await answerOf(LINK_ID)(target, request);
        return {
          ...answer,
          sharedTo: { ...answer.sharedTo, managersWithoutLinkSecretWrap: lacking },
        };
      });

      const made = await createPrivateItemLink(folder, USER_ID, {
        password: "p",
      });
      const wraps = setPrivateItemLink.mock.calls[1]?.[1].linkSecretWraps as
        | Array<{ userId: string; publicKeyId: string; wrap: string }>
        | undefined;
      return { creator, manager, creatorKey, managerKey, made: made!, wraps };
    };

    it("wraps the secret for the creator and for the other manager, read from the room of the folder", async () => {
      const { wraps } = await makeWithManager([USER_ID, MANAGER_ID]);

      expect(getFolderPath).toHaveBeenCalledWith(18);
      expect(getRoomEncryptionKeys).toHaveBeenCalledWith(14);
      expect(wraps!.map((w) => [w.userId, w.publicKeyId])).toEqual([
        [USER_ID, "key-1"],
        [MANAGER_ID, "key-2"],
      ]);
    });

    it("Address copied by another manager", async () => {
      const { manager, managerKey, made, wraps } = await makeWithManager([
        USER_ID,
        MANAGER_ID,
      ]);
      const forManager = wraps!.find((w) => w.userId === MANAGER_ID)!;
      const link = {
        ...stored(LINK_ID),
        sharedTo: { ...stored(LINK_ID).sharedTo, linkSecretWrap: forManager },
      } as TFileLink;
      // The other manager, on a page of their own.
      await revokePrivateItemLink(folder, link);
      requireUnlock.mockResolvedValue(manager);
      getEncryptionKeys.mockResolvedValue([managerKey]);

      expect(await readPrivateLinkAddress(folder, link, MANAGER_ID)).toBe(
        made.address,
      );
    });

    it("leaves out a manager whose key does not pass the check", async () => {
      verifyMemberKey.mockResolvedValue({ kind: "key-mismatch-refused" });

      const { wraps } = await makeWithManager([USER_ID, MANAGER_ID]);

      expect(wraps!.map((w) => w.userId)).toEqual([USER_ID]);
    });

    it("Manager named later", async () => {
      const { creatorKey, wraps } = await makeWithManager([USER_ID]);
      const link = {
        ...stored(LINK_ID),
        sharedTo: {
          ...stored(LINK_ID).sharedTo,
          linkSecretWrap: wraps![0],
          managersWithoutLinkSecretWrap: [MANAGER_ID],
        },
      } as TFileLink;
      await revokePrivateItemLink(folder, link);
      getEncryptionKeys.mockResolvedValue([creatorKey]);
      getPrivateItemLinks.mockResolvedValue([link]);
      setPrivateItemLink.mockClear();

      await shareLinkSecretsWithManagers(folder, [link], USER_ID);

      await vi.waitFor(() => expect(setPrivateItemLink).toHaveBeenCalled());
      expect(getPrivateItemLinks).toHaveBeenCalledWith({ folderId: 18 });
      const request = setPrivateItemLink.mock.calls[0][1];
      expect(request.linkSecretWraps.map((w: { userId: string }) => w.userId)).toEqual([
        MANAGER_ID,
      ]);
      expect(request).toMatchObject({ linkId: LINK_ID, title: "Shared link" });
    });

    /** A link the creator made, listed later with a manager who has no wrap. */
    const listedLater = async () => {
      const { creatorKey, wraps } = await makeWithManager([USER_ID]);
      const link = {
        ...stored(LINK_ID),
        sharedTo: {
          ...stored(LINK_ID).sharedTo,
          linkSecretWrap: wraps![0],
          managersWithoutLinkSecretWrap: [MANAGER_ID],
        },
      } as TFileLink;
      await revokePrivateItemLink(folder, link);
      getEncryptionKeys.mockResolvedValue([creatorKey]);
      setPrivateItemLink.mockClear();
      return link;
    };

    it("Manager named later, the address already read on the page", async () => {
      const link = await listedLater();
      const address = await readPrivateLinkAddress(
        folder,
        { ...link, sharedTo: { ...link.sharedTo, managersWithoutLinkSecretWrap: [] } },
        USER_ID,
      );
      getCached.mockReturnValue(await requireUnlock());
      getPrivateItemLinks.mockResolvedValue([link]);
      requireUnlock.mockClear();

      expect(await readPrivateLinkAddress(folder, link, USER_ID)).toBe(address);
      await vi.waitFor(() => expect(setPrivateItemLink).toHaveBeenCalled());
      expect(
        setPrivateItemLink.mock.calls[0][1].linkSecretWraps.map(
          (w: { userId: string }) => w.userId,
        ),
      ).toEqual([MANAGER_ID]);
      expect(requireUnlock).not.toHaveBeenCalled();

      await shareLinkSecretsWithManagers(folder, [link], USER_ID);
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(setPrivateItemLink).toHaveBeenCalledTimes(1);
    });

    it("Manager named later: a failed passing is tried again at the next listing", async () => {
      const link = await listedLater();
      getPrivateItemLinks
        .mockRejectedValueOnce(new Error("Network Error"))
        .mockResolvedValue([link]);

      await shareLinkSecretsWithManagers(folder, [link], USER_ID);
      await vi.waitFor(() => expect(getPrivateItemLinks).toHaveBeenCalledTimes(1));
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(setPrivateItemLink).not.toHaveBeenCalled();

      getCached.mockReturnValue(await requireUnlock());
      await shareLinkSecretsWithManagers(folder, [link], USER_ID);
      await vi.waitFor(() => expect(setPrivateItemLink).toHaveBeenCalledTimes(1));
    });

    it("Settings changed by another manager", async () => {
      const link = await listedLater();
      getPrivateItemLinks.mockResolvedValue([
        {
          ...link,
          sharedTo: { ...link.sharedTo, expirationDate: "2031-06-01T00:00:00.000Z" },
        },
      ]);

      await shareLinkSecretsWithManagers(folder, [link], USER_ID);

      await vi.waitFor(() => expect(setPrivateItemLink).toHaveBeenCalled());
      expect(setPrivateItemLink.mock.calls[0][1]).toMatchObject({
        linkId: LINK_ID,
        expirationDate: "2031-06-01T00:00:00.000Z",
      });
    });

    it("Link revoked meanwhile", async () => {
      const link = await listedLater();
      getPrivateItemLinks.mockResolvedValue([]);

      await shareLinkSecretsWithManagers(folder, [link], USER_ID);

      await vi.waitFor(() => expect(getPrivateItemLinks).toHaveBeenCalled());
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(setPrivateItemLink).not.toHaveBeenCalled();
    });

    it("asks for no unlock when links are listed", async () => {
      hasUnlocked.mockReturnValue(false);
      requireUnlock.mockClear();

      await shareLinkSecretsWithManagers(
        folder,
        [
          {
            ...stored(LINK_ID),
            sharedTo: {
              ...stored(LINK_ID).sharedTo,
              linkSecretWrap: { publicKeyId: "key-1", wrap: "w" },
              managersWithoutLinkSecretWrap: [MANAGER_ID],
            },
          } as TFileLink,
        ],
        USER_ID,
      );

      expect(requireUnlock).not.toHaveBeenCalled();
    });
  });
});

describe("A new link without the creator's wrap is revoked", () => {
  const ID = "cccccccc-0000-4000-8000-000000000001";
  const revoked = () =>
    setPrivateItemLink.mock.calls.filter(
      ([, request]) => request.access === ShareAccessRights.None,
    );

  it("Wrap of the creator not stored: the request fails", async () => {
    setPrivateItemLink
      .mockImplementationOnce(answerOf(ID))
      .mockRejectedValueOnce(new Error("500"));

    await expect(
      createPrivateItemLink(folder, "44444444-4444-4444-8444-444444444444", {
        password: "p",
      }),
    ).rejects.toBeInstanceOf(PrivateLinkNotSavedError);

    expect(revoked()).toHaveLength(1);
    expect(revoked()[0][1]).toMatchObject({ linkId: ID });
    expect(getPrivateLinkAddress(ID)).toBeUndefined();
    expect(wrapFilesForLink).not.toHaveBeenCalled();
  });

  it("Wrap of the creator not stored: the answer holds none", async () => {
    setPrivateItemLink.mockImplementation(async () => stored(ID));

    await expect(
      createPrivateItemLink(folder, "44444444-4444-4444-8444-444444444444", {
        password: "p",
      }),
    ).rejects.toBeInstanceOf(PrivateLinkNotSavedError);

    expect(revoked()).toHaveLength(1);
  });

  it("Revocation fails as well", async () => {
    setPrivateItemLink
      .mockImplementationOnce(answerOf(ID))
      .mockRejectedValue(new Error("Network Error"));

    await expect(
      createPrivateItemLink(folder, "44444444-4444-4444-8444-444444444444", {
        password: "p",
      }),
    ).rejects.toBeInstanceOf(PrivateLinkNotSavedError);

    expect(revoked()).toHaveLength(1);
    expect(getPrivateLinkAddress(ID)).toBeUndefined();
  });
});

describe("The page asks before a new link is left without its wrapped secret", () => {
  const leave = () => {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  };

  it("Page closed before the secret is wrapped", async () => {
    let created!: (link: TFileLink) => void;
    setPrivateItemLink.mockReturnValueOnce(
      new Promise((resolve) => {
        created = resolve;
      }),
    );
    let wrapped!: (value: { missingFileIds: number[] }) => void;
    wrapFilesForLink.mockReturnValue(
      new Promise((resolve) => {
        wrapped = resolve;
      }),
    );

    expect(leave()).toBe(false);
    const creating = createPrivateItemLink(folder, "44444444-4444-4444-8444-444444444444", { password: "p" });
    await vi.waitFor(() => expect(setPrivateItemLink).toHaveBeenCalled(), STRETCH);
    expect(leave()).toBe(true);

    created(stored("aaaaaaaa-0000-4000-8000-0000000000a1"));
    await vi.waitFor(() => expect(wrapFilesForLink).toHaveBeenCalled());
    expect(leave()).toBe(false);

    wrapped({ missingFileIds: [] });
    await creating;
    expect(leave()).toBe(false);
  });

  it("asks no more once the creation fails", async () => {
    setPrivateItemLink.mockRejectedValue(new Error("403"));

    await expect(
      createPrivateItemLink(folder, "44444444-4444-4444-8444-444444444444", { password: "p" }),
    ).rejects.toThrow("403");
    expect(leave()).toBe(false);
  });
});

describe("A link to a folder or a room is ready when every file has its key", () => {
  const made = async (id: string, missingFileIds: number[] | null) => {
    setPrivateItemLink.mockImplementation(answerOf(id));
    wrapFilesForLink.mockResolvedValue({ missingFileIds });
    return (await createPrivateItemLink(folder, "44444444-4444-4444-8444-444444444444", { password: "p" }))!;
  };

  it("Link created with every file wrapped", async () => {
    const { link } = await made("bbbbbbbb-0000-4000-8000-000000000001", []);

    expect(isPrivateLinkReady(link)).toBe(true);
    expect(canReadPrivateLinkAddress(link)).toBe(true);
  });

  it("Link created while files lack a key: the address is not given out", async () => {
    const { link } = await made("bbbbbbbb-0000-4000-8000-000000000002", [3]);

    expect(isPrivateLinkReady(link)).toBe(false);
    expect(canReadPrivateLinkAddress(link)).toBe(false);
  });

  it("takes a link whose files could not be counted as not ready", async () => {
    const { link } = await made("bbbbbbbb-0000-4000-8000-000000000003", null);

    expect(isPrivateLinkReady(link)).toBe(false);
  });

  it("reports the files wrapped so far to the caller", async () => {
    const onProgress = vi.fn();
    await createPrivateItemLink(folder, "44444444-4444-4444-8444-444444444444", { password: "p", onProgress });

    expect(wrapFilesForLink.mock.calls[0][2].onProgress).toBe(onProgress);
  });

  it("Missing keys wrapped later: the link becomes ready", async () => {
    const { link } = await made("bbbbbbbb-0000-4000-8000-000000000004", [3]);

    await refreshPrivateLinksReadiness(folder, [link]);

    expect(getRoomMissingFileKeys).toHaveBeenCalledWith(14, ["bbbbbbbb-0000-4000-8000-000000000004"]);
    expect(isPrivateLinkReady(link)).toBe(true);
  });

  it("File added after the link: the server names the link as lacking its key", async () => {
    const link = stored("bbbbbbbb-0000-4000-8000-000000000005");
    getRoomMissingFileKeys.mockResolvedValue([
      { userId: "BBBBBBBB-0000-4000-8000-000000000005", fileIds: [7] },
    ]);

    await refreshPrivateLinksReadiness(folder, [link]);

    expect(isPrivateLinkReady(link)).toBe(false);
  });

  it("keeps what is known when the server cannot be asked, and asks nothing for a file or in the archive", async () => {
    const { link } = await made("bbbbbbbb-0000-4000-8000-000000000006", [3]);
    getRoomMissingFileKeys.mockRejectedValue(new Error("offline"));

    await refreshPrivateLinksReadiness(folder, [link]);
    expect(isPrivateLinkReady(link)).toBe(false);

    getRoomMissingFileKeys.mockClear();
    await refreshPrivateLinksReadiness(file, [link]);
    await refreshPrivateLinksReadiness(
      { ...folder, rootFolderType: FolderType.Archive },
      [link],
    );
    expect(getRoomMissingFileKeys).not.toHaveBeenCalled();
  });

  it("Link checked while its files are being wrapped: the creation settles it", async () => {
    let finish!: (value: { missingFileIds: number[] }) => void;
    setPrivateItemLink.mockImplementation(answerOf("bbbbbbbb-0000-4000-8000-000000000008"));
    wrapFilesForLink.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    let answer!: (value: unknown) => void;
    getRoomMissingFileKeys.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );

    const creating = createPrivateItemLink(folder, "44444444-4444-4444-8444-444444444444", { password: "p" });
    await vi.waitFor(() => expect(wrapFilesForLink).toHaveBeenCalled(), STRETCH);
    const checking = refreshPrivateLinksReadiness(folder, [stored("bbbbbbbb-0000-4000-8000-000000000008")]);
    await vi.waitFor(() => expect(getRoomMissingFileKeys).toHaveBeenCalled());
    finish({ missingFileIds: [] });
    const { link } = (await creating)!;
    answer([{ userId: "bbbbbbbb-0000-4000-8000-000000000008", fileIds: [3] }]);
    await checking;

    expect(isPrivateLinkReady(link)).toBe(true);
  });

  it("forgets a revoked link", async () => {
    const { link } = await made("bbbbbbbb-0000-4000-8000-000000000007", [3]);

    await revokePrivateItemLink(folder, link);

    expect(isPrivateLinkReady(link)).toBe(true);
  });
});

describe("External links stop in an archived private room", () => {
  const archived = (over: object) =>
    ({
      private: true,
      rootFolderType: FolderType.Archive,
      roomType: RoomsType.CustomRoom,
      externalLinksCount: 2,
      ...over,
    }) as unknown as TRoom;

  it("Archived room with links, seen by who managed them", () => {
    expect(showsArchivedPrivateRoomLinks(archived({}))).toBe(true);
    expect(showsArchivedPrivateRoomLinks(archived({ externalLinksCount: 0 }))).toBe(true);
  });

  it("shows nothing to a member the server gives no count, outside the archive, for another room type or with links forbidden", () => {
    expect(
      showsArchivedPrivateRoomLinks(archived({ externalLinksCount: null })),
    ).toBe(false);
    expect(
      showsArchivedPrivateRoomLinks(
        archived({ rootFolderType: FolderType.Rooms }),
      ),
    ).toBe(false);
    expect(
      showsArchivedPrivateRoomLinks(
        archived({ roomType: RoomsType.EditingRoom }),
      ),
    ).toBe(false);
    expect(showsArchivedPrivateRoomLinks(archived({}), false)).toBe(false);
  });
});
