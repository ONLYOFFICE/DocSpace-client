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

import { observer } from "mobx-react";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  getRecoveryRooms,
  getRecoveryUserKeys,
} from "@docspace/shared/api/privacy";
import type { TRecoveryRoom } from "@docspace/shared/api/privacy/types";
import { RecoveryPhraseInputModal } from "@docspace/shared/dialogs/key-recovery";
import { forgetReplacedKeyFiles } from "@docspace/shared/services/encryption/filename-cache";
import { getPublicKeyFingerprint } from "@docspace/shared/services/encryption/identity";
import type { PublishedRecoveryKey } from "@docspace/shared/services/encryption/recovery-key";
import {
  answerOf,
  InvalidRecoverySecretError,
} from "@docspace/shared/services/encryption/recovery-key-errors";
import { selectUserKey } from "@docspace/shared/services/encryption/select-user-key";
import {
  openRecoverySession,
  RecoverySessionKeyMismatchError,
  type RecoverySession,
} from "@docspace/shared/services/encryption/recovery-session";
import {
  restoreUserAccess,
  type RestoreRoomProgress,
} from "@docspace/shared/services/private-room/recovery-key-restore";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { Checkbox } from "@onlyoffice/apps-ui-kit/components/checkbox";
import { ModalDialog } from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import { FingerprintGroups } from "SRC_DIR/pages/Profile/Section/Body/sub-components/keys-management/FingerprintGroups";
import { useStores } from "SRC_DIR/store/useStore";
import keysStyles from "SRC_DIR/pages/Profile/Section/Body/sub-components/keys-management/KeysManagement.module.scss";
import { useKeyDialogCloseGuard } from "@docspace/shared/dialogs/key-dialog-close-guard";
import { KEY_DIALOG_DISPLAY_TYPE } from "@docspace/shared/dialogs/key-dialog-display";
import UnsavedChangesDialog from "@docspace/shared/dialogs/unsaved-changes-dialog";

type UserKey = { id: string; publicKey: string; fingerprint: string };

const ROOMS_PAGE = 100;

/** The rooms with a file the user lacks, or the one room of a hand-out while it is among them. */
async function readRooms(userId: string, roomId?: number): Promise<TRecoveryRoom[]> {
  const rooms: TRecoveryRoom[] = [];
  for (let startIndex = 0; ; startIndex += ROOMS_PAGE) {
    const page = (await getRecoveryRooms(userId, startIndex, ROOMS_PAGE)).rooms;
    rooms.push(...page);
    if (page.length < ROOMS_PAGE) break;
  }
  return roomId === undefined ? rooms : rooms.filter((room) => room.roomId === roomId);
}

const RestoreAccessDialog = ({
  visible,
  onClose,
  user,
  published,
  room,
}: {
  visible: boolean;
  onClose: () => void;
  user: { id: string; displayName: string };
  published: PublishedRecoveryKey;
  /** The hand-out to a member the organization added: that room only. */
  room?: Pick<TRecoveryRoom, "roomId" | "title" | "archived">;
}) => {
  const { t } = useTranslation(["Common"]);
  const { filesSettingsStore } = useStores();
  const titleId = useId();
  const [keys, setKeys] = useState<UserKey[] | null>(null);
  const [isKeySetUnreadable, setIsKeySetUnreadable] = useState(false);
  const [listed, setListed] = useState<TRecoveryRoom[]>([]);
  const [step, setStep] = useState<"keys" | "words" | "run">("keys");
  const [wordsError, setWordsError] = useState<string | null>(null);
  const [rooms, setRooms] = useState<RestoreRoomProgress[]>([]);
  const [inMemory, setInMemory] = useState(false);
  const [outcome, setOutcome] = useState<"ended" | "interrupted" | null>(null);
  const [compared, setCompared] = useState(false);
  const session = useRef<RecoverySession | null>(null);
  const unmounted = useRef(false);

  useEffect(() => {
    if (visible) setCompared(false);
  }, [visible]);

  useEffect(
    () => () => {
      unmounted.current = true;
    },
    [],
  );

  useEffect(() => {
    let live = true;
    Promise.all([getRecoveryUserKeys(user.id), readRooms(user.id, room?.roomId)])
      .then(async ([userKeys, read]) => {
        const active = selectUserKey(userKeys);
        const withFingerprint = active
          ? [{ ...active, fingerprint: await getPublicKeyFingerprint(active.publicKey) }]
          : [];
        if (!live) return;
        setKeys(withFingerprint);
        setListed(read);
      })
      .catch((error) => {
        if (!live) return;
        // On the routes read here 409 has one meaning: the stored key set of the user cannot be read.
        if (answerOf(error)?.status === 409) {
          setIsKeySetUnreadable(true);
          return;
        }
        toastr.error(error);
        onClose();
      });
    return () => {
      live = false;
      session.current?.close();
    };
  }, [user.id]);

  const onWords = async (words: string) => {
    setWordsError(null);
    let opened: RecoverySession;
    try {
      opened = await openRecoverySession(words, published);
    } catch (error) {
      if (error instanceof RecoverySessionKeyMismatchError)
        setWordsError(t("Common:RestoreAccessWrongWords"));
      else if (error instanceof InvalidRecoverySecretError)
        setWordsError(t("Common:InvalidRecoveryPhrase"));
      else toastr.error(error as Error);
      return;
    }
    if (unmounted.current) {
      opened.close();
      return;
    }
    session.current = opened;
    setInMemory(true);
    opened.onClose(() => setInMemory(false));
    setStep("run");
    try {
      await restoreUserAccess({
        session: opened,
        userId: user.id,
        userKey: keys![0],
        room: room && listed[0],
        onProgress: setRooms,
      });
      // A session closed by now was stopped before the end.
      setOutcome(opened.isOpen ? "ended" : "interrupted");
    } catch {
      setOutcome("interrupted");
    } finally {
      opened.close();
      // The access may have been the administrator's own: their closed files are read again.
      forgetReplacedKeyFiles();
    }
  };

  const title = room && !room.archived ? t("Common:OrganizationKeyRoomAddMember") : t("Common:RestoreAccess");

  // Spec: private-rooms/key-management, "A dialog of the organization key with something to lose asks before it closes"
  const { requestClose, confirmation } = useKeyDialogCloseGuard({
    visible,
    dirty: inMemory,
    onCancel: onClose,
  });

  if (step === "words")
    return (
      <RecoveryPhraseInputModal
        visible={visible}
        title={title}
        hint={t("Common:RestoreAccessWordsText")}
        error={wordsError}
        onSubmit={onWords}
        onCancel={onClose}
      />
    );

  // Only an entry of the key makes a file returnable.
  const recoverable = listed.reduce((sum, { recoverableFiles }) => sum + recoverableFiles, 0);
  const unprepared = listed.reduce((sum, { filesToRecover }) => sum + filesToRecover, 0) - recoverable;
  const canStart = !!keys?.length && recoverable > 0;
  const total = rooms.reduce((sum, room) => sum + room.recoverableFiles, 0);
  const returned = rooms.reduce((sum, room) => sum + room.returned, 0);
  const left = rooms.reduce((sum, room) => sum + room.notReturned, 0);
  const withoutEntry = rooms.reduce((sum, room) => sum + room.filesToRecover - room.recoverableFiles, 0);
  const badEntries = rooms.reduce((sum, room) => sum + room.badEntries, 0);
  const unchecked = rooms.reduce((sum, room) => sum + room.unchecked, 0);
  const unfinished = rooms.filter((listed) => listed.unfinished);
  // Spec: private-rooms/key-management, "The recovery of a user says when files may rest on the former key"
  const formerKeyNote = filesSettingsStore.recoveryKey?.formerKey ? (
    <Text as="p">{t("Common:RestoreAccessFormerKey")}</Text>
  ) : null;
  const notPrepared =
    unprepared > 0 ? (
      <>
        <Text as="p">{t("Common:RestoreAccessNotPrepared", { count: unprepared })}</Text>
        {formerKeyNote}
      </>
    ) : null;

  return (
    <>
      <ModalDialog
        visible={visible}
        onClose={requestClose}
        displayTypeDetailed={KEY_DIALOG_DISPLAY_TYPE}
        autoMaxHeight
        aria-labelledby={titleId}
      >
        <ModalDialog.Header>
          <span id={titleId}>{title}</span>
        </ModalDialog.Header>
        <ModalDialog.Body>
          {isKeySetUnreadable ? (
            <Text as="p">{t("Common:RestoreAccessKeySetUnreadable", { userName: user.displayName })}</Text>
          ) : null}
          {step === "keys" && keys ? (
            canStart ? (
              <>
                <Text as="p">
                  {room
                    ? t("Common:OrganizationKeyRoomHandOutText", {
                        userName: user.displayName,
                        roomTitle: room.title,
                      })
                    : t("Common:RestoreAccessDescription", {
                        userName: user.displayName,
                      })}
                </Text>
                <Text as="p">{t("Common:RestoreAccessRecoverable", { count: recoverable })}</Text>
                {notPrepared}
                <Text as="p">{t("Common:RestoreAccessKeyText")}</Text>
                {keys.map((key) => (
                  <Text
                    as="p"
                    key={key.id}
                    className={keysStyles.monoValue}
                    dataTestId="restore_access_key"
                  >
                    <FingerprintGroups fingerprint={key.fingerprint} />
                  </Text>
                ))}
                <Checkbox
                  isChecked={compared}
                  onChange={() => setCompared((checked) => !checked)}
                  label={t("Common:RestoreAccessFingerprintCompared")}
                  dataTestId="restore_access_fingerprint_compared"
                />
              </>
            ) : keys.length === 0 ? (
              <Text as="p">{t("Common:RestoreAccessNoUserKey")}</Text>
            ) : (
              <>
                <Text as="p">{t("Common:RestoreAccessNothing")}</Text>
                {notPrepared}
              </>
            )
          ) : null}
          {step === "run" ? (
            <>
              <Text as="p" role="status" dataTestId="restore_access_progress">
                {t("Common:RestoreAccessProgress", { done: returned, total })}
              </Text>
              {inMemory ? (
                <Text as="p" role="status" dataTestId="restore_access_key_in_memory">
                  {t("Common:RestoreAccessKeyInMemory")}
                </Text>
              ) : null}
              {outcome ? (
                <div role="status" data-testid="restore_access_end">
                  <Text as="p">
                    {outcome === "interrupted"
                      ? t("Common:RestoreAccessInterrupted", { count: returned })
                      : unfinished.length > 0
                        ? t("Common:RestoreAccessRoomsLeft", {
                            rooms: unfinished.map((listed) => listed.title).join(", "),
                          })
                        : room
                          ? t("Common:OrganizationKeyRoomHandOutDone", { count: returned })
                          : t("Common:RestoreAccessDone", { count: returned })}
                  </Text>
                  {withoutEntry > 0 ? (
                    <>
                      <Text as="p">
                        {room
                          ? t("Common:OrganizationKeyRoomHandOutLeft", { count: withoutEntry })
                          : t("Common:RestoreAccessNotPrepared", { count: withoutEntry })}
                      </Text>
                      {formerKeyNote}
                    </>
                  ) : null}
                  {left > 0 ? (
                    <Text as="p">
                      {room
                        ? t("Common:OrganizationKeyRoomHandOutFailed", { count: left })
                        : t("Common:RestoreAccessLeft", { count: left })}
                    </Text>
                  ) : null}
                  {badEntries > 0 ? (
                    <Text as="p">{t("Common:RestoreAccessBadEntries", { count: badEntries })}</Text>
                  ) : null}
                  {unchecked > 0 ? (
                    <Text as="p">{t("Common:RestoreAccessUnchecked", { count: unchecked })}</Text>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : null}
        </ModalDialog.Body>
        <ModalDialog.Footer>
          {step === "keys" && canStart ? (
            <Button
              label={t("Common:ContinueButton")}
              size={ButtonSize.normal}
              scale
              primary
              testId="restore_access_continue"
              isDisabled={!compared}
              onClick={() => setStep("words")}
            />
          ) : null}
          {inMemory ? (
            <Button
              label={t("Common:RestoreAccessStop")}
              size={ButtonSize.normal}
              scale
              testId="restore_access_stop"
              onClick={() => session.current?.close()}
            />
          ) : (
            <Button
              label={t("Common:CloseButton")}
              size={ButtonSize.normal}
              scale
              testId="restore_access_close"
              onClick={onClose}
            />
          )}
        </ModalDialog.Footer>
      </ModalDialog>
      <UnsavedChangesDialog {...confirmation} confirmLabel={t("Common:CloseButton")} />
    </>
  );
};

export default observer(RestoreAccessDialog);
