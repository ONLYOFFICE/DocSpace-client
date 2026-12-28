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

import { KeyWarningBar } from "@docspace/shared/dialogs/key-warning-bar";
import { Badge } from "@onlyoffice/apps-ui-kit/components/badge";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { HelpButton } from "@onlyoffice/apps-ui-kit/components/help-button";
import { Link, LinkTarget } from "@onlyoffice/apps-ui-kit/components/link";
import PublicRoomBar from "@onlyoffice/apps-ui-kit/components/public-room-bar";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { useTheme } from "@onlyoffice/apps-ui-kit/context/ThemeContext";
import { getCorrectDate } from "@onlyoffice/apps-ui-kit/utils/date/getCorrectDate";

import StyledSettingsSeparator from "SRC_DIR/pages/PortalSettings/StyledSettingsSeparator";
import { FingerprintGroups } from "SRC_DIR/pages/Profile/Section/Body/sub-components/keys-management/FingerprintGroups";
import keyStyles from "SRC_DIR/pages/Profile/Section/Body/sub-components/keys-management/KeysManagement.module.scss";
import { getKeyStatusBadgeBackground } from "SRC_DIR/pages/Profile/Section/Body/sub-components/keys-management/keyStatusBadgeColors";
import { useStores } from "SRC_DIR/store/useStore";

import styles from "./OrganizationKey.module.scss";
import { OrganizationKeyAdmins } from "./OrganizationKeyAdmins";
import { OrganizationKeyChange } from "./OrganizationKeyChange";
import { OrganizationKeyCheck } from "./OrganizationKeyCheck";
import { useHeldWhileOpen } from "./OrganizationKeyCommon";
import { OrganizationKeyCreatePanel } from "./OrganizationKeyCreatePanel";
import { OrganizationKeyDisabled } from "./OrganizationKeyDisabled";
import { OrganizationKeyIssued } from "./OrganizationKeyIssued";
import { OrganizationKeyRooms } from "./OrganizationKeyRooms";
import { OrganizationKeyStateDialog, type TKeyStateAction } from "./OrganizationKeyStateDialog";
import { isRecoveryAdminOf } from "./useOrganizationKeyTab";

const OrganizationKey = () => {
  const { t, i18n } = useTranslation(["Common"]);
  const { isBase } = useTheme();
  const { filesSettingsStore, settingsStore, userStore } = useStores();
  const { activeRecoveryKey, disabledRecoveryKey, recoveryKey } = filesSettingsStore;
  const fingerprint = (activeRecoveryKey ?? disabledRecoveryKey)?.fingerprint;
  const hasKey = !!fingerprint || filesSettingsStore.isRecoveryKeyPending;
  const isRecoveryAdmin = isRecoveryAdminOf(filesSettingsStore);
  const isOwner = !!userStore.user?.isOwner;
  // Spec: private-rooms/key-management, "The organization key is created in three steps with the caller's password"
  const canManage = isOwner || isRecoveryAdmin;
  const [panel, setPanel] = useState<"create" | "replace" | null>(null);
  const [change, setChange] = useState<{ action: TKeyStateAction; keyId: string } | null>(null);
  const [tooLateFor, setTooLateFor] = useState<string | null>(null);
  // Of the key they were counted for: a number from before a change says nothing after it.
  const [left, setLeft] = useState<{ keyId: string; files?: number; unchecked?: number } | null>(null);
  const [check, setCheck] = useState<{ keyId: string; verifiedOn?: string } | null>(null);
  const { files, unchecked } = (left?.keyId === activeRecoveryKey?.id && left) || {};
  const isCheckRead = !!check && check.keyId === activeRecoveryKey?.id;
  const formerKey = canManage ? recoveryKey?.formerKey : undefined;
  // Spec: private-rooms/key-management, "Dialog open while the key is disabled"
  const managedKey = canManage ? activeRecoveryKey : null;
  const formerKeys = recoveryKey?.formerKeys;
  const [roomsKey, setIsRoomsOpen] = useHeldWhileOpen(managedKey);
  const [issued, setIsIssuedOpen] = useHeldWhileOpen(
    managedKey && formerKeys?.length ? { published: managedKey, formerKeys } : null,
  );
  const [unfinished, setIsCarryOpen] = useHeldWhileOpen(
    managedKey && formerKey ? { formerKey, currentKey: managedKey } : null,
  );

  return (
    <div className={styles.tab} data-testid="organization_key_tab">
      <section className={`${styles.section} ${styles.keySection}`}>
        <Text className={styles.description} lineHeight="20px">
          {t("Common:OrganizationKeyDescription")}
        </Text>
        {settingsStore.organizationKeyHelpUrl ? (
          <Link
            dataTestId="organization_key_learn_more"
            color={settingsStore.currentColorScheme?.main?.accent ?? undefined}
            target={LinkTarget.blank}
            isHovered
            href={settingsStore.organizationKeyHelpUrl}
          >
            {t("Common:LearnMore")}
          </Link>
        ) : null}
        {/* Spec: private-rooms/key-management, "The tab says whose password confirms a change of the key" */}
        {canManage && (userStore.user?.isSSO || userStore.user?.isLDAP) ? (
          <PublicRoomBar
            className={styles.note}
            barIsVisible
            hideHeader
            headerText=""
            bodyText={t("Common:OrganizationKeyNoPassword")}
            dataTestId="organization_key_no_password"
          />
        ) : null}
        {/* Spec: private-rooms/key-management, "The tab of the organization key follows the look of the key screens" */}
        {fingerprint ? (
          <div className={styles.keyHeading}>
            <Text fontSize="16px" fontWeight={700} lineHeight="22px">
              {t("Common:RecoveryKeyBlockTitle")}
            </Text>
            <Badge
              label={activeRecoveryKey ? t("Common:Enabled") : t("Common:Disabled")}
              backgroundColor={getKeyStatusBadgeBackground(
                activeRecoveryKey ? "unlocked" : "locked",
                isBase,
              )}
              dataTestId="organization_key_state"
              maxWidth="none"
              noHover
            />
          </div>
        ) : null}
        {disabledRecoveryKey && recoveryKey && canManage ? (
          <OrganizationKeyDisabled
            recoveryKey={recoveryKey}
            isOwner={isOwner}
            isTooLate={tooLateFor === recoveryKey.id}
            onAction={(action) => setChange({ action, keyId: recoveryKey.id })}
          />
        ) : null}
        {fingerprint ? (
          <div className={keyStyles.keyItem} data-testid="organization_key_card">
            <div className={keyStyles.detailsGrid}>
              {recoveryKey?.createdOn ? (
                <>
                  <Text fontSize="13px" lineHeight="20px" className={keyStyles.detailsLabel}>
                    {t("Common:KeyCreatedOn")}
                  </Text>
                  <Text fontSize="13px" lineHeight="20px" dataTestId="recovery_key_created_on">
                    {getCorrectDate(i18n.language, recoveryKey.createdOn)}
                  </Text>
                </>
              ) : null}
              <Text fontSize="13px" lineHeight="20px" className={keyStyles.detailsLabel}>
                {t("Common:RecoveryKeyFingerprint")}
              </Text>
              <Text
                className={`${keyStyles.monoValue} ${keyStyles.fingerprintValue}`}
                dataTestId="organization_key_fingerprint"
              >
                <FingerprintGroups fingerprint={fingerprint} />
              </Text>
            </div>
          </div>
        ) : null}
        {activeRecoveryKey ? (
          <Text fontSize="13px" lineHeight="20px" className={styles.secondary}>
            {t("Common:OrganizationKeyBackupText")}
          </Text>
        ) : null}
        {unfinished && userStore.user ? (
          <OrganizationKeyChange
            formerKey={unfinished.formerKey}
            currentKey={unfinished.currentKey}
            userId={userStore.user.id}
            files={files}
            isOwner={isOwner}
            canDelete={files !== undefined && isCheckRead}
            onDelete={() => setChange({ action: "deleteFormer", keyId: unfinished.formerKey.id })}
            onOpenChange={setIsCarryOpen}
          />
        ) : null}
        {!hasKey && canManage ? (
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
          <OrganizationKeyCheck
            published={activeRecoveryKey}
            phraseConfirmedOn={recoveryKey?.phraseConfirmedOn}
            onChecked={(phraseConfirmedOn) => {
              const key = filesSettingsStore.recoveryKey;
              if (key?.id !== activeRecoveryKey.id) return;
              filesSettingsStore.setRecoveryKey({ ...key, phraseConfirmedOn });
            }}
          >
            {formerKey ? null : (
              <>
                <Button
                  size={ButtonSize.small}
                  label={t("Common:OrganizationKeyReplace")}
                  testId="organization_key_replace"
                  scale={false}
                  onClick={() => setPanel("replace")}
                />
                <HelpButton
                  id="organization_key_replace_help"
                  tooltipContent={
                    <Text fontSize="12px">{t("Common:OrganizationKeyReplaceText")}</Text>
                  }
                />
              </>
            )}
          </OrganizationKeyCheck>
        ) : null}
        {activeRecoveryKey && canManage && !formerKey ? (
          <KeyWarningBar
            danger
            title={t("Common:OrganizationKeyDisable")}
            text={t("Common:OrganizationKeyDisableLimits")}
            action={
              <Button
                size={ButtonSize.small}
                label={t("Common:OrganizationKeyDisable")}
                testId="organization_key_disable"
                scale={false}
                onClick={() => setChange({ action: "disable", keyId: activeRecoveryKey.id })}
              />
            }
            dataTestId="organization_key_danger"
          />
        ) : null}
      </section>
      {canManage ? (
        <>
          <StyledSettingsSeparator />
          <OrganizationKeyAdmins hasKey={hasKey} />
        </>
      ) : null}
      {roomsKey ? (
        <OrganizationKeyRooms
          key={roomsKey.id}
          published={roomsKey}
          onCoverage={(read) =>
            setLeft({
              keyId: roomsKey.id,
              files: read?.formerKeyFiles,
              unchecked: read?.uncheckedFiles,
            })
          }
          onVerifiedOn={(verifiedOn) => setCheck({ keyId: roomsKey.id, verifiedOn })}
          onOpenChange={setIsRoomsOpen}
        />
      ) : null}
      {issued ? (
        <OrganizationKeyIssued
          key={`issued-${issued.published.id}`}
          published={issued.published}
          isPhraseKnown={issued.formerKeys.some((former) => former.phraseMayBeKnown)}
          onOpenChange={setIsIssuedOpen}
        />
      ) : null}
      {panel ? (
        <OrganizationKeyCreatePanel mode={panel} onClose={() => setPanel(null)} />
      ) : null}
      {change ? (
        <OrganizationKeyStateDialog
          {...change}
          formerKeyFiles={files}
          uncheckedFiles={unchecked}
          isUnchecked={isCheckRead && !check.verifiedOn}
          onTooLate={() => setTooLateFor(change.keyId)}
          onClose={() => setChange(null)}
        />
      ) : null}
    </div>
  );
};

export default observer(OrganizationKey);
