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

import { useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { addRecoveryRoomMember } from "@docspace/shared/api/privacy";
import type { TRecoveryKeyRoom } from "@docspace/shared/api/privacy/types";
import { EmployeeType, RoomsType, ShareAccessRights } from "@docspace/shared/enums";
import type { PublishedRecoveryKey } from "@docspace/shared/services/encryption/recovery-key";
import { answerOf } from "@docspace/shared/services/encryption/recovery-key-errors";
import { getAccessOptions, type AccessOptionType } from "@docspace/shared/utils/getAccessOptions";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { FieldContainer } from "@onlyoffice/apps-ui-kit/components/field-container";
import { ComboBox } from "@onlyoffice/apps-ui-kit/components/combobox";
import { ModalDialog } from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import type { TSelectorItem } from "@onlyoffice/apps-ui-kit/components/selector";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import RestoreAccessDialog from "SRC_DIR/components/dialogs/RestoreAccessDialog";

import { ActivePeopleSelector } from "./OrganizationKeyCommon";
import styles from "./OrganizationKey.module.scss";
import { KEY_DIALOG_DISPLAY_TYPE } from "@docspace/shared/dialogs/key-dialog-display";

export const NO_KEY_TYPE = "ASC.Web.Studio.Core.EncryptionKeyNotSetException";

/** `isUser`: of the user type, neither an admin nor a room admin (getUserType of the selector). */
export type TPerson = { id: string; displayName: string; isUser?: boolean };

const NO_GUESTS = [EmployeeType.Admin, EmployeeType.RoomAdmin, EmployeeType.User];

/** The people selector with the active users of the given types (no guests by default), one person. */
export const PersonSelector = ({
  title,
  onChosen,
  onClose,
  types = NO_GUESTS,
  excludeItems,
}: {
  title: string;
  onChosen: (person: TPerson) => void;
  onClose: () => void;
  types?: EmployeeType[];
  excludeItems?: string[];
}) => (
  <ActivePeopleSelector
    title={title}
    types={types}
    excludeItems={excludeItems}
    onClose={onClose}
    onSubmit={(items: TSelectorItem[]) =>
      onChosen({
        id: String(items[0].id),
        displayName: String(items[0].label),
        isUser:
          "isCollaborator" in items[0] &&
          items[0].isCollaborator &&
          !items[0].isOwner &&
          !items[0].isAdmin &&
          !items[0].isRoomAdmin,
      })
    }
  />
);

/** Adds a member and hands them the keys; in an archived room it only hands them to a present member. */
// Spec: private-rooms/key-management, "A recovery administrator adds a member to a private room from the tab"
export const AddMemberDialog = ({
  room,
  published,
  onClose,
  chosen = null,
  isMember = false,
}: {
  room: TRecoveryKeyRoom;
  published: PublishedRecoveryKey;
  onClose: () => void;
  /** A person chosen already, as by "Assign an owner": no people selector. */
  chosen?: TPerson | null;
  /** The person is in the room already and lacks the keys only. */
  isMember?: boolean;
}) => {
  const { t } = useTranslation(["Common"]);
  const titleId = useId();
  const [person, setPerson] = useState<TPerson | null>(chosen);
  // FileSecurity.AvailableUserAccesses: no room manager for the user type.
  const roles = useMemo(
    () =>
      getAccessOptions(t, RoomsType.EditingRoom, false, false, false, false, false, true).filter(
        (option): option is AccessOptionType =>
          "access" in option &&
          !(person?.isUser && option.access === ShareAccessRights.RoomManager),
      ),
    [t, person?.isUser],
  );
  const [access, setAccess] = useState<ShareAccessRights>(ShareAccessRights.ReadOnly);
  const [isRefused, setIsRefused] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isHandOut, setIsHandOut] = useState(room.archived || isMember);

  if (!person)
    return (
      <PersonSelector
        title={
          room.archived ? t("Common:RestoreAccess") : t("Common:OrganizationKeyRoomAddMember")
        }
        onChosen={setPerson}
        onClose={onClose}
        // Spec: private-rooms/key-management, "The owner of the room is not offered"
        excludeItems={room.archived ? undefined : [room.ownerId]}
      />
    );

  if (isHandOut)
    return (
      <RestoreAccessDialog
        visible
        onClose={onClose}
        user={person}
        published={published}
        room={room}
      />
    );

  const onConfirm = async () => {
    setIsSending(true);
    setIsRefused(false);
    try {
      await addRecoveryRoomMember(room.roomId, person.id, access);
      setIsHandOut(true);
    } catch (error) {
      const answer = answerOf(error);
      // A member already gets the hand-out of the files they still lack.
      if (answer?.status === 409) setIsHandOut(true);
      else if (answer?.status === 403 && answer.data?.error?.type === NO_KEY_TYPE) setIsRefused(true);
      else toastr.error(error as Error);
    } finally {
      setIsSending(false);
    }
  };

  const selected = roles.find((role) => role.access === access) ?? roles[0];

  return (
    <ModalDialog
      visible
      onClose={() => !isSending && onClose()}
      displayTypeDetailed={KEY_DIALOG_DISPLAY_TYPE}
      autoMaxHeight
      aria-labelledby={titleId}
    >
      <ModalDialog.Header>
        <span id={titleId}>{t("Common:OrganizationKeyRoomAddMember")}</span>
      </ModalDialog.Header>
      <ModalDialog.Body>
        <div className={styles.dialogBody}>
          <Text as="p" dataTestId="organization_key_room_add_text">
            {t("Common:OrganizationKeyRoomAddMemberText", {
              userName: person.displayName,
              roomTitle: room.title,
            })}
          </Text>
          <FieldContainer labelVisible labelText={t("Common:Role")} isVertical>
            <ComboBox
              options={roles.map((role) => ({ key: role.access, label: role.label }))}
              selectedOption={{ key: selected.access, label: selected.label }}
              onSelect={(option) => setAccess(Number(option.key) as ShareAccessRights)}
              scaled
              scaledOptions
              displayArrow
              displaySelectedOption
              ariaLabel={t("Common:Role")}
              dataTestId="organization_key_room_add_role"
            />
          </FieldContainer>
          {isRefused ? (
            <Text
              as="p"
              role="alert"
              className={styles.error}
              dataTestId="organization_key_room_add_refused"
            >
              {t("Common:OrganizationKeyRoomAddMemberRefused", { userName: person.displayName })}
            </Text>
          ) : null}
        </div>
      </ModalDialog.Body>
      <ModalDialog.Footer>
        <Button
          label={t("Common:AddButton")}
          size={ButtonSize.normal}
          scale
          primary
          isLoading={isSending}
          testId="organization_key_room_add_confirm"
          onClick={onConfirm}
        />
        <Button
          label={t("Common:CancelButton")}
          size={ButtonSize.normal}
          scale
          isDisabled={isSending}
          testId="organization_key_room_add_cancel"
          onClick={onClose}
        />
      </ModalDialog.Footer>
    </ModalDialog>
  );
};
