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

import React from "react";
import { isMobile } from "react-device-detect";

import { TFile } from "@docspace/shared/api/files/types";
import { TSettings } from "@docspace/shared/api/settings/types";
import { DeepLinkType } from "@docspace/shared/enums";
import { readLinkSecret } from "@docspace/shared/services/private-room/private-link-visitor";

import { getDeepLink } from "../components/deep-link/DeepLink.helper";

export interface UseDeepLinkProps {
  settings?: TSettings;
  fileInfo?: TFile;
  email?: string;
  /** The portal mode (Settings -> Customization). */
  deepLinkSettings?: number;
  /** Whether a user is signed in; anonymous visitors have no profile. */
  isAuthenticated?: boolean;
  /** The signed-in user's mode from the profile. */
  userDeepLinkMode?: DeepLinkType;
}

const REMEMBERED_CHOICE_KEY = "defaultOpenDocument";

// The mode that applies while the portal leaves the choice to the user. A
// signed-in user's profile setting is the only source for them, so choosing
// "Always ask" in the profile really resets a remembered choice. Anonymous
// visitors (public links) have no profile and keep the choice they remembered
// on this device.
export const getPersonalDeepLinkMode = (
  isAuthenticated?: boolean,
  userDeepLinkMode?: DeepLinkType,
) => {
  if (isAuthenticated) return userDeepLinkMode ?? DeepLinkType.Choice;

  let remembered: string | null = null;
  try {
    remembered = localStorage.getItem(REMEMBERED_CHOICE_KEY);
  } catch {
    // Storage can be blocked; then nothing was remembered.
  }

  if (remembered === "app") return DeepLinkType.App;
  if (remembered === "web") return DeepLinkType.Web;
  return DeepLinkType.Choice;
};

export const rememberDeepLinkChoiceOnDevice = (mode: DeepLinkType) => {
  try {
    localStorage.setItem(
      REMEMBERED_CHOICE_KEY,
      mode === DeepLinkType.App ? "app" : "web",
    );
  } catch {
    // Storage can be blocked; the choice is then asked again next time.
  }
};

const useDeepLink = ({
  settings,
  fileInfo,
  email,
  deepLinkSettings,
  isAuthenticated,
  userDeepLinkMode,
}: UseDeepLinkProps) => {
  const [isShowDeepLink, setIsShowDeepLink] = React.useState(false);

  React.useEffect(() => {
    const androidID = settings?.deepLink?.androidPackageName;
    const iOSId = settings?.deepLink?.iosPackageId;
    const deepLinkUrl = settings?.deepLink?.url;
    const hasDeepLinkConfig = !!(androidID && iOSId && deepLinkUrl);
    const isAndroidWebView =
      window.navigator.userAgent.includes("AscAndroidWebView");

    const params = new URLSearchParams(window.location.search);
    const withoutRedirect = params.get("without_redirect");
    const isSDK = params.get("isSDK");
    const isEmbedded = params.get("editorType") === "embedded";
    // Spec: private-rooms/editor-integration, "A visitor of an external link is not offered the mobile app"
    if (
      params.get("share") &&
      (fileInfo?.encrypted || readLinkSecret(window.location.hash))
    ) {
      return;
    }

    if (
      isSDK ||
      isEmbedded ||
      !isMobile ||
      !hasDeepLinkConfig ||
      withoutRedirect ||
      isAndroidWebView
    ) {
      return;
    }

    // A portal that forces web or app overrides any personal choice.
    const portalMode = deepLinkSettings ?? DeepLinkType.Choice;
    const mode =
      portalMode === DeepLinkType.Choice
        ? getPersonalDeepLinkMode(isAuthenticated, userDeepLinkMode)
        : portalMode;

    // The choice screen is shown when the user is asked, and also when the
    // portal forces the app: it then offers the store in case the app is
    // missing. A personal "app" choice goes to the app without it.
    if (portalMode === DeepLinkType.App || mode === DeepLinkType.Choice) {
      setIsShowDeepLink(true);
    }

    if (mode === DeepLinkType.App) {
      getDeepLink(
        window.location.origin,
        email || "",
        fileInfo,
        settings?.deepLink,
        window.location.href,
        true,
      );
    }
  }, [
    fileInfo,
    settings?.deepLink,
    email,
    deepLinkSettings,
    isAuthenticated,
    userDeepLinkMode,
  ]);

  return { isShowDeepLink, setIsShowDeepLink };
};

export default useDeepLink;
