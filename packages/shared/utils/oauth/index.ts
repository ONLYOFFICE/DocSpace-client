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

import crypto from "crypto-js";
import sha256 from "crypto-js/sha256";

import { TTranslation } from "../../types";
import { AuthenticationMethod, ScopeGroup, ScopeType } from "../../enums";
import {
  IClientResDTO,
  IClientReqDTO,
  IClientProps,
  TScope,
  TFilteredScopes,
} from "./types";

export const transformToClientProps = (
  clientDto: IClientResDTO,
): IClientProps => {
  const {
    client_id,
    client_secret,
    description,
    terms_url,
    policy_url,
    logo,
    authentication_methods,
    redirect_uris,
    logout_redirect_uri,
    scopes,
    tenant,
    invalidated,
    name,
    enabled,
    created_on,
    created_by,
    modified_by,
    modified_on,
    website_url,
    allowed_origins,
    creator_avatar,
    creator_display_name,
    is_public,
  } = clientDto;

  const client: IClientProps = {
    clientId: client_id,
    clientSecret: client_secret,
    description,
    termsUrl: terms_url,
    policyUrl: policy_url,
    logo,
    authenticationMethods: authentication_methods,
    redirectUris: redirect_uris,
    logoutRedirectUri: logout_redirect_uri,
    scopes,
    tenant,
    invalidated,
    name,
    enabled,
    createdBy: created_by,
    createdOn: created_on,
    modifiedBy: modified_by,
    modifiedOn: modified_on,
    websiteUrl: website_url,
    allowedOrigins: allowed_origins,
    creatorAvatar: creator_avatar,
    creatorDisplayName: creator_display_name,
    isPublic: is_public,
  };

  return client;
};

export const transformToClientReqDTO = (
  clientProps: IClientProps,
): IClientReqDTO => {
  const {
    name,
    description,
    termsUrl: terms_url,
    policyUrl: policy_url,
    logo,
    authenticationMethods,
    redirectUris: redirect_uris,
    logoutRedirectUri: logout_redirect_uri,
    scopes,
    websiteUrl,
    allowedOrigins,
    isPublic,
  } = clientProps;

  const client: IClientReqDTO = {
    name,
    description,
    logo,
    redirect_uris,
    logout_redirect_uri,
    terms_url,
    policy_url,
    is_public: isPublic,
    scopes,
    allow_pkce: authenticationMethods.includes(AuthenticationMethod.none),
    website_url: websiteUrl,
    allowed_origins: allowedOrigins,
  };

  return client;
};

export const getScopeTKeyDescription = (
  group: ScopeGroup,
  type: ScopeType,
  t: TTranslation,
) => {
  switch (group) {
    case ScopeGroup.files:
      if (type === ScopeType.read) return t("Common:OAuthFilesReadDescription");
      return t("Common:OAuthFilesWriteDescription");
    case ScopeGroup.accounts:
    case ScopeGroup.contacts:
      if (type === ScopeType.read)
        return t("Common:OAuthAccountsReadDescription");
      return t("Common:OAuthAccountsWriteDescription");
    case ScopeGroup.profiles:
      if (type === ScopeType.read)
        return t("Common:OAuthProfilesReadDescription");
      return t("Common:OAuthProfilesWriteDescription");
    case ScopeGroup.rooms:
      if (type === ScopeType.read) return t("Common:OAuthRoomsReadDescription");
      return t("Common:OAuthRoomsWriteDescription");
    case ScopeGroup.ai:
      if (type === ScopeType.read) return t("Common:OAuthAiReadDescription");
      return t("Common:OAuthAiWriteDescription");
    case ScopeGroup.openid:
      return t("Common:OAuthOpenidOpenidDescription");
    default:
      return "";
  }
};

export const getScopeTKeyName = (group: ScopeGroup, t: TTranslation) => {
  switch (group) {
    case ScopeGroup.files:
      return t("Common:OAuthFilesName");
    case ScopeGroup.accounts:
    case ScopeGroup.contacts:
      return t("Common:OAuthAccountsName");
    case ScopeGroup.profiles:
      return t("Common:OAuthProfilesName");
    case ScopeGroup.rooms:
      return t("Common:OAuthRoomsName");
    case ScopeGroup.ai:
      return t("Common:OAuthAiName");
    case ScopeGroup.openid:
      return t("Common:OAuthOpenidName");
    default:
      return "";
  }
};

export const filterScopeByGroup = (
  checkedScopes: string[],
  scopes: TScope[],
  t: TTranslation,
) => {
  const filteredScopes: TFilteredScopes = {};

  scopes.forEach((scope) => {
    const isChecked = checkedScopes.includes(scope.name);
    const isRead = ScopeType.read === scope.type;

    const tKey = getScopeTKeyDescription(scope.group, scope.type, t);
    const read = isRead ? { ...scope, tKey } : ({} as TScope);
    const write = !isRead ? { ...scope, tKey } : ({} as TScope);

    if (scope.group === ScopeGroup.openid) {
      filteredScopes[scope.group] = {
        isChecked,
        checkedType: isChecked ? scope.type : undefined,
        read: write,
        write: undefined,
      };

      return;
    }

    if (filteredScopes[scope.group]) {
      if (isRead) {
        filteredScopes[scope.group].read = read;
        if (!filteredScopes[scope.group].isChecked && isChecked) {
          filteredScopes[scope.group].isChecked = isChecked;
          filteredScopes[scope.group].checkedType = ScopeType.read;
        }
      } else {
        filteredScopes[scope.group].write = write;
        if (isChecked) {
          filteredScopes[scope.group].isChecked = isChecked;
          filteredScopes[scope.group].checkedType = ScopeType.write;
        }
      }
    } else {
      filteredScopes[scope.group] = {
        isChecked,
        checkedType: isChecked ? scope.type : undefined,
        read,
        write,
      };
    }
  });

  return filteredScopes;
};

export function generatePKCEPair() {
  const NUM_OF_BYTES = 36; // Total of 44 characters (1 Bytes = 2 char) (standard states that: 43 chars <= verifier <= 128 chars)
  // const HASH_ALG = "sha256";

  const randomVerifier = crypto.lib.WordArray.random(NUM_OF_BYTES).toString();
  const hash = sha256(randomVerifier).toString(crypto.enc.Base64);

  const challenge = hash
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, ""); // Clean base64 to make it URL safe

  return { verifier: randomVerifier, challenge };
}
