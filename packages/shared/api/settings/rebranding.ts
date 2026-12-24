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

import type { AxiosRequestConfig } from "axios";
import { CommonSettingsApi, RebrandingApi } from "@onlyoffice/docspace-api-sdk";

import type {
  ILogo,
  IWhiteLabelData,
} from "../../pages/Branding/WhiteLabel/WhiteLabel.types";
import type { Nullable } from "../../types";
import { call, createSdkApi, sdkOptions } from "../sdk";
import type {
  TAdditionalResources,
  TCompanyInfo,
  TGetColorTheme,
} from "./types";

type THeaders = Nullable<AxiosRequestConfig["headers"]>;

type TThemeColors = { accent: string; buttons: string };

type TAppearanceThemeData = {
  theme?: {
    id?: number;
    name?: string;
    main: TThemeColors;
    text: TThemeColors;
  };
  selected?: number;
};

const commonSettingsApi = createSdkApi(CommonSettingsApi);
const rebrandingApi = createSdkApi(RebrandingApi);

const getDefaultParams = (isManagement: boolean) =>
  isManagement ? { isDefault: true } : {};

export function getAppearanceTheme(headers: THeaders = null) {
  return call<TGetColorTheme>(
    commonSettingsApi.getPortalColorTheme(
      sdkOptions({ skipRedirect: true, ...(headers ? { headers } : {}) }),
    ),
  );
}

export function sendAppearanceTheme(data: TAppearanceThemeData) {
  return call<TGetColorTheme>(
    commonSettingsApi.savePortalColorTheme({
      customColorThemesSettingsRequestDto: data,
    }),
  );
}

export function deleteAppearanceTheme(id: number) {
  return call<TGetColorTheme>(commonSettingsApi.deletePortalColorTheme({ id }));
}

export function getLogoUrls(
  headers: THeaders = null,
  isManagement: boolean = false,
  signal?: AbortSignal,
) {
  return call<ILogo[]>(
    rebrandingApi.getWhiteLabelLogos(
      getDefaultParams(isManagement),
      sdkOptions({
        skipRedirect: true,
        signal,
        ...(headers ? { headers } : {}),
      }),
    ),
  );
}

export function getIsDefaultWhiteLabelLogos(
  isManagement: boolean = false,
  signal?: AbortSignal,
) {
  return call(
    rebrandingApi.getIsDefaultWhiteLabelLogos(
      getDefaultParams(isManagement),
      sdkOptions({ signal }),
    ),
  );
}

export function restoreWhiteLabelLogos(isManagement: boolean = false) {
  return call<boolean>(
    rebrandingApi.restoreWhiteLabelLogos(getDefaultParams(isManagement)),
  );
}

export function setWhiteLabelLogos(
  data: Partial<IWhiteLabelData>,
  isManagement: boolean = false,
) {
  return call<boolean>(
    rebrandingApi.saveWhiteLabelSettings({
      ...getDefaultParams(isManagement),
      whiteLabelRequestDto: data,
    }),
  );
}

export function setBrandName(
  data: Partial<IWhiteLabelData>,
  isManagement: boolean = false,
) {
  return call<boolean>(
    rebrandingApi.saveWhiteLabelLogoText({
      ...getDefaultParams(isManagement),
      whiteLabelRequestDto: data,
    }),
  );
}

export function getBrandName(
  isManagement: boolean = false,
  signal?: AbortSignal,
) {
  return call<string>(
    rebrandingApi.getWhiteLabelLogoText(
      getDefaultParams(isManagement),
      sdkOptions({ signal }),
    ),
  );
}

export function setCompanyInfoSettings(
  address: string,
  companyName: string,
  email: string,
  phone: string,
  site: string,
  hideAbout: boolean,
) {
  return call<boolean>(
    rebrandingApi.saveCompanyWhiteLabelSettings({
      companyWhiteLabelSettingsRequestDto: {
        settings: { address, companyName, email, phone, site, hideAbout },
      },
    }),
  );
}

export function getCompanyInfoSettings() {
  return call<TCompanyInfo>(rebrandingApi.getCompanyWhiteLabelSettings());
}

export function restoreCompanyInfoSettings() {
  return call(rebrandingApi.deleteCompanyWhiteLabelSettings());
}

export function setAdditionalResources({
  startDocsEnabled,
  helpCenterEnabled,
  feedbackAndSupportEnabled,
  userForumEnabled,
  videoGuidesEnabled,
  licenseAgreementsEnabled,
}: TAdditionalResources) {
  return call<boolean>(
    rebrandingApi.saveAdditionalWhiteLabelSettings({
      additionalWhiteLabelSettingsRequestDto: {
        settings: {
          startDocsEnabled,
          helpCenterEnabled,
          feedbackAndSupportEnabled,
          userForumEnabled,
          videoGuidesEnabled,
          licenseAgreementsEnabled,
        },
      },
    }),
  );
}

export function getAdditionalResources() {
  return call<TAdditionalResources>(
    rebrandingApi.getAdditionalWhiteLabelSettings(),
  );
}

export function restoreAdditionalResources() {
  return call(rebrandingApi.deleteAdditionalWhiteLabelSettings());
}
