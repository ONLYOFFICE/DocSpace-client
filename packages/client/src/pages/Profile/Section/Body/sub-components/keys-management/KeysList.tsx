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

import React, { useState, useCallback, useEffect, useId } from "react";
import { useTranslation } from "react-i18next";

import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { Badge } from "@onlyoffice/apps-ui-kit/components/badge";
import { IconButton } from "@onlyoffice/apps-ui-kit/components/icon-button";
import { Link, LinkType } from "@onlyoffice/apps-ui-kit/components/link";
import { Loader, LoaderTypes } from "@onlyoffice/apps-ui-kit/components/loader";
import { Tooltip } from "@onlyoffice/apps-ui-kit/components/tooltip";
import PublicRoomBar from "@onlyoffice/apps-ui-kit/components/public-room-bar";
import { useTheme } from "@onlyoffice/apps-ui-kit/context/ThemeContext";

import { getKeyStatusBadgeBackground } from "./keyStatusBadgeColors";
import { getCorrectDate } from "@onlyoffice/apps-ui-kit/utils/date/getCorrectDate";
import { getCookie } from "@onlyoffice/apps-ui-kit/utils/cookie";
import { LANGUAGE } from "@onlyoffice/apps-ui-kit/constants";
import TrashReactSvgUrl from "PUBLIC_DIR/images/icons/16/trash.react.svg?url";
import DownloadReactSvgUrl from "PUBLIC_DIR/images/icons/16/download.react.svg?url";
import PencilReactSvgUrl from "PUBLIC_DIR/images/pencil.react.svg?url";
import NoKeyLightIcon from "PUBLIC_DIR/images/emptyview/empty.private.room.light.svg";
import NoKeyDarkIcon from "PUBLIC_DIR/images/emptyview/empty.private.room.dark.svg";

import { getPublicKeyFingerprint } from "@docspace/shared/services/encryption/identity";
import { splitFingerprint } from "@docspace/shared/services/encryption/fingerprint";
import { activateAsButton } from "@docspace/shared/dialogs/key-dialog-keys";
import { selectUserKey } from "@docspace/shared/services/encryption/select-user-key";
import type { TEncryptionKeyPair } from "@docspace/shared/api/privacy/types";

import styles from "./KeysManagement.module.scss";

// Lines of four groups, each of two halves, so a narrow screen breaks a
// line between its halves and never elsewhere.
const fingerprintLines = (groups: string[]) => {
  const halves: string[][] = [];
  for (let i = 0; i < groups.length; i += 2) halves.push(groups.slice(i, i + 2));
  const lines: string[][][] = [];
  for (let i = 0; i < halves.length; i += 2) lines.push(halves.slice(i, i + 2));
  return lines;
};

type KeyItemProps = {
  keyData: TEncryptionKeyPair;
  onDelete: (keyData: TEncryptionKeyPair) => void;
  onExport: (keyData: TEncryptionKeyPair) => void;
  onRotate: (keyData: TEncryptionKeyPair) => void;
  isDeleting: boolean;
  deletingKeyId: string | null;
};

const KeyItem: React.FC<KeyItemProps> = ({
  keyData,
  onDelete,
  onExport,
  onRotate,
  isDeleting,
  deletingKeyId,
}) => {
  const { t } = useTranslation(["Common"]);
  const [fingerprint, setFingerprint] = useState<string>("");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsId = useId();
  const fingerprintHintId = useId();
  const exportHintId = useId();

  useEffect(() => {
    const loadFingerprint = async () => {
      try {
        const fp = await getPublicKeyFingerprint(keyData.publicKey);
        setFingerprint(fp);
      } catch (error) {
        console.error("Failed to get fingerprint:", error);
        setFingerprint("...");
      }
    };
    loadFingerprint();
  }, [keyData.publicKey]);

  const handleDelete = useCallback(() => {
    onDelete(keyData);
  }, [onDelete, keyData]);

  const handleExport = useCallback(() => {
    onExport(keyData);
  }, [onExport, keyData]);

  const handleRotate = useCallback(() => {
    onRotate(keyData);
  }, [onRotate, keyData]);

  const isCurrentlyDeleting = isDeleting && deletingKeyId === keyData.id;
  const locale = getCookie(LANGUAGE) || "";
  const createdDate = keyData.date
    ? getCorrectDate(locale, keyData.date)
    : null;

  return (
    <div className={styles.keyItem}>
      <div className={styles.keyItemContent}>
        <div className={styles.detailsGrid} data-testid="key_details">
          {/* Spec: private-rooms/key-management, "Key actions stand in the row of the creation date" */}
          <Text
            fontSize="13px"
            lineHeight="20px"
            className={styles.detailsLabel}
          >
            {createdDate ? t("Common:KeyCreatedOn") : null}
          </Text>
          <div className={styles.statusRow}>
            <Text fontSize="13px" lineHeight="20px">
              {createdDate}
            </Text>
            <div className={styles.keyItemActions} data-testid="key_actions">
              <IconButton
                className={styles.actionButton}
                color="--profile-icon-fill"
                iconName={PencilReactSvgUrl}
                size={16}
                onClick={handleRotate}
                isDisabled={isDeleting}
                title={t("Common:ChangePassphrase")}
                role="button"
                ariaLabel={t("Common:ChangePassphrase")}
                tabIndex={isDeleting ? -1 : 0}
                onKeyDown={activateAsButton}
              />
              <IconButton
                className={styles.actionButton}
                color="--profile-icon-fill"
                iconName={DownloadReactSvgUrl}
                size={16}
                onClick={handleExport}
                isDisabled={isDeleting}
                data-tooltip-id={exportHintId}
                data-tooltip-content={t("Common:ExportKeyHint")}
                role="button"
                ariaLabel={t("Common:ExportKey")}
                tabIndex={isDeleting ? -1 : 0}
                onKeyDown={activateAsButton}
              />
              <IconButton
                className={styles.actionButton}
                color="--profile-icon-fill"
                iconName={TrashReactSvgUrl}
                size={16}
                onClick={handleDelete}
                isDisabled={isDeleting}
                title={t("Common:DeleteKeyAction")}
                role="button"
                ariaLabel={t("Common:DeleteKeyAction")}
                tabIndex={isDeleting ? -1 : 0}
                onKeyDown={activateAsButton}
              />
              <Tooltip id={exportHintId} maxWidth="280px" />
            </div>
          </div>
          <Text
            fontSize="13px"
            lineHeight="20px"
            className={styles.detailsLabel}
          >
            {t("Common:KeyFingerprint")}
          </Text>
          <div className={styles.fingerprintCell}>
            <Text
              fontSize="13px"
              className={`${styles.monoValue} ${styles.fingerprintValue}`}
              aria-describedby={fingerprintHintId}
              data-testid="key_fingerprint"
            >
              {fingerprint ? (
                // A selection copies the groups on one line, whatever the layout.
                <span
                  onCopy={(event) => {
                    event.clipboardData.setData(
                      "text/plain",
                      splitFingerprint(fingerprint).join(" "),
                    );
                    event.preventDefault();
                  }}
                >
                  {fingerprintLines(splitFingerprint(fingerprint)).map(
                    (line, lineIndex) => (
                      <React.Fragment key={lineIndex}>
                        {lineIndex > 0 ? " " : null}
                        <span className={styles.fingerprintLine}>
                          {line.map((half, halfIndex) => (
                            <React.Fragment key={halfIndex}>
                              {halfIndex > 0 ? " " : null}
                              <span className={styles.fingerprintHalf}>
                                {half.map((group, index) => (
                                  <React.Fragment key={`${index}-${group}`}>
                                    {index > 0 ? " " : null}
                                    <span
                                      className={styles.fingerprintGroup}
                                      data-testid="key_fingerprint_group"
                                    >
                                      {group}
                                    </span>
                                  </React.Fragment>
                                ))}
                              </span>
                            </React.Fragment>
                          ))}
                        </span>
                      </React.Fragment>
                    ),
                  )}
                </span>
              ) : (
                "..."
              )}
            </Text>
            <Text
              id={fingerprintHintId}
              fontSize="12px"
              className={styles.fingerprintHint}
            >
              {t("Common:KeyFingerprintHint")}
            </Text>
          </div>
          <div className={styles.detailsToggleRow}>
            <Link
              type={LinkType.action}
              fontSize="13px"
              fontWeight={600}
              isHovered
              onClick={() => setDetailsOpen((open) => !open)}
              tabIndex={isDeleting ? -1 : undefined}
              aria-expanded={detailsOpen}
              aria-controls={detailsId}
              dataTestId="key_details_toggle"
            >
              {detailsOpen ? t("Common:HideDetails") : t("Common:Details")}
            </Link>
          </div>
          <div
            id={detailsId}
            className={styles.detailsMore}
            hidden={!detailsOpen}
            data-testid="key_details_more"
          >
            {keyData.id ? (
              <>
                <Text fontSize="13px" className={styles.detailsLabel}>
                  {t("Common:KeyId")}
                </Text>
                <Text fontSize="13px" className={styles.monoValue}>
                  {keyData.id}
                </Text>
              </>
            ) : null}
            <Text fontSize="13px" className={styles.detailsLabel}>
              {t("Common:Algorithm")}
            </Text>
            <Text fontSize="13px">X25519</Text>
          </div>
        </div>
      </div>
      {isCurrentlyDeleting && (
        <div className={styles.keyItemOverlay}>
          <Text fontSize="13px">{t("Common:Deleting")}...</Text>
        </div>
      )}
    </div>
  );
};

type KeysListProps = {
  /** The user's keys; `null` while the list is not known. */
  keys: TEncryptionKeyPair[] | null;
  onDelete: (keyData: TEncryptionKeyPair) => void;
  onExport: (keyData: TEncryptionKeyPair) => void;
  onRotate: (keyData: TEncryptionKeyPair) => void;
  isDeleting: boolean;
  deletingKeyId: string | null;
  /** Whether the key is locked; left out while that is not to be shown. */
  keyState?: "locked" | "unlocked";
  /** The create and import actions of a user without a key. */
  noKeyActions?: React.ReactNode;
  /** The unlock action of a locked key, shown under the key. */
  unlockAction?: React.ReactNode;
};

const NOTE_STYLE = {
  "--public-room-bar-top-margin": "0",
  "--public-room-bar-bottom-margin": "0",
} as React.CSSProperties;

export const KeysList: React.FC<KeysListProps> = ({
  keys,
  onDelete,
  onExport,
  onRotate,
  isDeleting,
  deletingKeyId,
  keyState,
  noKeyActions,
  unlockAction,
}) => {
  const { t } = useTranslation(["Common"]);
  const { isBase } = useTheme();
  // Spec: private-rooms/encryption-core, "One selected key per user".
  const key = selectUserKey(keys);

  // Spec: private-rooms/key-management, "An unknown key list is not shown as no key"
  if (keys === null) {
    return (
      <div
        className={styles.noKeys}
        data-testid="keys_list_loading"
        aria-busy="true"
      >
        <Loader type={LoaderTypes.track} size="24px" />
      </div>
    );
  }

  if (!key) {
    return (
      // Spec: private-rooms/key-management, "Keys management invites a user without a key to create one"
      <div className={styles.keysList}>
        <div className={styles.keysListHeading}>
          <Text fontSize="16px" fontWeight={700} lineHeight="22px">
            {t("Common:EncryptionKeys")}
          </Text>
          <Badge
            label={t("Common:NoKey")}
            backgroundColor={getKeyStatusBadgeBackground("noKey", isBase)}
            maxWidth="none"
            noHover
          />
        </div>
        <div className={styles.noKeyBlock} data-testid="keys_no_key_block">
          <span className={styles.noKeyArt} aria-hidden="true">
            {isBase ? <NoKeyLightIcon /> : <NoKeyDarkIcon />}
          </span>
          <div className={styles.noKeyBody}>
            <Text fontSize="16px" fontWeight={700} lineHeight="22px">
              {t("Common:KeysNoKeyTitle")}
            </Text>
            <Text fontSize="13px" className={styles.settingHint} as="p">
              {t("Common:NoEncryptionKey")}
            </Text>
            <div className={styles.noKeyActions}>{noKeyActions}</div>
          </div>
        </div>
        <PublicRoomBar
          barIsVisible
          hideHeader
          headerText=""
          bodyText={t("Common:KeysNoKeyInviteNote")}
          dataTestId="keys_no_key_note"
          style={NOTE_STYLE}
        />
      </div>
    );
  }

  return (
    <div className={styles.keysList}>
      <div className={styles.keysListHeading}>
        <Text fontSize="16px" fontWeight={700} lineHeight="22px">
          {t("Common:EncryptionKeyTitle")}
        </Text>
        {/* Spec: private-rooms/key-management, "Keys management shows whether the key is locked" */}
        {keyState ? (
          <span data-testid="key_lock_state">
            <Badge
              label={
                keyState === "locked"
                  ? t("Common:KeyLocked")
                  : t("Common:KeyUnlocked")
              }
              backgroundColor={getKeyStatusBadgeBackground(keyState, isBase)}
              maxWidth="none"
              noHover
            />
          </span>
        ) : null}
      </div>
      <div className={styles.keysListItems}>
        <KeyItem
          keyData={key}
          onDelete={onDelete}
          onExport={onExport}
          onRotate={onRotate}
          isDeleting={isDeleting}
          deletingKeyId={deletingKeyId}
        />
      </div>
      {/* Spec: private-rooms/key-management, "Keys management offers to unlock a locked key" */}
      {keyState === "locked" && unlockAction ? (
        <div className={styles.unlockAction}>
          {unlockAction}
          <Text
            as="p"
            className={styles.keyStateNote}
            dataTestId="key_locked_note"
          >
            {t("Common:KeyUnlockNote")}
          </Text>
        </div>
      ) : null}
    </div>
  );
};
