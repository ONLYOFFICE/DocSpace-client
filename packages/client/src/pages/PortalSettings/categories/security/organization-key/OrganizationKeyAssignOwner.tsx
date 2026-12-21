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

import { useState } from "react";
import { useTranslation } from "react-i18next";

import { setRecoveryRoomOwner } from "@docspace/shared/api/privacy";
import { EmployeeType } from "@docspace/shared/enums";
import type { TRecoveryKeyRoom } from "@docspace/shared/api/privacy/types";
import type { PublishedRecoveryKey } from "@docspace/shared/services/encryption/recovery-key";
import { answerOf } from "@docspace/shared/services/encryption/recovery-key-errors";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import {
  ModalDialog,
  ModalDialogType,
} from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import {
  AddMemberDialog,
  NO_KEY_TYPE,
  PersonSelector,
  type TPerson,
} from "./OrganizationKeyAddMember";

type TRefusal = "notMember" | "noKey" | "needsKeys";

// AssignRecoveryRoomOwnerAsync refuses a guest and a user of the user type.
const OWNER_TYPES = [EmployeeType.Admin, EmployeeType.RoomAdmin];

// Spec: private-rooms/key-management, "A recovery administrator assigns an owner to a room whose owner is gone"
export const AssignOwnerDialog = ({
  room,
  published,
  onClose,
}: {
  room: TRecoveryKeyRoom;
  published: PublishedRecoveryKey;
  onClose: () => void;
}) => {
  const { t } = useTranslation(["Common"]);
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

  const refusalText = {
    notMember: t("Common:OrganizationKeyRoomAssignOwnerNotMember", { userName: person.displayName }),
    noKey: t("Common:OrganizationKeyRoomAssignOwnerNoKey", { userName: person.displayName }),
    needsKeys: t("Common:OrganizationKeyRoomAssignOwnerNeedsKeys", { userName: person.displayName }),
  };

  return (
    <ModalDialog visible onClose={onClose} displayType={ModalDialogType.modal} autoMaxHeight>
      <ModalDialog.Header>{t("Common:OrganizationKeyRoomAssignOwner")}</ModalDialog.Header>
      <ModalDialog.Body>
        <Text as="p" dataTestId="organization_key_room_owner_text">
          {t("Common:OrganizationKeyRoomAssignOwnerText", {
            userName: person.displayName,
            roomTitle: room.title,
          })}
        </Text>
        {refusal ? (
          <Text as="p" role="alert" dataTestId="organization_key_room_owner_refused">
            {refusalText[refusal]}
          </Text>
        ) : null}
        {refusal === "notMember" || refusal === "needsKeys" ? (
          <Button
            size={ButtonSize.small}
            label={t("Common:OrganizationKeyRoomAddMember")}
            scale={false}
            testId="organization_key_room_owner_add"
            onClick={() => setIsAdding(true)}
          />
        ) : null}
      </ModalDialog.Body>
      <ModalDialog.Footer>
        <Button
          label={t("Common:OrganizationKeyRoomAssignOwner")}
          size={ButtonSize.normal}
          scale
          primary
          isLoading={isSending}
          testId="organization_key_room_owner_confirm"
          onClick={onConfirm}
        />
        <Button
          label={t("Common:CancelButton")}
          size={ButtonSize.normal}
          scale
          testId="organization_key_room_owner_cancel"
          onClick={onClose}
        />
      </ModalDialog.Footer>
    </ModalDialog>
  );
};
