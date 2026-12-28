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

import { useTranslation } from "react-i18next";
import { observer } from "mobx-react";

import {
  deleteFormerRecoveryKeyWraps,
  deleteRecoveryKey,
  disableRecoveryKey,
  enableRecoveryKey,
} from "@docspace/shared/api/privacy";
import { answerOf, passwordRefusalOf } from "@docspace/shared/services/encryption/recovery-key-errors";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { getCorrectDate } from "@onlyoffice/apps-ui-kit/utils/date/getCorrectDate";

import { useStores } from "SRC_DIR/store/useStore";

import { CallerPasswordDialog } from "./OrganizationKeyCommon";

export type TKeyStateAction = "disable" | "enable" | "delete" | "deleteFormer";

/** In seconds, for a server that does not name its own in the files settings. */
const DEFAULT_DELETION_DELAY = 7 * 24 * 60 * 60;

// Spec: private-rooms/key-management, "A recovery administrator disables the organization key"
// Spec: private-rooms/key-management, "The portal owner enables or deletes a disabled key"
// Spec: private-rooms/key-management, "The portal owner deletes the entries of the former key"
export const OrganizationKeyStateDialog = observer(({
  action,
  keyId,
  formerKeyFiles,
  uncheckedFiles,
  isUnchecked,
  onTooLate,
  onClose,
}: {
  action: TKeyStateAction;
  keyId: string;
  /** The files with an entry for the former key only. */
  formerKeyFiles?: number;
  /** The files whose entry for the current key was not checked. */
  uncheckedFiles?: number;
  /** No full check of the current key was recorded. */
  isUnchecked?: boolean;
  /** The key cannot be enabled any more, whatever the clock of the device says. */
  onTooLate: () => void;
  onClose: () => void;
}) => {
  const { t, i18n } = useTranslation(["Common"]);
  const { filesSettingsStore } = useStores();

  const deletionDelay = filesSettingsStore.recoveryKey?.deletionDelay ?? DEFAULT_DELETION_DELAY;

  const texts = {
    disable: {
      title: t("Common:OrganizationKeyDisable"),
      text: t("Common:OrganizationKeyDisableText", {
        date: getCorrectDate(i18n.language, new Date(Date.now() + deletionDelay * 1000).toISOString()),
      }),
    },
    enable: {
      title: t("Common:OrganizationKeyEnable"),
      text: t("Common:OrganizationKeyEnableText"),
    },
    delete: {
      title: t("Common:OrganizationKeyDeleteNow"),
      text: t("Common:OrganizationKeyDeleteNowText"),
    },
    deleteFormer: {
      title: t("Common:OrganizationKeyFormerDelete"),
      text: t("Common:OrganizationKeyFormerDeleteText"),
    },
  }[action];

  return (
    <CallerPasswordDialog
      title={texts.title}
      text={texts.text}
      label={t("Common:Password")}
      submitLabel={action === "deleteFormer" ? t("Common:Delete") : texts.title}
      testIds={{
        dialog: "organization_key_state_dialog",
        field: "organization_key_state_password",
        submit: "organization_key_state_confirm",
        cancel: "organization_key_state_cancel",
      }}
      onSubmit={async (passwordHash) => {
        try {
          if (action === "disable") await disableRecoveryKey(keyId, passwordHash);
          else if (action === "enable") await enableRecoveryKey(keyId, passwordHash);
          else if (action === "delete") await deleteRecoveryKey(keyId, passwordHash);
          else await deleteFormerRecoveryKeyWraps(keyId, passwordHash);
          await filesSettingsStore.refreshRecoveryKey();
        } catch (error) {
          const refusal = passwordRefusalOf(error);
          if (refusal) return refusal;
          // An answer that got lost may have changed the key all the same.
          await filesSettingsStore.refreshRecoveryKey();
          const status = answerOf(error)?.status;
          const key = filesSettingsStore.recoveryKey;
          if (status !== 409 && status !== 404) {
            toastr.error(error as Error);
          } else if (action === "enable" && key?.id === keyId && key.state === "disabled") {
            onTooLate();
          } else {
            toastr.error(t("Common:OrganizationKeyStateChanged"));
          }
        }
        onClose();
        return null;
      }}
      onClose={onClose}
    >
      {action === "disable" ? (
        <Text as="p">{t("Common:OrganizationKeyDisableLimits")}</Text>
      ) : null}
      {action === "deleteFormer" && formerKeyFiles ? (
        <Text as="p" dataTestId="organization_key_former_delete_left">
          {t("Common:OrganizationKeyFormerDeleteLeft", { count: formerKeyFiles })}
        </Text>
      ) : null}
      {action === "deleteFormer" && isUnchecked ? (
        <Text as="p">{t("Common:OrganizationKeyFormerDeleteUnchecked")}</Text>
      ) : null}
      {action === "deleteFormer" && uncheckedFiles ? (
        <Text as="p" dataTestId="organization_key_former_delete_unchecked">
          {t("Common:OrganizationKeyFormerDeleteUncheckedFiles", { count: uncheckedFiles })}
        </Text>
      ) : null}
    </CallerPasswordDialog>
  );
});
