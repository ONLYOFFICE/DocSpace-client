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

import { cookies, headers } from "next/headers";

import { getSelectorsByUserAgent } from "react-device-detect";

import { DeepLinkType, ValidationStatus } from "@docspace/shared/enums";
import { getPrivateLinkPagePath } from "@docspace/shared/utils/privateLinkPage";

import {
  getData,
  validatePublicRoomKey,
  getDeepLinkSettings,
  getFilesSettings,
} from "@/utils/actions";
import { mayBeMobileUserAgent } from "@/utils/userAgent";
import { logger } from "@/../logger.mjs";

import { RootPageProps } from "@/types";
import Root from "@/components/Root";
import OAuthEditor from "@/components/OAuthEditor";
import FilePassword from "@/components/file-password";
import PrivateLinkRedirect from "@/components/PrivateLinkRedirect";
import type { TFrameConfig, TFrameTheme } from "@docspace/shared/types/Frame";

const initialSearchParams: Awaited<RootPageProps["searchParams"]> = {
  fileId: undefined,
  fileid: undefined,
  version: undefined,
  doc: undefined,
  action: undefined,
  share: undefined,
  editorType: undefined,
  withoutGoBackText: undefined,
};

async function Page(props: RootPageProps) {
  const { searchParams: sp } = props;
  const searchParams = await sp;
  const {
    fileId,
    fileid,
    version,
    doc,
    action,
    share,
    editorType,
    error,
    locale,
    theme,
    is_file,
    editorGoBack,
    returnUrl,
    withoutGoBackText,
    isSDK,
  } = searchParams ?? initialSearchParams;

  const baseSdkConfig: TFrameConfig & {
    is_file?: boolean;
    isSDK?: boolean;
    withoutGoBackText?: boolean;
  } = {
    frameId: "",
    src: "",
    editorCustomization: { uiTheme: theme },
    editorGoBack,
    returnUrl,
    withoutGoBackText,
    editorType,
    id: fileId,
    locale,
    requestToken: share,
    theme: theme as TFrameTheme,
    is_file,
    isSDK,
  };

  const cookieStore = await cookies();
  const hdrs = await headers();

  const hostname = hdrs.get("x-forwarded-host");

  logger.info(
    `fileId: ${fileId ?? fileid}, action: ${action ?? "not set"}, isShare: ${!!share}, isAuth: ${!!cookieStore.get("asc_auth_key")?.value}, version: ${version ?? "not set"}, editorType: ${editorType ?? "not set"}, doc: ${doc ?? "not set"}, url: ${hostname} Start open file at edit`,
  );

  let type = editorType;

  const ua = hdrs.get("user-agent");
  const isMobileUserAgent = ua ? getSelectorsByUserAgent(ua).isMobile : false;

  if (ua && !type) {
    if (isMobileUserAgent) {
      type = "mobile";

      logger.debug(
        `file: ${fileId ?? fileid}, isShare: ${!!share}, isAuth: ${!!cookieStore.get("asc_auth_key")?.value}, Open mobile view`,
      );
    }
  }

  logger.debug(
    `fileId: ${fileId ?? fileid}, isShare: ${!!share}, isAuth: ${!!cookieStore.get("asc_auth_key")?.value}, Start get data for open file`,
  );

  const data = await getData(
    fileId ?? fileid ?? "",
    version,
    doc,
    action,
    share,
    type,
  );

  const isOAuth =
    (searchParams as { auth?: string } | undefined)?.auth === "oauth";

  if (isOAuth && !data.config) {
    return (
      <OAuthEditor
        fileId={fileId ?? fileid ?? ""}
        version={version}
        doc={doc}
        action={action}
        editorType={type}
        baseSdkConfig={baseSdkConfig}
      />
    );
  }

  if (data.error?.status === "access-denied" && share) {
    const roomData = await validatePublicRoomKey(share, fileId ?? fileid ?? "");
    if (!roomData) {
      logger.error(
        `fileId: ${fileId ?? fileid}, isShare: ${!!share}, isAuth: ${!!cookieStore.get("asc_auth_key")?.value}, Wrong share key`,
      );
      return;
    }
    const { status } = roomData.response;

    // Spec: private-rooms/file-operations, "A visitor opens an external link without an account"
    if (roomData.response.isPrivate) {
      return <PrivateLinkRedirect path={getPrivateLinkPagePath(share)} />;
    }

    if (status === ValidationStatus.Password) {
      logger.debug(
        `fileId: ${fileId ?? fileid}, isShare: ${!!share}, isAuth: ${!!cookieStore.get("asc_auth_key")?.value}, Open file password component`,
      );
      return (
        <FilePassword validationData={roomData.response} shareKey={share} />
      );
    }
  }

  const isEmbedded = editorType === "embedded";
  const isDeepLinkPossible = !isSDK && !isEmbedded;

  // The personal choice from the profile applies only to a signed-in user on a
  // phone or a tablet; other desktop opens skip the call. An iPad sends a Mac
  // user agent, so a Mac counts too: without the value the client would ask on
  // the iPad every time.
  const readsUserDeepLinkMode =
    isDeepLinkPossible && !!data.user && mayBeMobileUserAgent(ua);

  // Both are read at once so a phone open does not wait for two requests in a
  // row; the personal mode is then used only while the portal mode leaves the
  // choice to the user.
  const [deepLinkSettings, filesSettings] = await Promise.all([
    isDeepLinkPossible ? getDeepLinkSettings() : null,
    readsUserDeepLinkMode ? getFilesSettings(share) : undefined,
  ]);

  const userDeepLinkMode =
    readsUserDeepLinkMode &&
    deepLinkSettings?.handlingMode === DeepLinkType.Choice
      ? (filesSettings?.deepLinkHandlingMode ?? DeepLinkType.Choice)
      : undefined;

  if (data.error?.status === "not-found" && error) {
    data.error.message = error;
  }

  let url = data.config?.editorUrl ?? data.error?.editorUrl;
  const urlQuery = url?.includes("?") ? `?${url.split("?")[1]}` : "";
  url = url?.replace(urlQuery, "");

  if (url && !url.endsWith("/")) url += "/";

  const docApiUrl = `${url}web-apps/apps/api/documents/api.js${urlQuery}`;

  if (isSDK) {
    delete data.config?.editorConfig?.embedded?.embedUrl;
    delete data.config?.editorConfig?.embedded?.shareUrl;
  }

  if (urlQuery) {
    if (data.config?.editorUrl) {
      data.config.editorUrl = data.config?.editorUrl.replace(urlQuery, "");
    }

    if (data.error?.editorUrl) {
      data.error.editorUrl = data.config?.editorUrl.replace(urlQuery, "");
    }
  }

  logger.debug(
    `fileId: ${fileId ?? fileid}, isShare: ${!!share}, isAuth: ${!!cookieStore.get("asc_auth_key")?.value}, docApiUrl: ${docApiUrl}, url: ${hostname} Open file`,
  );

  return (
    <>
      {url ? (
        <script id="onlyoffice-api-script" async src={docApiUrl} />
      ) : null}
      <Root
        {...data}
        shareKey={share}
        baseSdkConfig={baseSdkConfig}
        deepLinkSettings={deepLinkSettings?.handlingMode}
        userDeepLinkMode={userDeepLinkMode}
      />
    </>
  );
}

export default Page;
