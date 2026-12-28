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

import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { observer } from "mobx-react";

import type { TUser } from "@docspace/shared/api/people/types";
import { setRecoveryRoomOwner } from "@docspace/shared/api/privacy";
import { EmployeeType } from "@docspace/shared/enums";
import type { TRecoveryKeyRoom } from "@docspace/shared/api/privacy/types";
import type { PublishedRecoveryKey } from "@docspace/shared/services/encryption/recovery-key";
import { answerOf } from "@docspace/shared/services/encryption/recovery-key-errors";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { ModalDialog } from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { Encoder } from "@onlyoffice/apps-ui-kit/utils/encoder";

import { useStores } from "SRC_DIR/store/useStore";

import {
  AddMemberDialog,
  NO_KEY_TYPE,
  PersonSelector,
  type TPerson,
} from "./OrganizationKeyAddMember";
import styles from "./OrganizationKey.module.scss";
import { KEY_DIALOG_DISPLAY_TYPE } from "@docspace/shared/dialogs/key-dialog-display";

type TRefusal = "notMember" | "noKey" | "needsKeys";

// AssignRecoveryRoomOwnerAsync refuses a guest and a user of the user type.
const OWNER_TYPES = [EmployeeType.Admin, EmployeeType.RoomAdmin];

// Spec: private-rooms/key-management, "A recovery administrator assigns an owner to a private room from the tab"
export const AssignOwnerDialog = observer(({
  room,
  owner,
  published,
  onClose,
}: {
  room: TRecoveryKeyRoom;
  /** The profile of the present owner; none for a removed one. */
  owner?: Pick<TUser, "displayName">;
  published: PublishedRecoveryKey;
  onClose: () => void;
}) => {
  const { t } = useTranslation(["Common"]);
  const { userStore } = useStores();
  const titleId = useId();
  const [person, setPerson] = useState<TPerson | null>(null);
  const [refusal, setRefusal] = useState<TRefusal | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isAdding, setIsAdding] = useState(false);

  if (!person)
    return (
      <PersonSelector
        title={t("Common:OrganizationKeyRoomAssignOwner")}
        onChosen={setPerson}
        types={OWNER_TYPES}
        excludeItems={[room.ownerId]}
        onClose={onClose}
      />
    );

  // The server alone knows the members of the room: adding a member already leads to the hand-out.
  if (isAdding)
    return (
      <AddMemberDialog
        room={room}
        published={published}
        chosen={person}
        onClose={() => {
          setIsAdding(false);
          setRefusal(null);
        }}
      />
    );

  const onConfirm = async () => {
    setIsSending(true);
    setRefusal(null);
    try {
      await setRecoveryRoomOwner(room.roomId, person.id);
      onClose();
    } catch (error) {
      const answer = answerOf(error);
      if (answer?.status === 400) setRefusal("notMember");
      else if (answer?.status === 409) setRefusal("needsKeys");
      else if (answer?.status === 403 && answer.data?.error?.type === NO_KEY_TYPE) setRefusal("noKey");
      else toastr.error(error as Error);
    } finally {
      setIsSending(false);
    }
  };

  const isOwnerActing = !room.ownerDisabled && !room.ownerRemoved;
  // Nobody joins an archived room: only a present member can be handed the keys there.
  const canHandOver = refusal === "needsKeys" || (refusal === "notMember" && !room.archived);

  const refusalText = {
    notMember: room.archived
      ? t("Common:OrganizationKeyRoomArchivedRefused")
      : t("Common:OrganizationKeyRoomAssignOwnerNotMember", { userName: person.displayName }),
    noKey: t("Common:OrganizationKeyRoomAssignOwnerNoKey", { userName: person.displayName }),
    needsKeys: room.formerKeyFiles
      ? t("Common:OrganizationKeyRoomAssignOwnerFormerKey", { userName: person.displayName })
      : t("Common:OrganizationKeyRoomAssignOwnerNeedsKeys", { userName: person.displayName }),
  };

  return (
    <ModalDialog
      visible
      onClose={() => !isSending && onClose()}
      displayTypeDetailed={KEY_DIALOG_DISPLAY_TYPE}
      autoMaxHeight
      aria-labelledby={titleId}
    >
      <ModalDialog.Header>
        <span id={titleId}>{t("Common:OrganizationKeyRoomAssignOwner")}</span>
      </ModalDialog.Header>
      <ModalDialog.Body>
        <div className={styles.dialogBody}>
          <Text as="p" dataTestId="organization_key_room_owner_text">
            {t("Common:OrganizationKeyRoomAssignOwnerText", {
              userName: person.displayName,
              roomTitle: room.title,
            })}
          </Text>
          {isOwnerActing ? (
            <Text as="p" dataTestId="organization_key_room_owner_acting">
              {room.ownerId === userStore.user?.id
                ? t("Common:OrganizationKeyRoomAssignOwnerActingSelfText")
                : t("Common:OrganizationKeyRoomAssignOwnerActingText", {
                    owner: owner ? Encoder.htmlDecode(owner.displayName) : t("Common:Unknown"),
                  })}
            </Text>
          ) : null}
          {refusal ? (
            <Text
              as="p"
              role="alert"
              className={styles.error}
              dataTestId="organization_key_room_owner_refused"
            >
              {refusalText[refusal]}
            </Text>
          ) : null}
        </div>
      </ModalDialog.Body>
      <ModalDialog.Footer>
        <div className={styles.stackedButtons}>
          {canHandOver ? (
            <Button
              label={
                room.archived ? t("Common:RestoreAccess") : t("Common:OrganizationKeyRoomAddMember")
              }
              size={ButtonSize.normal}
              scale
              primary
              testId="organization_key_room_owner_add"
              onClick={() => setIsAdding(true)}
            />
          ) : (
            <Button
              label={t("Common:OrganizationKeyRoomAssignOwner")}
              size={ButtonSize.normal}
              scale
              primary
              isLoading={isSending}
              testId="organization_key_room_owner_confirm"
              onClick={onConfirm}
            />
          )}
          <Button
            label={t("Common:CancelButton")}
            size={ButtonSize.normal}
            scale
            isDisabled={isSending}
            testId="organization_key_room_owner_cancel"
            onClick={onClose}
          />
        </div>
      </ModalDialog.Footer>
    </ModalDialog>
  );
});
