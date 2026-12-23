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

"use client";

import React, { useMemo } from "react";
import dynamic from "next/dynamic";
import { useTranslation } from "react-i18next";

import { DocumentEditor, type IConfig } from "@onlyoffice/apps-ui-kit/document-editor";

import { ThemeKeys } from "@docspace/shared/enums";
import { getEditorTheme } from "@docspace/shared/utils";
import { combineUrl } from "@docspace/shared/utils/combineUrl";
import { EDITOR_ID } from "@docspace/shared/constants";
import { useResolvedFileTitle } from "@docspace/shared/hooks/useResolvedFileTitle";
import { isOAuthFrame } from "@docspace/shared/utils/oauthToken";
import { useTheme } from "@onlyoffice/apps-ui-kit/context/ThemeContext";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import ErrorContainer from "@onlyoffice/apps-ui-kit/components/error-container/ErrorContainer";
import { FieldContainer } from "@onlyoffice/apps-ui-kit/components/field-container";
import { FormWrapper } from "@onlyoffice/apps-ui-kit/components/form-wrapper";
import { Loader, LoaderTypes } from "@onlyoffice/apps-ui-kit/components/loader";
import { PasswordInput } from "@onlyoffice/apps-ui-kit/components/password-input";
import PortalLogo from "@onlyoffice/apps-ui-kit/components/portal-logo/PortalLogo";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { InputSize } from "@onlyoffice/apps-ui-kit/components/text-input";

import UserAvatarBaseSvgUrl from "PUBLIC_DIR/images/avatar.editor.base.svg?url";
import UserAvatarDarkSvgUrl from "PUBLIC_DIR/images/avatar.editor.dark.svg?url";

import { IS_DESKTOP_EDITOR, IS_ZOOM } from "@/utils/constants";
import { EditorProps, TGoBack } from "@/types";
import {
  onSDKRequestHistoryClose,
  onSDKRequestEditRights,
  onSDKWarning,
  onSDKError,
  onSDKRequestRename,
  reloadEditorPage,
  type TErrorEvent,
  // onOutdatedVersion,
} from "@/utils/events";
import useInit from "@/hooks/useInit";
import useEditorEvents from "@/hooks/useEditorEvents";
import useAIAttachFile from "@/hooks/useAIAttachFile";
import useGoBackAndClose from "@/hooks/useGoBackAndClose";
import NoKeyDialog from "@/components/NoKeyDialog";
import useFileEncryptionKeys, {
  type TFileEncryptionStatus,
} from "@/hooks/useFileEncryptionKeys";
import useFormFieldChanges from "@/hooks/useFormFieldChanges";
import { isPDFDocument } from "@/utils";

import Bar from "./Bar";

type TCustomization = NonNullable<IConfig["editorConfig"]>["customization"];

type TKeyFlowText =
  | "Common:PrivateRoomLockedBarTitle"
  | "Common:EncryptedFileUnlockToOpen"
  | "Common:EncryptedFileNoAccessYet"
  | "Common:EncryptedFileCannotOpenHeader"
  | "Common:EncryptedFileKeyReplacedHint"
  | "Common:EncryptedFileIssuedClosedHint"
  | "Common:EncryptedFileIssuedUnconfirmedHint"
  | "Common:EncryptionKeyMissingHeader"
  | "Common:EncryptionKeyMissingHint"
  | "Common:EncryptionKeysLoadFailedHeader"
  | "Common:EncryptionKeysLoadFailedHint"
  | "Common:PrivateLinkOpenWholeHeader"
  | "Common:PrivateLinkOpenWholeHint"
  | "Common:SomethingWentWrong";

/** A page under the bar, in place of the editor. */
type TKeyFlowEnd = {
  /** i18n keys of the header and of the hint under it. */
  header: TKeyFlowText;
  hint?: TKeyFlowText;
  /** i18n key of the button that repeats the step, where it can be repeated. */
  action?: "Common:UnlockKey" | "Common:TryAgain";
};

// Spec: private-rooms/editor-integration, "Editor not mounted until keys are ready"
const KEY_FLOW_ENDS: Partial<Record<TFileEncryptionStatus, TKeyFlowEnd>> = {
  "unlock-cancelled": {
    header: "Common:PrivateRoomLockedBarTitle",
    hint: "Common:EncryptedFileUnlockToOpen",
    action: "Common:UnlockKey",
  },
  "no-access": { header: "Common:EncryptedFileNoAccessYet" },
  "key-replaced": {
    header: "Common:EncryptedFileCannotOpenHeader",
    hint: "Common:EncryptedFileKeyReplacedHint",
  },
  "issued-closed": {
    header: "Common:EncryptedFileCannotOpenHeader",
    hint: "Common:EncryptedFileIssuedClosedHint",
  },
  "issued-unconfirmed": {
    header: "Common:EncryptedFileCannotOpenHeader",
    hint: "Common:EncryptedFileIssuedUnconfirmedHint",
  },
  "no-key": {
    header: "Common:EncryptionKeyMissingHeader",
    hint: "Common:EncryptionKeyMissingHint",
  },
  "load-failed": {
    header: "Common:EncryptionKeysLoadFailedHeader",
    hint: "Common:EncryptionKeysLoadFailedHint",
    action: "Common:TryAgain",
  },
  error: { header: "Common:SomethingWentWrong" },
  "link-incomplete": {
    header: "Common:PrivateLinkOpenWholeHeader",
    hint: "Common:PrivateLinkOpenWholeHint",
  },
};

/**
 * The password of a link of a private item, asked for again on the page of
 * the editor: the key of the link is given against a proof alone, and the
 * password is part of it.
 */
const LinkPasswordForm = ({
  isWrong,
  onSubmit,
}: {
  isWrong: boolean;
  onSubmit: (password: string) => void;
}) => {
  const { t } = useTranslation(["Common"]);
  const [password, setPassword] = React.useState("");

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "32px",
      }}
    >
      <PortalLogo />
      <FormWrapper>
        <form
          data-testid="link-password-form"
          style={{ display: "flex", flexDirection: "column", gap: "16px" }}
          onSubmit={(event) => {
            event.preventDefault();
            if (password) onSubmit(password);
          }}
        >
          <Text fontSize="16px" fontWeight="600">
            {t("Common:PasswordRequired")}
          </Text>
          <FieldContainer
            isVertical
            labelVisible={false}
            hasError={isWrong}
            errorMessage={t("Common:PrivateLinkWrongPasswordOrAddress")}
          >
            <PasswordInput
              simpleView
              id="link-password"
              inputName="password"
              placeholder={t("Common:Password")}
              inputValue={password}
              hasError={isWrong}
              size={InputSize.large}
              scale
              autoComplete="off"
              isDisableTooltip
              onChange={(event) => setPassword(event.target.value)}
            />
          </FieldContainer>
          <Button
            primary
            type="submit"
            size={ButtonSize.medium}
            label={t("Common:ContinueButton")}
            testId="link-password-submit"
          />
        </form>
      </FormWrapper>
    </div>
  );
};

const EditorMessage = ({
  config,
  children,
  isFullPage,
}: Pick<EditorProps, "config"> & {
  children: React.ReactNode;
  /** The child fills the screen itself, as the error container of the kit does. */
  isFullPage?: boolean;
}) => (
  <div
    style={{
      display: "flex",
      flexDirection: "column",
      height: "100%",
      width: "100%",
    }}
  >
    <div
      style={{
        height: "auto",
        overflow: "visible",
        position: "relative",
        zIndex: 1000,
      }}
    >
      <Bar quotaExceededScope={config?.quotaExceededScope} />
    </div>
    <div
      style={
        isFullPage
          ? { flex: 1, minHeight: 0 }
          : {
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              padding: "24px",
            }
      }
    >
      {children}
    </div>
  </div>
);

const EditorBody = ({
  config,
  successAuth,
  user,

  doc,
  documentServerUrl,
  fileInfo,
  isSharingAccess,
  errorMessage,
  isSkipError,

  sdkConfig,

  organizationName = "",
  filesSettings,

  shareKey,

  onDownloadAs,
  onSDKRequestSharingSettings,
  onSDKRequestSaveAs,
  onSDKRequestInsertImage,
  onSDKRequestSelectSpreadsheet,
  onSDKRequestSelectDocument,
  onSDKRequestReferenceSource,
  onAIRequestStorageFile,
  onOpenRoleMappingPanel,
  setFillingStatusDialogVisible,
  openShareFormDialog,
  disconnectUsers,
  onStartFilling,
}: EditorProps) => {
  const { t, i18n } = useTranslation(["Common", "Editor", "DeepLink"]);
  const { isBase } = useTheme();

  const openOnNewPage = IS_ZOOM ? false : !filesSettings?.openEditorInSameTab;
  const isEncryptedFile = !!config?.file?.encrypted;
  // The description of an error the editor frame reported for an encrypted
  // file; shown in place of the editor.
  const [frameError, setFrameError] = React.useState<string | null>(null);

  // Only the original form of a form-filling room open for editing: the server sets trackFormFieldChanges for such
  // forms alone, unless the editors are Community Edition, and filled or completed forms are not open for editing.
  const {
    takeSnapshot: takeFieldsSnapshot,
    reportFieldChanges,
    scheduleFieldChanges,
    closeFieldChanges,
  } = useFormFieldChanges(
    fileInfo?.id,
    fileInfo?.version,
    !!config?.trackFormFieldChanges &&
      config?.editorConfig?.mode === "edit" &&
      !!config?.document?.permissions?.edit,
  );

  const {
    onDocumentReady,
    onSDKRequestOpen,
    onSDKRequestReferenceData,
    onSDKAppReady,
    onSDKRequestClose,
    onSDKRequestCreateNew,
    onSDKRequestHistory,
    onSDKRequestUsers,
    onSDKRequestSendNotify,
    onSDKRequestRestore,
    onSDKRequestHistoryData,
    onDocumentStateChange,
    onMetaChange,
    onMakeActionLink,
    // onRequestStartFilling,
    documentReady,

    onUserActionRequired,

    setDocTitle,
    onSubmit,
    onRequestFillingStatus,
    onRequestStartFilling,

    onRequestRefreshFile,
    onInfo,
  } = useEditorEvents({
    user,
    successAuth,
    fileInfo,
    config,
    doc,
    errorMessage,
    isSkipError,
    openOnNewPage,
    t,
    sdkConfig,
    organizationName,
    setFillingStatusDialogVisible,
    openShareFormDialog,
    onOpenRoleMappingPanel,
    shareKey,
    disconnectUsers,
    takeFieldsSnapshot,
    reportFieldChanges,
    scheduleFieldChanges,
    closeFieldChanges,
  });

  // AI is not available to guests and anonymous viewers — the same rule the
  // editor's AI plugin init follows in useEditorEvents — nor on an encrypted
  // file, whose content must not leave the browser.
  useAIAttachFile({
    documentServerUrl,
    enabled:
      Boolean(user) && !user?.isVisitor && !isOAuthFrame() && !isEncryptedFile,
    requestStorageFile: onAIRequestStorageFile,
  });

  useInit({
    config,
    successAuth,
    fileInfo,
    user,
    documentReady,
    setDocTitle,
    t,
    organizationName,
  });

  const { goBack, close } = useGoBackAndClose(
    fileInfo,
    sdkConfig,
    user,
    successAuth,
    openOnNewPage,
    i18n,
    t,
    config,
  );

  const encryption = useFileEncryptionKeys(config, user);

  // For encrypted files config.document.title is an opaque server placeholder;
  // the real name is decrypted into the filename cache by useFileEncryptionKeys
  // before the editor mounts.
  const resolvedTitle = useResolvedFileTitle(
    config
      ? {
          id: config.file?.id,
          title: config.document?.title,
          encrypted: config.file?.encrypted,
        }
      : null,
  );

  // The server sends `fileType`, `type` and the like as plain strings; their
  // values are the editor's own, so the config is handed over as `IConfig`.
  const newConfig: IConfig = useMemo(() => {
    return config
      ? ({
          document: { ...config.document, title: resolvedTitle },
          documentType: config.documentType,
          token: config.token,
          type: config.type,
          editorConfig: { ...config.editorConfig },
        } as IConfig)
      : {};
  }, [config, resolvedTitle]);

  // if (config) newConfig.editorConfig = { ...config.editorConfig };

  // if (view && newConfig.editorConfig) newConfig.editorConfig.mode = "view";

  const sdkCustomization = sdkConfig?.editorCustomization as TCustomization;

  try {
    if (
      newConfig.document &&
      newConfig.document.info &&
      !fileInfo?.requestToken
    )
      newConfig.document.info.favorite = !!fileInfo?.isFavorite;

    const url = typeof window !== "undefined" ? window.location.href : "";

    if (url.indexOf("anchor") !== -1) {
      const splitUrl = url.split("anchor=");
      const decodeURI = decodeURIComponent(splitUrl[1]);
      const obj = JSON.parse(decodeURI);

      if (newConfig.editorConfig)
        newConfig.editorConfig.actionLink = {
          action: obj.action,
        };
    }
  } catch (error) {
    console.error(error);
  }

  if (newConfig.editorConfig) {
    const theme = sdkCustomization?.uiTheme || user?.theme;

    newConfig.editorConfig.customization = {
      ...newConfig.editorConfig.customization,
      ...sdkCustomization,
      uiTheme: getEditorTheme(theme as ThemeKeys),
      goback: { ...goBack },
      close,
    };
  }

  if (
    encryption.status === "ready" &&
    encryption.encryptionKeys &&
    newConfig.editorConfig
  ) {
    newConfig.editorConfig.encryptionKeys = encryption.encryptionKeys;
  }

  newConfig.events = {
    onDocumentReady,
    onRequestEditRights: () =>
      onSDKRequestEditRights(t, fileInfo, newConfig.documentType),
    onAppReady: onSDKAppReady,
    onInfo,
    onWarning: onSDKWarning,
    onError: (event: object) => {
      onSDKError(event);
      if (isEncryptedFile) {
        const { errorCode, errorDescription } =
          (event as TErrorEvent).data ?? {};
        // Spec: editor-integration, "Editor page names a format the editor does not open encrypted"
        setFrameError(
          Number(errorCode) === -606
            ? t("Common:PrivateRoomFormatNotSupported")
            : (errorDescription ?? ""),
        );
      }
    },
    onDocumentStateChange,
    onMetaChange,
    onMakeActionLink,
    // onOutdatedVersion,
    onDownloadAs,
    onUserActionRequired,
    onSubmit,
  };

  // Design: private-rooms-editor-contract D16, refresh withheld for an encrypted file
  if (!isEncryptedFile) {
    newConfig.events.onRequestRefreshFile = onRequestRefreshFile;
  }

  if (
    (typeof window !== "undefined" &&
      window.ClientConfig?.editor?.requestClose) ||
    close?.visible ||
    IS_ZOOM
  ) {
    newConfig.events.onRequestClose = onSDKRequestClose;
  }

  if (
    typeof window !== "undefined" &&
    newConfig.editorConfig?.user &&
    newConfig.editorConfig.user.image?.includes(
      "default_user_photo_size_48-48.png",
    )
  ) {
    newConfig.editorConfig.user.image = isBase
      ? `${window.location.origin}${UserAvatarBaseSvgUrl}`
      : `${window.location.origin}${UserAvatarDarkSvgUrl}`;
  }

  if (successAuth) {
    newConfig.events.onRequestUsers = onSDKRequestUsers;
    newConfig.events.onRequestSendNotify = onSDKRequestSendNotify;

    if (!user?.isVisitor) {
      // Spec: editor-integration, "Decrypted copies only on the user's device"
      if (!isEncryptedFile) {
        newConfig.events.onRequestSaveAs = onSDKRequestSaveAs;
      }
      // Spec: editor-integration, "New document from the editor withheld for encrypted files"
      if (
        !isEncryptedFile &&
        !isPDFDocument(fileInfo) &&
        (IS_DESKTOP_EDITOR || (typeof window !== "undefined" && !openOnNewPage))
      ) {
        newConfig.events.onRequestCreateNew = onSDKRequestCreateNew;
      }
    }

    newConfig.events.onRequestInsertImage = onSDKRequestInsertImage;
    newConfig.events.onRequestSelectSpreadsheet = onSDKRequestSelectSpreadsheet;
    newConfig.events.onRequestSelectDocument = onSDKRequestSelectDocument;
    newConfig.events.onRequestReferenceSource = onSDKRequestReferenceSource;
  }

  // Sharing is withheld for an encrypted file, as in the client file list.
  if (isSharingAccess && !config?.startFilling && !isEncryptedFile) {
    newConfig.events.onRequestSharingSettings = onSDKRequestSharingSettings;
  }

  if (!fileInfo?.providerKey && user) {
    newConfig.events.onRequestReferenceData = onSDKRequestReferenceData;

    if (!IS_ZOOM) {
      newConfig.events.onRequestOpen = onSDKRequestOpen;
    }
  }

  // The real name of an encrypted file lives in its container; the server
  // title is opaque, and the client and SDK withhold rename as well.
  if (fileInfo?.security.Rename && !isEncryptedFile) {
    newConfig.events.onRequestRename = (obj: object) =>
      onSDKRequestRename(obj, fileInfo.id);
  }

  // Spec: editor-integration, "Version history withheld in the editor for encrypted files"
  if (!isEncryptedFile) {
    newConfig.events.onRequestHistoryClose = onSDKRequestHistoryClose;
    newConfig.events.onRequestHistoryData = onSDKRequestHistoryData;

    if (fileInfo?.security.ReadHistory) {
      newConfig.events.onRequestHistory = onSDKRequestHistory;
    }

    if (fileInfo?.security.EditHistory) {
      newConfig.events.onRequestRestore = onSDKRequestRestore;
    }
  }

  // Spec: editor-integration, "Share to fill out hidden in a private room"
  if (config?.startFilling && !IS_ZOOM && !isEncryptedFile) {
    newConfig.events.onRequestStartFilling = onRequestStartFilling;
    newConfig.events.onStartFilling = onStartFilling;
  }

  if (config?.fillingStatus) {
    newConfig.events.onRequestFillingStatus = onRequestFillingStatus;
  }

  const isEncryptionGating =
    isEncryptedFile &&
    !errorMessage &&
    !isSkipError &&
    encryption.status !== "ready";

  // The keys are spelled out so the locale scanner finds them.
  const keyFlowText = (key: TKeyFlowText) => {
    switch (key) {
      case "Common:PrivateRoomLockedBarTitle":
        return t("Common:PrivateRoomLockedBarTitle");
      case "Common:EncryptedFileUnlockToOpen":
        return t("Common:EncryptedFileUnlockToOpen");
      case "Common:EncryptedFileNoAccessYet":
        return t("Common:EncryptedFileNoAccessYet");
      case "Common:EncryptedFileCannotOpenHeader":
        return t("Common:EncryptedFileCannotOpenHeader");
      case "Common:EncryptedFileKeyReplacedHint":
        return t("Common:EncryptedFileKeyReplacedHint");
      case "Common:EncryptedFileIssuedClosedHint":
        return t("Common:EncryptedFileIssuedClosedHint");
      case "Common:EncryptedFileIssuedUnconfirmedHint":
        return t("Common:EncryptedFileIssuedUnconfirmedHint");
      case "Common:EncryptionKeyMissingHeader":
        return t("Common:EncryptionKeyMissingHeader");
      case "Common:EncryptionKeyMissingHint":
        return t("Common:EncryptionKeyMissingHint");
      case "Common:EncryptionKeysLoadFailedHeader":
        return t("Common:EncryptionKeysLoadFailedHeader");
      case "Common:EncryptionKeysLoadFailedHint":
        return t("Common:EncryptionKeysLoadFailedHint");
      case "Common:PrivateLinkOpenWholeHeader":
        return t("Common:PrivateLinkOpenWholeHeader");
      case "Common:PrivateLinkOpenWholeHint":
        return t("Common:PrivateLinkOpenWholeHint");
      default:
        return t("Common:SomethingWentWrong");
    }
  };

  const keyFlowAction = (action: NonNullable<TKeyFlowEnd["action"]>) =>
    action === "Common:UnlockKey"
      ? t("Common:UnlockKey")
      : t("Common:TryAgain");

  const renderMessage = (message: React.ReactNode, isFullPage?: boolean) => (
    <EditorMessage config={config} isFullPage={isFullPage}>
      {message}
    </EditorMessage>
  );

  if (isEncryptionGating && encryption.status === "link-password") {
    // Spec: private-rooms/file-operations, "A visitor opens an external link without an account"
    return renderMessage(
      <LinkPasswordForm
        isWrong={!!encryption.linkPasswordWrong}
        onSubmit={encryption.submitLinkPassword}
      />,
    );
  }

  if (isEncryptionGating) {
    const end = KEY_FLOW_ENDS[encryption.status];
    if (!end) {
      return renderMessage(<Loader type={LoaderTypes.track} size="48px" />);
    }

    // Spec: private-rooms/editor-integration, "Pages in place of an encrypted file share the look of the visitor's page"
    return renderMessage(
      <ErrorContainer
        headerText={keyFlowText(end.header)}
        bodyText={end.hint ? keyFlowText(end.hint) : undefined}
        hideLogo
      >
        {/* Spec: private-rooms/editor-integration, "Editor not mounted until keys are ready" */}
        {encryption.status === "no-key" && user && !user.isVisitor ? (
          <NoKeyDialog accountLabel={user.email} />
        ) : null}
        {end.action ? (
          <Button
            primary
            size={ButtonSize.medium}
            label={keyFlowAction(end.action)}
            onClick={encryption.retry}
            testId="encryption-key-retry"
          />
        ) : null}
        {/* Spec: private-rooms/editor-integration, "The page of a linked file opened without its secret leads to Documents" */}
        {encryption.status === "link-incomplete" && user && !user.isVisitor ? (
          <Button
            primary
            size={ButtonSize.medium}
            label={t("Common:GoToSection", {
              sectionName: t("Common:Files"),
            })}
            onClick={() =>
              window.location.assign(
                combineUrl(window.ClientConfig?.proxy?.url, "/rooms/personal"),
              )
            }
            testId="go-to-documents"
          />
        ) : null}
      </ErrorContainer>,
      true,
    );
  }

  // Spec: editor-integration, "Editor fails closed without the crypto library"
  if (frameError !== null) {
    return renderMessage(
      <>
        <div>{t("Common:SomethingWentWrong")}</div>
        {frameError ? <div>{frameError}</div> : null}
        {/* Spec: editor-integration, "Editor error of an encrypted file offers a reload" */}
        <div style={{ marginTop: "16px" }}>
          <Button
            primary
            size={ButtonSize.medium}
            label={t("Common:TryAgain")}
            onClick={reloadEditorPage}
            testId="editor-error-retry"
          />
        </div>
      </>,
    );
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        width: "100%",
      }}
    >
      <div
        style={{
          height: "auto",
          overflow: "visible",
          position: "relative",
          zIndex: 1000,
        }}
      >
        <Bar quotaExceededScope={config?.quotaExceededScope} />
      </div>
      <DocumentEditor
        id={EDITOR_ID}
        documentServerUrl={documentServerUrl}
        config={
          errorMessage || isSkipError
            ? {
                events: {
                  onAppReady: onSDKAppReady,
                },
              }
            : newConfig
        }
      />
    </div>
  );
};

const EditorNotSupported = ({ config }: Pick<EditorProps, "config">) => {
  const { t } = useTranslation(["Common"]);
  return (
    <EditorMessage config={config}>
      {t("Common:PrivateRoomEditorNotSupported")}
    </EditorMessage>
  );
};

// Spec: editor-integration, "Document Server capability check before opening"
const Editor = (props: EditorProps) =>
  (props.config?.file?.encrypted && !props.docServiceEncryptionSupported) ||
  (!props.config && props.docServiceEncryptionSupported === false) ? (
    <EditorNotSupported config={props.config} />
  ) : (
    <EditorBody {...props} />
  );

export default dynamic(() => Promise.resolve(Editor), { ssr: false });
