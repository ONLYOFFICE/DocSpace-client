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

import React, { useRef } from "react";
import { inject, observer } from "mobx-react";

import { unlinkTfaApp } from "@docspace/shared/api/settings";

import {
  ChangeEmailDialog,
  ChangePasswordDialog,
  ChangePortalOwnerDialog,
  DeleteSelfProfileDialog,
  DeleteProfileEverDialog,
  ChangeUserStatusDialog,
  SendInviteDialog,
  ChangeNameDialog,
  ResetApplicationDialog,
  DataReassignmentDialog,
  DeleteGroupDialog,
  RemoveGuestDialog,
  RestoreAccessDialog,
} from "SRC_DIR/components/dialogs";

const Dialogs = ({
  changeOwner,
  deleteSelfProfile,
  deleteProfileEver,
  data,
  closeDialogs,
  changeUserStatusDialogVisible,

  sendInviteDialogVisible,
  resetAuthDialogVisible,

  changeEmailVisible,

  changePasswordVisible,
  setChangePasswordVisible,

  changeNameVisible,
  setChangeNameVisible,

  profile,

  dataReassignmentDialogVisible,
  deleteGroupDialogVisible,
  removeGuestDialogVisible,
  restoreAccessDialogVisible,
  activeRecoveryKey,
}) => {
  // A recovery that was opened keeps its key, so that it can say how it ended when the key is disabled.
  const restoreKey = useRef(null);
  if (!restoreAccessDialogVisible) restoreKey.current = null;
  else if (!restoreKey.current) restoreKey.current = activeRecoveryKey;

  return (
    <>
      {changeEmailVisible ? (
        <ChangeEmailDialog
          visible={changeEmailVisible}
          onClose={closeDialogs}
          user={data}
          fromList
        />
      ) : null}
      {changePasswordVisible ? (
        <ChangePasswordDialog
          visible={changePasswordVisible}
          onClose={() => setChangePasswordVisible(false)}
          email={data.email}
        />
      ) : null}
      {changeOwner ? (
        <ChangePortalOwnerDialog visible={changeOwner} onClose={closeDialogs} />
      ) : null}
      {deleteSelfProfile ? (
        <DeleteSelfProfileDialog
          visible={deleteSelfProfile}
          onClose={closeDialogs}
          email={data.email}
        />
      ) : null}
      {deleteProfileEver ? (
        <DeleteProfileEverDialog
          visible={deleteProfileEver}
          onClose={closeDialogs}
          users={data}
        />
      ) : null}

      {changeUserStatusDialogVisible ? (
        <ChangeUserStatusDialog
          visible={changeUserStatusDialogVisible}
          onClose={closeDialogs}
          {...data}
        />
      ) : null}
      {sendInviteDialogVisible ? (
        <SendInviteDialog
          visible={sendInviteDialogVisible}
          onClose={closeDialogs}
        />
      ) : null}

      {changeNameVisible ? (
        <ChangeNameDialog
          visible={changeNameVisible}
          onClose={() => setChangeNameVisible(false)}
          profile={profile}
          fromList
        />
      ) : null}

      {resetAuthDialogVisible ? (
        <ResetApplicationDialog
          visible={resetAuthDialogVisible}
          onClose={closeDialogs}
          resetTfaApp={unlinkTfaApp}
          id={data}
        />
      ) : null}

      {dataReassignmentDialogVisible ? (
        <DataReassignmentDialog
          visible={dataReassignmentDialogVisible}
          data={data}
        />
      ) : null}

      {deleteGroupDialogVisible ? (
        <DeleteGroupDialog
          visible={deleteGroupDialogVisible}
          onClose={closeDialogs}
        />
      ) : null}

      {removeGuestDialogVisible ? (
        <RemoveGuestDialog
          visible={removeGuestDialogVisible}
          onClose={closeDialogs}
        />
      ) : null}

      {restoreAccessDialogVisible && restoreKey.current ? (
        <RestoreAccessDialog
          visible={restoreAccessDialogVisible}
          onClose={closeDialogs}
          user={data}
          published={restoreKey.current}
        />
      ) : null}
    </>
  );
};

export default inject(({ peopleStore, userStore, filesSettingsStore }) => {
  const {
    changeOwner,
    deleteSelfProfile,
    deleteProfileEver,
    data,
    closeDialogs,
    changeEmailVisible,

    guestDialogVisible,
    changeUserStatusDialogVisible,
    disableDialogVisible,
    sendInviteDialogVisible,
    resetAuthDialogVisible,
    dataReassignmentDialogVisible,
    deleteGroupDialogVisible,

    removeGuestDialogVisible,
    restoreAccessDialogVisible,
  } = peopleStore.dialogStore;

  const { user: profile } = userStore;

  const {
    changeNameVisible,
    changePasswordVisible,
    setChangePasswordVisible,
    setChangeNameVisible,
  } = peopleStore.targetUserStore;

  return {
    changeOwner,
    deleteSelfProfile,
    deleteProfileEver,
    data,
    closeDialogs,

    guestDialogVisible,
    changeUserStatusDialogVisible,
    disableDialogVisible,
    sendInviteDialogVisible,
    resetAuthDialogVisible,

    changeEmailVisible,

    changePasswordVisible,
    setChangePasswordVisible,

    changeNameVisible,
    setChangeNameVisible,

    profile,

    dataReassignmentDialogVisible,
    deleteGroupDialogVisible,
    removeGuestDialogVisible,
    restoreAccessDialogVisible,
    activeRecoveryKey: filesSettingsStore.activeRecoveryKey,
  };
})(observer(Dialogs));
