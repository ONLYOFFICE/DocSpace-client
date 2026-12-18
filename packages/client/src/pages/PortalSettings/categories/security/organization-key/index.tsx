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
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";

import { FingerprintGroups } from "SRC_DIR/pages/Profile/Section/Body/sub-components/keys-management/FingerprintGroups";
import { useStores } from "SRC_DIR/store/useStore";

import styles from "./OrganizationKey.module.scss";
import { OrganizationKeyAdmins } from "./OrganizationKeyAdmins";
import { OrganizationKeyCheck } from "./OrganizationKeyCheck";
import { OrganizationKeyCreatePanel } from "./OrganizationKeyCreatePanel";
import { OrganizationKeyRooms } from "./OrganizationKeyRooms";

const OrganizationKey = () => {
  const { t } = useTranslation(["Common"]);
  const { filesSettingsStore, userStore } = useStores();
  const { activeRecoveryKey } = filesSettingsStore;
  const fingerprint = activeRecoveryKey?.fingerprint;
  // The mark sits in the key when there is one, at the top of the settings otherwise.
  const isRecoveryAdmin =
    !!filesSettingsStore.isRecoveryAdmin ||
    !!filesSettingsStore.recoveryKey?.isRecoveryAdmin;
  const isOwner = !!userStore.user?.isOwner;
  // Spec: private-rooms/key-management, "The organization key is created in three steps with the caller's password"
  const canManage = isOwner || isRecoveryAdmin;
  const [panel, setPanel] = useState<"create" | "replace" | null>(null);

  return (
    <div className={styles.container} data-testid="organization_key_tab">
      <Text as="p">{t("Common:OrganizationKeyDescription")}</Text>
      {fingerprint ? (
        <div>
          <Text fontSize="13px" lineHeight="20px">
            {t("Common:RecoveryKeyFingerprint")}
          </Text>
          <Text
            fontSize="13px"
            className={styles.fingerprint}
            dataTestId="organization_key_fingerprint"
          >
            <FingerprintGroups fingerprint={fingerprint} />
          </Text>
        </div>
      ) : canManage ? (
        <Button
          primary
          size={ButtonSize.small}
          label={t("Common:OrganizationKeyCreate")}
          testId="organization_key_create"
          scale={false}
          onClick={() => setPanel("create")}
        />
      ) : null}
      {activeRecoveryKey && canManage ? (
        <OrganizationKeyCheck published={activeRecoveryKey} />
      ) : null}
      {canManage ? <OrganizationKeyAdmins hasKey={!!activeRecoveryKey} /> : null}
      {activeRecoveryKey && canManage ? (
        <div>
          <Text as="p">{t("Common:OrganizationKeyReplaceText")}</Text>
          <Button
            size={ButtonSize.small}
            label={t("Common:OrganizationKeyReplace")}
            testId="organization_key_replace"
            scale={false}
            onClick={() => setPanel("replace")}
          />
        </div>
      ) : null}
      {activeRecoveryKey && canManage ? <OrganizationKeyRooms /> : null}
      {panel ? (
        <OrganizationKeyCreatePanel mode={panel} onClose={() => setPanel(null)} />
      ) : null}
    </div>
  );
};

export default observer(OrganizationKey);
