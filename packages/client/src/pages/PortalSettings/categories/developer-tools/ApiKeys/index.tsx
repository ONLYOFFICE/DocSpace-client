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

import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { inject, observer } from "mobx-react";
import classNames from "classnames";
import { setDocumentTitle } from "SRC_DIR/helpers/utils";
import { EmptyServerErrorContainer } from "SRC_DIR/components/EmptyContainer/EmptyServerErrorContainer";
import {
  changeApiKeyStatus,
  deleteApiKey,
} from "@docspace/shared/api/api-keys";
import {
  TApiKey,
  TApiKeyParamsRequest,
} from "@docspace/shared/api/api-keys/types";
import { isMobile } from "@docspace/shared/utils";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { Link } from "@onlyoffice/apps-ui-kit/components/link";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import CreateApiKeyDialog from "./sub-components/CreateApiKeyDialog";
import DeleteApiKeyDialog from "./sub-components/DeleteApiKeyDialog";
import ApiKeysView from "./sub-components";
import { ApiKeysProps } from "./types";
import styles from "./ApiKeys.module.scss";

const ApiKeys = (props: ApiKeysProps) => {
  const {
    viewAs,
    currentColorScheme,
    apiKeysUrl,
    isUser,
    apiKeys,
    setApiKeys,
    permissions,
    error,
  } = props;

  const { t, ready } = useTranslation(["Settings", "Common"]);

  const [searchParams, setSearchParams] = useSearchParams();
  const [createKeyDialogIsVisible, setCreateKeyDialogIsVisible] = useState(
    () => searchParams.get("create") === "true",
  );

  const onSetCreateKeyDialogVisible = (visible: boolean) => {
    setCreateKeyDialogIsVisible(visible);

    if (visible || !searchParams.has("create")) return;

    const params = new URLSearchParams(searchParams);
    params.delete("create");
    setSearchParams(params, { replace: true });
  };
  const [deleteKeyDialogIsVisible, setDeleteKeyDialogIsVisible] =
    useState(false);
  const [actionItem, setActionItem] = useState<TApiKey | null>(null);
  const [isRequestRunning, setIsRequestRunning] = useState(false);

  const onDeleteApiKey = (id: TApiKey["id"]) => {
    const itemIndex = apiKeys.findIndex((x) => x.id === id);
    if (itemIndex > -1) {
      setActionItem(apiKeys[itemIndex]);
    }

    setDeleteKeyDialogIsVisible(true);
  };

  const onDelete = () => {
    if (!actionItem) return;
    setIsRequestRunning(true);
    deleteApiKey(actionItem.id)
      .then((res) => {
        if (res) {
          setApiKeys(apiKeys?.filter((k) => k.id !== actionItem.id));
          toastr.success(t("Settings:SecretKeyDeleted"));
        }
      })
      .catch((err) => toastr.error(err))
      .finally(() => {
        setIsRequestRunning(false);
        setDeleteKeyDialogIsVisible(false);
        setActionItem(null);
      });
  };

  const onChangeApiKeyParams = (
    id: TApiKey["id"],
    params: TApiKeyParamsRequest,
  ) => {
    setIsRequestRunning(true);
    changeApiKeyStatus(id, params)
      .then((res) => {
        if (res) {
          // A new object for the changed key, so whatever compares rows by
          // reference sees the change.
          const items = apiKeys.map((item) => {
            if (item.id !== id) return item;

            const changed = { ...item };
            if (params.isActive !== undefined) {
              changed.isActive = params.isActive;
            }
            if (params.name) {
              changed.name = params.name;
            }
            if (params.permissions?.length) {
              changed.permissions = params.permissions;
            }
            return changed;
          });

          setApiKeys(items);
          toastr.success(t("Settings:SecretKeyEdited"));
        }
      })
      .catch((err) => toastr.error(err))
      .finally(() => {
        setIsRequestRunning(false);
        setCreateKeyDialogIsVisible(false);
        setActionItem(null);
      });
  };

  const onEditApiKey = (id: TApiKey["id"]) => {
    const itemIndex = apiKeys.findIndex((x) => x.id === id);
    if (itemIndex > -1) {
      setActionItem(apiKeys[itemIndex]);
      setCreateKeyDialogIsVisible(true);
    }
  };

  useEffect(() => {
    if (ready) {
      setDocumentTitle(t("Settings:ApiKeys"));
    }
  }, [ready]);

  return (
    <div className={styles.apiKeys}>
      <div
        className={classNames(styles.apiKeysDescription, {
          withEmptyScreen: !!error,
        })}
      >
        <Text lineHeight="20px" className={styles.apiKeysText}>
          {t("Settings:ApiKeysDescription")}
        </Text>
        <Text
          className={classNames(
            styles.apiKeysText,
            styles.apiKeysDescriptionText,
          )}
        >
          {t("Settings:ApiKeysShareDescription")}
        </Text>

        {apiKeysUrl ? (
          <Link
            isHovered
            color={currentColorScheme?.main?.accent ?? undefined}
            fontSize="13px"
            fontWeight={600}
            onClick={() => window.open(apiKeysUrl, "_blank")}
            dataTestId="api_guide_link"
          >
            {t("Settings:APIGuide")}
          </Link>
        ) : null}
      </div>
      <div>
        {error ? (
          <EmptyServerErrorContainer />
        ) : (
          <>
            {isMobile() ? (
              <div className={styles.dialogButtons}>
                <Button
                  onClick={() => setCreateKeyDialogIsVisible(true)}
                  label={t("Settings:CreateNewSecretKey")}
                  primary
                  size={ButtonSize.normal}
                  scale
                  testId="create_new_secret_key_button"
                />
              </div>
            ) : (
              <Button
                onClick={() => setCreateKeyDialogIsVisible(true)}
                label={t("Settings:CreateNewSecretKey")}
                primary
                size={ButtonSize.small}
                testId="create_new_secret_key_button"
              />
            )}
            <div>
              {apiKeys.length ? (
                <ApiKeysView
                  items={apiKeys}
                  viewAs={viewAs}
                  onDeleteApiKey={onDeleteApiKey}
                  onChangeApiKeyParams={onChangeApiKeyParams}
                  onEditApiKey={onEditApiKey}
                  permissions={permissions}
                />
              ) : null}
            </div>
          </>
        )}
      </div>
      {createKeyDialogIsVisible ? (
        <CreateApiKeyDialog
          isVisible={createKeyDialogIsVisible}
          setIsVisible={onSetCreateKeyDialogVisible}
          setListItems={setApiKeys}
          permissions={permissions}
          setActionItem={setActionItem}
          actionItem={actionItem}
          onChangeApiKeyParams={onChangeApiKeyParams}
          isRequestRunning={isRequestRunning}
          isUser={isUser}
        />
      ) : null}

      {deleteKeyDialogIsVisible ? (
        <DeleteApiKeyDialog
          isVisible={deleteKeyDialogIsVisible}
          onClose={() => {
            setDeleteKeyDialogIsVisible(false);
            setActionItem(null);
          }}
          onDelete={onDelete}
          isRequestRunning={isRequestRunning}
        />
      ) : null}
    </div>
  );
};

export default inject(({ setup, settingsStore, userStore }: TStore) => {
  const { viewAs } = setup;
  const {
    currentColorScheme,
    apiKeysUrl,
    apiKeys,
    permissions,
    errorKeys: error,
    setApiKeys,
  } = settingsStore;
  const { user } = userStore;

  return {
    viewAs,
    currentColorScheme,
    apiKeysUrl,
    isUser: user?.isCollaborator,
    apiKeys,
    permissions,
    error,
    setApiKeys,
  };
})(observer(ApiKeys));
