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

import { act, render } from "@testing-library/react";
import { useEffect } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const captured = {
  confirmation: null as Record<string, unknown> | null,
  passphrase: null as Record<string, unknown> | null,
};

vi.mock("@docspace/shared/dialogs/confirmation-modal", () => ({
  ConfirmationModal: (props: Record<string, unknown>) => {
    captured.confirmation = props;
    useEffect(() => () => {
      captured.confirmation = null;
    }, []);
    return null;
  },
}));

vi.mock("@docspace/shared/dialogs/passphrase-modal", () => ({
  PassphraseModal: (props: Record<string, unknown>) => {
    captured.passphrase = props;
    useEffect(() => () => {
      captured.passphrase = null;
    }, []);
    return null;
  },
}));

vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@docspace/shared/services/encryption/identity", () => ({
  unlockWithPassphrase: vi.fn(),
}));
vi.mock("@docspace/shared/api/privacy", () => ({
  deleteEncryptionKey: vi.fn(),
}));
vi.mock("@docspace/shared/services/private-room/rooms-with-own-access", () => ({
  findRoomsWithOwnAccess: vi.fn(),
}));
// The shared mock drops interpolation; the warning's room names live in it.
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `${key} ${JSON.stringify(options)}` : key,
  }),
}));

import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { HasRecoveryKeyContext } from "@docspace/shared/context/recovery-key";
import { unlockWithPassphrase } from "@docspace/shared/services/encryption/identity";
import { InvalidPassphraseError } from "@docspace/shared/services/encryption/errors";
import { deleteEncryptionKey } from "@docspace/shared/api/privacy";
import { findRoomsWithOwnAccess } from "@docspace/shared/services/private-room/rooms-with-own-access";

import {
  useDeleteKeyFlow,
  type DeleteKeyFlow,
} from "../useDeleteKeyFlow";

const lockAfterKeyRemoval = vi.fn(async (_publicKey?: string) => undefined);

let latest: DeleteKeyFlow;
const Harness = (deps: {
  userId?: string;
  refreshKeysFromServer: () => Promise<void>;
  onForgotPassphrase?: () => void;
}) => {
  latest = useDeleteKeyFlow({ lockAfterKeyRemoval, ...deps });
  return <>{latest.modals}</>;
};

const sampleKey = {
  id: "key-7",
  publicKey: "pub-7",
  privateKeyEnc: "enc-7",
} as never;

describe("useDeleteKeyFlow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    captured.confirmation = null;
    captured.passphrase = null;
  });

  it("keeps both dialogs hidden until request() is called", () => {
    render(<Harness refreshKeysFromServer={vi.fn()} />);
    expect(captured.confirmation).toBeNull();
    expect(captured.passphrase).toBeNull();
  });

  it("shows the confirmation dialog when request(keyData) fires", () => {
    render(<Harness refreshKeysFromServer={vi.fn()} />);
    act(() => latest.request(sampleKey));
    expect(captured.confirmation?.visible).toBe(true);
    expect(captured.passphrase).toBeNull();
    expect(deleteEncryptionKey).not.toHaveBeenCalled();
  });

  it("transitions to passphrase modal after confirmation", () => {
    render(<Harness refreshKeysFromServer={vi.fn()} />);
    act(() => latest.request(sampleKey));
    act(() => (captured.confirmation!.onConfirm as () => void)());
    expect(captured.confirmation).toBeNull();
    expect(captured.passphrase?.visible).toBe(true);
    expect(deleteEncryptionKey).not.toHaveBeenCalled();
  });

  it("deletes the key after successful passphrase verification", async () => {
    vi.mocked(unlockWithPassphrase).mockResolvedValueOnce(undefined as never);
    vi.mocked(deleteEncryptionKey).mockResolvedValueOnce(undefined as never);
    render(<Harness refreshKeysFromServer={vi.fn().mockResolvedValue(undefined)} />);
    act(() => latest.request(sampleKey));
    act(() => (captured.confirmation!.onConfirm as () => void)());

    await act(async () => {
      await (captured.passphrase!.onSubmit as (p: string) => Promise<void>)(
        "secret",
      );
    });

    expect(unlockWithPassphrase).toHaveBeenCalledWith(
      { publicKey: "pub-7", privateKeyEnc: "enc-7" },
      "secret",
    );
    expect(deleteEncryptionKey).toHaveBeenCalledWith("key-7");
    expect(latest.pendingId).toBeNull();
  });

  it("surfaces InvalidPassphraseError via externalError without deleting", async () => {
    vi.mocked(unlockWithPassphrase).mockRejectedValueOnce(
      new InvalidPassphraseError(),
    );
    render(<Harness refreshKeysFromServer={vi.fn()} />);
    act(() => latest.request(sampleKey));
    act(() => (captured.confirmation!.onConfirm as () => void)());

    await act(async () => {
      await (captured.passphrase!.onSubmit as (p: string) => Promise<void>)(
        "wrong",
      );
    });

    expect(deleteEncryptionKey).not.toHaveBeenCalled();
    expect(captured.passphrase?.externalError).toBeTruthy();
    expect(captured.passphrase?.visible).toBe(true);
  });

  it("locks the identity only on a successful delete", async () => {
    vi.mocked(unlockWithPassphrase).mockResolvedValueOnce(undefined as never);
    vi.mocked(deleteEncryptionKey).mockRejectedValueOnce(new Error("403"));
    render(<Harness refreshKeysFromServer={vi.fn()} />);
    act(() => latest.request(sampleKey));
    act(() => (captured.confirmation!.onConfirm as () => void)());
    await act(async () => {
      await (captured.passphrase!.onSubmit as (p: string) => Promise<void>)(
        "secret",
      );
    });
    expect(lockAfterKeyRemoval).not.toHaveBeenCalled();
    expect(toastr.error).toHaveBeenCalledTimes(1);

    vi.mocked(unlockWithPassphrase).mockResolvedValueOnce(undefined as never);
    vi.mocked(deleteEncryptionKey).mockResolvedValueOnce(undefined as never);
    act(() => latest.request(sampleKey));
    act(() => (captured.confirmation!.onConfirm as () => void)());
    await act(async () => {
      await (captured.passphrase!.onSubmit as (p: string) => Promise<void>)(
        "secret",
      );
    });
    expect(lockAfterKeyRemoval).toHaveBeenCalledTimes(1);
  });

  it("Key deleted on a remembered device", async () => {
    vi.mocked(unlockWithPassphrase).mockResolvedValueOnce(undefined as never);
    vi.mocked(deleteEncryptionKey).mockResolvedValueOnce(undefined as never);
    render(
      <Harness refreshKeysFromServer={vi.fn().mockResolvedValue(undefined)} />,
    );
    act(() => latest.request(sampleKey));
    act(() => (captured.confirmation!.onConfirm as () => void)());
    await act(async () => {
      await (captured.passphrase!.onSubmit as (p: string) => Promise<void>)(
        "secret",
      );
    });

    expect(lockAfterKeyRemoval).toHaveBeenCalledWith("pub-7");
  });

  it("dismisses the passphrase modal and calls onForgotPassphrase when the link fires", () => {
    const onForgot = vi.fn();
    render(
      <Harness
        refreshKeysFromServer={vi.fn()}
        onForgotPassphrase={onForgot}
      />,
    );
    act(() => latest.request(sampleKey));
    act(() => (captured.confirmation!.onConfirm as () => void)());
    expect(captured.passphrase?.visible).toBe(true);

    act(() =>
      (captured.passphrase!.onForgotPassphrase as () => void)(),
    );

    expect(captured.passphrase).toBeNull();
    expect(onForgot).toHaveBeenCalledTimes(1);
    expect(deleteEncryptionKey).not.toHaveBeenCalled();
  });

  it("does not pass onForgotPassphrase to the modal when the dep is missing", () => {
    render(<Harness refreshKeysFromServer={vi.fn()} />);
    act(() => latest.request(sampleKey));
    act(() => (captured.confirmation!.onConfirm as () => void)());
    expect(captured.passphrase?.onForgotPassphrase).toBeUndefined();
  });

  it("uses ORDERING: unlock → api → lock → refresh on success", async () => {
    const callOrder: string[] = [];
    vi.mocked(unlockWithPassphrase).mockImplementationOnce((async () => {
      callOrder.push("unlock");
    }) as never);
    vi.mocked(deleteEncryptionKey).mockImplementationOnce((async () => {
      callOrder.push("api");
    }) as never);
    lockAfterKeyRemoval.mockImplementationOnce(async () => {
      callOrder.push("lock");
    });
    const refresh = vi.fn().mockImplementation(async () => {
      callOrder.push("refresh");
    });

    render(<Harness refreshKeysFromServer={refresh} />);
    act(() => latest.request(sampleKey));
    act(() => (captured.confirmation!.onConfirm as () => void)());
    await act(async () => {
      await (captured.passphrase!.onSubmit as (p: string) => Promise<void>)(
        "secret",
      );
    });

    expect(callOrder).toEqual(["unlock", "api", "lock", "refresh"]);
  });

  describe("rooms named in the warning", () => {
    const detailsText = () =>
      (
        captured.confirmation?.details as {
          props: { children: string };
        } | null
      )?.props.children ?? null;

    it("Affected rooms listed", async () => {
      let resolveRooms!: (rooms: { id: number; title: string }[]) => void;
      vi.mocked(findRoomsWithOwnAccess).mockReturnValueOnce(
        new Promise((resolve) => {
          resolveRooms = resolve;
        }),
      );
      render(<Harness userId="user-1" refreshKeysFromServer={vi.fn()} />);
      act(() => latest.request(sampleKey));

      expect(findRoomsWithOwnAccess).toHaveBeenCalledWith(
        "user-1",
        expect.any(AbortSignal),
      );
      expect(captured.confirmation?.isLoading).toBe(true);
      expect(detailsText()).toBeNull();

      await act(async () => {
        resolveRooms([
          { id: 1, title: "Alpha" },
          { id: 2, title: "Beta" },
          { id: 3, title: "Gamma" },
        ]);
      });

      expect(captured.confirmation?.isLoading).toBe(false);
      expect(detailsText()).toBe(
          `Common:DeleteKeyAffectedRooms ${JSON.stringify({ rooms: "Alpha, Beta, Gamma" })}`,
      );
    });

    it("No affected rooms", async () => {
      vi.mocked(findRoomsWithOwnAccess).mockResolvedValueOnce([]);
      render(<Harness userId="user-1" refreshKeysFromServer={vi.fn()} />);
      await act(async () => latest.request(sampleKey));

      expect(captured.confirmation?.isLoading).toBe(false);
      expect(detailsText()).toBe("Common:DeleteKeyNoAffectedRooms");
    });

    it("a failed listing leaves the warning alone and the confirm action open", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      vi.mocked(findRoomsWithOwnAccess).mockRejectedValueOnce(new Error("500"));
      render(<Harness userId="user-1" refreshKeysFromServer={vi.fn()} />);
      await act(async () => latest.request(sampleKey));

      expect(captured.confirmation?.isLoading).toBe(false);
      expect(detailsText()).toBeNull();
      errorSpy.mockRestore();
    });

    it("cancelling the warning stops the listing", () => {
      vi.mocked(findRoomsWithOwnAccess).mockReturnValueOnce(
        new Promise(() => {}),
      );
      render(<Harness userId="user-1" refreshKeysFromServer={vi.fn()} />);
      act(() => latest.request(sampleKey));
      const signal = vi.mocked(findRoomsWithOwnAccess).mock.calls[0][1]!;

      act(() => (captured.confirmation!.onCancel as () => void)());

      expect(signal.aborted).toBe(true);
      expect(captured.confirmation).toBeNull();
    });
  });
});

describe("Texts that say access cannot be restored have a wording for a portal with a recovery key: Delete key", () => {
  const textsWith = async (hasRecoveryKey: boolean) => {
    vi.mocked(findRoomsWithOwnAccess).mockResolvedValueOnce([
      { id: 1, title: "Alpha" },
    ] as never);
    render(
      <HasRecoveryKeyContext.Provider value={hasRecoveryKey}>
        <Harness userId="user-1" refreshKeysFromServer={vi.fn()} />
      </HasRecoveryKeyContext.Provider>,
    );
    await act(async () => latest.request(sampleKey));
    return [
      captured.confirmation?.message,
      (captured.confirmation?.details as { props: { children: string } })
        .props.children,
    ];
  };

  it("Without a recovery key the text is the former one", async () => {
    expect(await textsWith(false)).toEqual([
      "Common:DeleteKeyWarning",
      `Common:DeleteKeyAffectedRooms ${JSON.stringify({ rooms: "Alpha" })}`,
    ]);
  });

  it("With a recovery key the text is the new one", async () => {
    expect(await textsWith(true)).toEqual([
      "Common:DeleteKeyWarningWithRecoveryKey",
      `Common:DeleteKeyAffectedRoomsWithRecoveryKey ${JSON.stringify({ rooms: "Alpha" })}`,
    ]);
  });
});
