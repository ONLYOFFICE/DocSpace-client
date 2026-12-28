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

import classNames from "classnames";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { getFormerRecoveryKeyUsers } from "@docspace/shared/api/privacy";
import type { TFormerRecoveryKeyUsers } from "@docspace/shared/api/privacy/types";
import type { PublishedRecoveryKey } from "@docspace/shared/services/encryption/recovery-key";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { Encoder } from "@onlyoffice/apps-ui-kit/utils/encoder";

import RestoreAccessDialog from "SRC_DIR/components/dialogs/RestoreAccessDialog";
import StyledSettingsSeparator from "SRC_DIR/pages/PortalSettings/StyledSettingsSeparator";

import styles from "./OrganizationKey.module.scss";
import { PersonCell, usePeople, useReportOpen } from "./OrganizationKeyCommon";

type TPage = TFormerRecoveryKeyUsers;

// Spec: private-rooms/key-management, "The tab names the people whose returned files rest on a former key"
export const OrganizationKeyIssued = ({
  published,
  isPhraseKnown,
  onOpenChange,
}: {
  published: PublishedRecoveryKey;
  /** The words of a former key may be known to others. */
  isPhraseKnown: boolean;
  /** Takes whether the recovery is open. */
  onOpenChange?: (isOpen: boolean) => void;
}) => {
  const { t } = useTranslation(["Common"]);
  const [people, loadPeople, loadPerson] = usePeople();
  const [page, setPage] = useState<TPage | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [restoreFor, setRestoreFor] = useState<{ id: string; displayName: string } | null>(null);
  useReportOpen(!!restoreFor, onOpenChange);
  const latestPress = useRef(0);
  const unmounted = useRef(false);

  /** Reads the page after `shown`, or the first one again. */
  const load = useCallback(
    async (shown: TPage["users"] = []) => {
      setIsLoading(true);
      try {
        const read = await getFormerRecoveryKeyUsers(shown[shown.length - 1]?.userId);
        if (unmounted.current) return;
        setPage({ users: [...shown, ...read.users], hasMore: read.hasMore });
        loadPeople(read.users.map((user) => user.userId));
      } catch (error) {
        if (!unmounted.current) toastr.error(error as Error);
      } finally {
        setIsLoading(false);
      }
    },
    [loadPeople],
  );

  useEffect(() => {
    unmounted.current = false;
    void load();
    return () => {
      unmounted.current = true;
    };
  }, [load]);

  const onRestore = async (userId: string) => {
    latestPress.current += 1;
    const press = latestPress.current;
    try {
      const { displayName } = people[userId] ?? (await loadPerson(userId));
      if (press !== latestPress.current) return;
      setRestoreFor({ id: userId, displayName: Encoder.htmlDecode(displayName) });
    } catch (error) {
      if (press === latestPress.current) toastr.error(error as Error);
    }
  };

  return (
    <>
      {page?.users.length ? (
        <>
          <StyledSettingsSeparator />
          <section className={styles.section} data-testid="organization_key_issued">
            <Text fontSize="16px" fontWeight={700}>
              {t("Common:OrganizationKeyIssuedTitle")}
            </Text>
            <Text className={styles.description}>
              {isPhraseKnown
                ? t("Common:OrganizationKeyIssuedClosedText")
                : t("Common:OrganizationKeyIssuedText")}
            </Text>
            <div className={styles.list}>
              {page.users.map(({ userId, files }) => {
                const person = people[userId];
                return (
                  <div
                    key={userId}
                    className={classNames(styles.row, styles.issuedRow)}
                    data-testid="organization_key_issued_user"
                  >
                    <PersonCell
                      user={
                        person === null
                          ? { displayName: t("Common:Unknown"), hasAvatar: false, avatarSmall: "" }
                          : person
                      }
                      note={t("Common:OrganizationKeyIssuedFiles", { count: files })}
                      isLoading={person === undefined}
                    />
                    <Button
                      size={ButtonSize.small}
                      label={t("Common:RestoreAccess")}
                      testId="organization_key_issued_restore"
                      scale={false}
                      onClick={() => onRestore(userId)}
                    />
                  </div>
                );
              })}
            </div>
            {page.hasMore ? (
              <Button
                size={ButtonSize.small}
                label={t("Common:ShowMore")}
                scale={false}
                isLoading={isLoading}
                testId="organization_key_issued_more"
                onClick={() => load(page.users)}
              />
            ) : null}
          </section>
        </>
      ) : null}
      {restoreFor ? (
        <RestoreAccessDialog
          key={restoreFor.id}
          visible
          user={restoreFor}
          published={published}
          onClose={() => {
            setRestoreFor(null);
            void load();
          }}
        />
      ) : null}
    </>
  );
};
