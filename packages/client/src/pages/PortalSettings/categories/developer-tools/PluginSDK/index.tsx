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

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { observer } from "mobx-react";
import { Trans, useTranslation } from "react-i18next";

import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import {
  Link,
  LinkTarget,
  LinkType,
} from "@onlyoffice/apps-ui-kit/components/link";
import { RowsSkeleton } from "@onlyoffice/apps-ui-kit/components/rows";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { getCookie } from "@onlyoffice/apps-ui-kit/utils/cookie";
import SocketHelper, {
  SocketCommands,
  SocketEvents,
  type TChangeMembersWebPluginData,
} from "@onlyoffice/apps-ui-kit/utils/socket";
import { TableSkeleton } from "@docspace/shared/skeletons/table";
import { LANGUAGE } from "@docspace/shared/constants";
import { getBrandName } from "@docspace/shared/constants/brands";
import { useEventCallback } from "@docspace/shared/hooks/useEventCallback";

import { getLocalizedText } from "SRC_DIR/helpers/plugins/locale";
import {
  readPluginManifest,
  type TPluginManifest,
} from "SRC_DIR/helpers/plugins/manifest";
import {
  getPluginRows,
  isPluginRowChecked,
} from "SRC_DIR/helpers/plugins/rows";
import type { TPluginRow } from "SRC_DIR/helpers/plugins/rows";
import { setDocumentTitle } from "SRC_DIR/helpers/utils";
import { useStore } from "SRC_DIR/store/useStore";

import usePluginAiChat from "./hooks/usePluginAiChat";
import usePluginUpload from "./hooks/usePluginUpload";
import useSectionDrop from "../useSectionDrop";
import CreateWithAiButton from "./sub-components/CreateWithAiButton";
import DescriptionLoader from "./sub-components/DescriptionLoader";
import PluginInfoDialog from "./sub-components/PluginInfoDialog";
import PluginToggleDialog from "./sub-components/PluginToggleDialog";
import PluginUploadDialog from "./sub-components/PluginUploadDialog";
import PluginsList from "./sub-components/PluginsList";
import { getAuthorName } from "./sub-components/PluginsList/utils";
import styles from "./PluginSDK.module.scss";

const MEMBERS_PLUGINS_ROOM = "members-webplugins";

type TPendingUpload = {
  file: File;
  manifest: TPluginManifest;
};

const PluginSDK = () => {
  const { t, ready } = useTranslation(["WebPlugins", "Common"]);

  const {
    apiPluginSDKLink,
    pluginOptions,
    enablePlugins,
    aiServicesEnabled,
    standalone,
    culture,
  } = useStore("settingsStore");
  const { user } = useStore("userStore");
  const { viewAs } = useStore("setup");
  const pluginStore = useStore("pluginStore");

  const {
    pluginList,
    personalPlugins,
    usersPlugins,
    reloadRequiredPlugins,
    isLoaded,
    isPersonalLoaded,
    isUsersPluginsLoaded,
    aiPluginAgentChecked,
    checkAiPluginAgent,
    fetchPersonalPlugins,
    fetchUsersPlugins,
    setIsUsersPluginsLoaded,
    addPlugin,
    updatePlugin,
    updateUserPlugin,
    checkPluginCompatibility,
    setSettingsPluginDialogVisible,
    setCurrentSettingsDialogPlugin,
    setDeletePluginDialogProps,
    setDeletePluginDialogVisible,
  } = pluginStore;

  const language = (getCookie(LANGUAGE) || culture) as string;
  const github = getBrandName("GitHub");

  const isAdmin = !!(user?.isAdmin || user?.isOwner);
  const withPersonal = !!pluginOptions.personal && !user?.isVisitor;
  const withMembers = isAdmin && withPersonal;
  const withUpload = !!pluginOptions.upload && (isAdmin || withPersonal);
  const withAi = usePluginAiChat() && enablePlugins && withUpload;

  const [pendingUpload, setPendingUpload] = useState<TPendingUpload | null>(
    null,
  );
  const [switching, setSwitching] = useState<string[]>([]);
  const [infoKey, setInfoKey] = useState<string | null>(null);
  const [pendingToggle, setPendingToggle] = useState<TPluginRow | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const reloadOnLeave = useRef(false);
  const isMounted = useRef(true);

  const armReload = useCallback(() => {
    if (isMounted.current) reloadOnLeave.current = true;
    else window.location.reload();
  }, []);

  const upload = useCallback(
    async (data: FormData, personal?: boolean) => {
      const result = await addPlugin(data, personal);

      if (result?.needsReload) armReload();

      return result;
    },
    [addPlugin, armReload],
  );

  const { uploadFile } = usePluginUpload({ addPlugin: upload });

  const onPickFile = async (file: File) => {
    const manifest =
      isAdmin && withPersonal
        ? await readPluginManifest(file).catch(() => null)
        : null;

    if (manifest) setPendingUpload({ file, manifest });
    else uploadFile(file, !isAdmin);
  };

  const canUpload = enablePlugins && withUpload;
  const isAiPending = canUpload && aiServicesEnabled && !aiPluginAgentChecked;

  const onDropFiles = useEventCallback((files: File[]) => {
    const archive = files.find((file) => /\.zip$/i.test(file.name));

    if (archive) onPickFile(archive);
    else if (files.length) toastr.error(t("Common:NotSupportedFormat"));
  });

  const onFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];

    e.target.value = "";

    if (file) onDropFiles([file]);
  };

  const sectionDrop = useMemo(
    () =>
      canUpload ? { label: t("Common:Plugins"), onDrop: onDropFiles } : null,
    [canUpload, t, onDropFiles],
  );

  useSectionDrop(sectionDrop);

  const pickFile = () => fileInputRef.current?.click();

  const onConfirmUpload = (personal: boolean) => {
    if (!pendingUpload) return;

    setPendingUpload(null);
    uploadFile(pendingUpload.file, personal);
  };

  useEffect(() => {
    if (ready) setDocumentTitle(t("PluginSDK"));
  }, [ready, t]);

  useEffect(() => {
    if (aiServicesEnabled) void checkAiPluginAgent();
  }, [aiServicesEnabled, checkAiPluginAgent]);

  useEffect(() => {
    if (enablePlugins && withPersonal) fetchPersonalPlugins();
  }, [enablePlugins, withPersonal, fetchPersonalPlugins]);

  useEffect(() => {
    if (!enablePlugins || !withMembers) return;

    fetchUsersPlugins();

    const readMembersPlugins = () => fetchUsersPlugins(false);

    const onMembersPluginChange = ({ userId }: TChangeMembersWebPluginData) => {
      if (userId !== user?.id) readMembersPlugins();
    };

    SocketHelper?.emit(SocketCommands.Subscribe, {
      roomParts: MEMBERS_PLUGINS_ROOM,
    });
    SocketHelper?.on(
      SocketEvents.ChangeMembersWebPlugin,
      onMembersPluginChange,
    );
    SocketHelper?.onReconnect(readMembersPlugins);

    return () => {
      SocketHelper?.off(
        SocketEvents.ChangeMembersWebPlugin,
        onMembersPluginChange,
      );
      SocketHelper?.offReconnect(readMembersPlugins);
      SocketHelper?.emit(SocketCommands.Unsubscribe, {
        roomParts: MEMBERS_PLUGINS_ROOM,
      });
      setIsUsersPluginsLoaded(false);
    };
  }, [
    enablePlugins,
    withMembers,
    fetchUsersPlugins,
    setIsUsersPluginsLoaded,
    user?.id,
  ]);

  useEffect(() => {
    isMounted.current = true;

    return () => {
      isMounted.current = false;

      if (
        pluginStore.needPageReload ||
        (reloadOnLeave.current && pluginStore.reloadRequiredPlugins.length)
      )
        window.location.reload();
    };
  }, [pluginStore]);

  const rows = getPluginRows({
    loaded: pluginList,
    withWorkspace: isAdmin,
    own: withPersonal ? personalPlugins : [],
    members: withMembers ? usersPlugins : [],
    reloadRequired: reloadRequiredPlugins,
    userId: user?.id,
    language,
    isCompatible: checkPluginCompatibility,
  });

  const infoRow = infoKey ? rows.find((row) => row.key === infoKey) : undefined;

  const isListLoaded =
    isLoaded &&
    ready &&
    (!withPersonal || isPersonalLoaded) &&
    (!withMembers || isUsersPluginsLoaded);

  const isPageLoaded =
    ready && !isAiPending && (!enablePlugins || isListLoaded);

  useEffect(() => {
    if (infoKey && isListLoaded && !infoRow) setInfoKey(null);
  }, [infoKey, isListLoaded, infoRow]);

  const isSwitching = (row: TPluginRow) => switching.includes(row.key);

  const onToggle = (row: TPluginRow) => {
    if (switching.includes(row.key)) return;

    if (row.owner === "me") toggle(row);
    else setPendingToggle(row);
  };

  const onConfirmToggle = () => {
    if (pendingToggle) toggle(pendingToggle);

    setPendingToggle(null);
  };

  const toggle = async (row: TPluginRow) => {
    const enabled = !isPluginRowChecked(row);

    setSwitching((keys) => [...keys, row.key]);

    try {
      if (row.owner === "member") {
        if (row.createBy)
          await updateUserPlugin(row.createBy.id, row.name, enabled, t);
        return;
      }

      await updatePlugin(row.name, enabled, undefined, t);

      if (
        row.owner === "me" &&
        enabled &&
        pluginStore.reloadRequiredPlugins.includes(row.name)
      )
        armReload();
    } finally {
      setSwitching((keys) => keys.filter((key) => key !== row.key));
    }
  };

  const onSettings = (row: TPluginRow) => {
    setSettingsPluginDialogVisible(true);
    setCurrentSettingsDialogPlugin({
      pluginName: row.name,
      personal: row.owner === "me",
    });
  };

  const onDelete = (row: TPluginRow) => {
    setDeletePluginDialogProps(
      row.owner === "member"
        ? {
            pluginName: row.name,
            member: true,
            userId: row.createBy?.id,
            userName: getAuthorName(row),
            pluginTitle: row.title,
          }
        : { pluginName: row.name, personal: row.owner === "me" },
    );
    setDeletePluginDialogVisible(true);
  };

  const renderList = () => {
    if (!isPageLoaded) {
      return viewAs === "table" ? (
        <TableSkeleton count={5} />
      ) : (
        <RowsSkeleton count={5} />
      );
    }

    return (
      <PluginsList
        rows={rows}
        language={language}
        rights={{
          isAdmin,
          canDeleteWorkspace: !!pluginOptions.delete,
          canDeleteSystem: !!standalone,
        }}
        isSwitching={isSwitching}
        onToggle={onToggle}
        onInfo={(row) => setInfoKey(row.key)}
        onSettings={onSettings}
        onDelete={onDelete}
      />
    );
  };

  return (
    <div className={styles.container}>
      {!isPageLoaded ? (
        <DescriptionLoader withUpload={canUpload} />
      ) : (
        <>
          <div className={styles.description}>
            <Text
              className={styles.secondaryText}
              fontSize="13px"
              lineHeight="20px"
            >
              {withAi
                ? t("PluginSDKAiDescription", { github })
                : canUpload
                  ? isAdmin
                    ? t("PluginSDKAdminDescription", { github })
                    : t("PluginSDKUserDescription", { github })
                  : isAdmin && enablePlugins
                    ? t("PluginSDKListDescription", { github })
                    : t("PluginSDKNoUploadDescription", { github })}
            </Text>
            <Text
              className={styles.secondaryText}
              fontSize="13px"
              lineHeight="20px"
            >
              <Trans
                ns="WebPlugins"
                t={t}
                i18nKey="PluginSDKInstruction"
                components={{
                  1: (
                    <Link
                      type={LinkType.page}
                      target={LinkTarget.blank}
                      href={apiPluginSDKLink}
                      tag="a"
                      color="accent"
                      isHovered
                      dataTestId="read_instructions_link"
                    />
                  ),
                }}
              />
            </Text>
          </div>

          {canUpload ? (
            <div className={styles.upload}>
              <CreateWithAiButton t={t} />
              {withAi ? (
                <Text
                  className={styles.secondaryText}
                  fontSize="13px"
                  lineHeight="20px"
                >
                  <Trans
                    ns="WebPlugins"
                    t={t}
                    i18nKey="OrUploadPlugin"
                    components={{
                      1: (
                        <Link
                          type={LinkType.action}
                          fontSize="13px"
                          fontWeight={600}
                          color="accent"
                          textDecoration="underline"
                          isHovered
                          onClick={pickFile}
                          dataTestId="upload_plugin_button"
                        />
                      ),
                    }}
                  />
                </Text>
              ) : (
                <Button
                  label={t("UploadPlugin")}
                  size={ButtonSize.small}
                  primary
                  onClick={pickFile}
                  testId="upload_plugin_button"
                />
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept=".zip"
                hidden
                onChange={onFileSelect}
                data-testid="upload_plugin_input"
              />
            </div>
          ) : null}
        </>
      )}

      {enablePlugins && (!isPageLoaded || rows.length) ? (
        <div className={styles.plugins}>{renderList()}</div>
      ) : null}

      {pendingUpload ? (
        <PluginUploadDialog
          manifest={pendingUpload.manifest}
          pluginTitle={getLocalizedText(
            pendingUpload.manifest.nameLocale,
            language,
            pendingUpload.manifest.name,
          )}
          onUpload={onConfirmUpload}
          onClose={() => setPendingUpload(null)}
        />
      ) : null}

      {pendingToggle ? (
        <PluginToggleDialog
          row={pendingToggle}
          onConfirm={onConfirmToggle}
          onClose={() => setPendingToggle(null)}
        />
      ) : null}

      {infoRow ? (
        <PluginInfoDialog
          row={infoRow}
          language={language}
          onClose={() => setInfoKey(null)}
        />
      ) : null}
    </div>
  );
};

export default observer(PluginSDK);

