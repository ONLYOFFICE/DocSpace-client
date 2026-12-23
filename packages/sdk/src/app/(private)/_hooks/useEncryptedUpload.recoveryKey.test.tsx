// (c) Copyright Ascensio System SIA 2009-2026
// SPDX-License-Identifier: AGPL-3.0-only

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

// jsdom's Blob has no arrayBuffer; the upload reads the head of the file with it.
if (!Blob.prototype.arrayBuffer) {
  Blob.prototype.arrayBuffer = function arrayBuffer(this: Blob) {
    return new Promise<ArrayBuffer>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.readAsArrayBuffer(this);
    });
  };
}

const env = vi.hoisted(() => ({
  keyPair: null as unknown,
  pin: undefined as string | undefined,
  writes: [] as Array<[number, Array<{ userId: string; publicKeyId: string }>]>,
}));
const USER_ID = "11111111-1111-4111-8111-111111111111";

// The real upload path, with the requests of the portal answered here.
vi.mock("@docspace/shared/api/files", async (io) =>
  Object.assign({}, await io(), {
    startUploadSession: vi.fn(async () => ({ id: "session-1" })),
    uploadChunkSequential: vi.fn(async () => ({ data: { id: 42 } })),
    uploadChunkParallel: vi.fn(async () => ({ id: 0 })),
    finalizeUploadSession: vi.fn(async () => undefined),
    abortUploadSession: vi.fn(async () => undefined),
    getFileEncryptionAccess: vi.fn(async () => ({ fileKeys: [] })),
    setFileEncryptionKeys: vi.fn(
      async (
        fileId: number,
        keys: Array<{ userId: string; publicKeyId: string }>,
      ) => {
        env.writes.push([fileId, keys]);
        return { skippedUserIds: [], alreadyWrittenUserIds: [] };
      },
    ),
    getSettingsFiles: vi.fn(async () => ({})),
  }),
);
vi.mock("@docspace/shared/api/privacy", async (io) =>
  Object.assign({}, await io(), {
    getRoomEncryptionKeys: vi.fn(async () => []),
    getRecoveryKeyPin: vi.fn(async () =>
      env.pin === undefined ? {} : { value: env.pin },
    ),
    setRecoveryKeyPin: vi.fn(async (value: string) => {
      env.pin = value;
      return { value };
    }),
  }),
);
vi.mock("@docspace/shared/services/private-room/encrypted-name-clash", async (io) =>
  Object.assign({}, await io(), { listDecryptedFileNames: vi.fn(async () => []) }),
);
// The content cipher is not under test; its file key is a real one.
vi.mock("@docspace/shared/services/encryption/file-keys", async (io) =>
  Object.assign({}, await io(), {
    encryptFile: vi.fn(async () => ({
      encryptedBlob: new Blob([new Uint8Array(64)]),
      dek: crypto.getRandomValues(new Uint8Array(32)),
    })),
  }),
);
vi.mock("@docspace/shared/context/encryption", () => ({
  useEncryption: () => ({
    isUnlocked: true,
    getIdentity: () => env.keyPair,
    requireIdentity: async () => env.keyPair,
    suspendAutoLock: () => () => {},
  }),
}));
vi.mock("../_store/EncryptionIdentityStore", async () => {
  const { arrayBufferToBase64 } = await import(
    "@docspace/shared/services/encryption/utils"
  );
  return {
    useEncryptionIdentityStore: () => {
      const publicKey = arrayBufferToBase64(
        (env.keyPair as { publicKey: Uint8Array }).publicKey
          .buffer as ArrayBuffer,
      );
      return {
        ownerId: USER_ID,
        userKeys: { userId: USER_ID, publicKey },
        keys: [{ id: "key-1", publicKey }],
      };
    },
  };
});
vi.mock("@docspace/shared/services/encryption/select-user-key", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  selectUserKey: () => ({ id: "key-1" }),
}));
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { generateIdentityKeyPair } from "@docspace/shared/services/encryption/identity";
import { sealRecoveryKeyPin } from "@docspace/shared/services/encryption/recovery-key-pin";
import {
  RECOVERY_KEY_PIN_NAME,
  getRecoveryKeyTrustState,
  resetRecoveryKeyTrust,
} from "@docspace/shared/services/encryption/recovery-key-trust";
import {
  getTofuStore,
  resetTofuStores,
} from "@docspace/shared/services/encryption/tofu-store";
import type { IdentityKeyPair } from "@docspace/shared/services/encryption/types";
import { arrayBufferToBase64 } from "@docspace/shared/services/encryption/utils";

import { UploadStoreContextProvider } from "@/app/(docspace)/_store/UploadStore";
import {
  FilesListStore,
  FilesListStoreContext,
} from "@/app/(docspace)/_store/FilesListStore";
import { FilesSettingsStoreContext } from "@/app/(docspace)/_store/FilesSettingsStore";

import { PrivateEncryptedUploadStoreProvider } from "../_store/PrivateEncryptedUploadStore";
import { PrivateDialogsStoreProvider } from "../_store/PrivateDialogsStore";
import { RecoveryKeyTrustEffect } from "../_store/EncryptionShell";
import { useEncryptedUpload } from "./useEncryptedUpload";

const KEY_A = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  publicKey: arrayBufferToBase64(new Uint8Array(32).fill(1).buffer),
  state: "active",
};
const KEY_B = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  publicKey: arrayBufferToBase64(new Uint8Array(32).fill(2).buffer),
  state: "active",
};

let root: Root | null = null;
let uploadFiles: ReturnType<typeof useEncryptedUpload>["uploadFiles"];
const Probe = () => {
  uploadFiles = useEncryptedUpload().uploadFiles;
  return null;
};

/** The private pages of the SDK on a portal whose settings carry `key`. */
const renderSdk = async (key: typeof KEY_A) => {
  root = createRoot(document.createElement("div"));
  const settings = { filesSettings: { recoveryKey: key } };
  await act(async () => {
    root?.render(
      <FilesSettingsStoreContext.Provider value={settings as never}>
        <FilesListStoreContext.Provider value={new FilesListStore()}>
          <UploadStoreContextProvider>
            <PrivateEncryptedUploadStoreProvider>
              <PrivateDialogsStoreProvider>
                <RecoveryKeyTrustEffect />
                <Probe />
              </PrivateDialogsStoreProvider>
            </PrivateEncryptedUploadStoreProvider>
          </UploadStoreContextProvider>
        </FilesListStoreContext.Provider>
      </FilesSettingsStoreContext.Provider>,
    );
  });
  // Let the decision settle: pin store, record and its sealing.
  for (let i = 0; i < 20; i += 1) {
    await act(async () => {
      await new Promise((done) => setTimeout(done, 5));
    });
  }
};

const upload = async () => {
  let ok = false;
  await act(async () => {
    ({ ok } = await uploadFiles({
      files: [new File(["text"], "a.docx")],
      folderId: 5,
      roomId: 10,
    }));
  });
  return ok;
};

/** The ids of the recovery keys the upload wrote an entry for. */
const recoveryEntries = () =>
  env.writes
    .flatMap(([, keys]) => keys)
    .filter((k) => k.userId === KEY_A.id || k.userId === KEY_B.id)
    .map((k) => [k.userId, k.publicKeyId]);

/** The device pinned KEY_A; the user's record names `key`. */
const pinnedA = async (
  recordFor: typeof KEY_A,
  writtenAt: number,
  origin: "first-seen" | "confirmed" = "first-seen",
) => {
  await getTofuStore(USER_ID).checkKey(RECOVERY_KEY_PIN_NAME, KEY_A.publicKey);
  await getTofuStore(USER_ID).setExtras(RECOVERY_KEY_PIN_NAME, {
    keyId: KEY_A.id,
    decision: "none",
    noticeShown: true,
  });
  env.pin = await sealRecoveryKeyPin(
    {
      decision: "none",
      noticeShown: true,
      origin,
      writtenAt,
      keyId: recordFor.id,
      publicKey: recordFor.publicKey,
    },
    { userId: USER_ID, keyPair: env.keyPair as IdentityKeyPair },
  );
};

beforeAll(async () => {
  env.keyPair = await generateIdentityKeyPair();
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  resetRecoveryKeyTrust();
  resetTofuStores();
  env.pin = undefined;
  env.writes.length = 0;
});

describe("SDK writes the entry for a trusted recovery key without an interface", () => {
  it("Upload in the SDK with a trusted recovery key", async () => {
    await renderSdk(KEY_A);
    expect(getRecoveryKeyTrustState().outcome).toBe("trusted");

    expect(await upload()).toBe(true);

    expect(recoveryEntries()).toEqual([[KEY_A.id, KEY_A.id]]);
    expect(toastr.info).not.toHaveBeenCalled();
  });

  it("Upload in the SDK while a change waits", async () => {
    await pinnedA(KEY_A, Date.now() - 60_000);
    await renderSdk(KEY_B);
    expect(getRecoveryKeyTrustState().outcome).toBe("changed");

    expect(await upload()).toBe(true);

    expect(recoveryEntries()).toEqual([]);
    expect(env.writes.length).toBeGreaterThan(0);
  });

  it("Change accepted in the client", async () => {
    // The client accepted KEY_B: its record names it, newer than the pin.
    await pinnedA(KEY_B, Date.now() + 60_000, "confirmed");
    await renderSdk(KEY_B);
    expect(getRecoveryKeyTrustState().outcome).toBe("trusted");

    expect(await upload()).toBe(true);

    expect(recoveryEntries()).toEqual([[KEY_B.id, KEY_B.id]]);
  });
});
