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

import {
  ClientManagementApi,
  ClientQueryingApi,
  OAuth2Api,
  ScopeManagementApi,
} from "@onlyoffice/docspace-api-sdk";

import { request } from "../client";
import {
  call,
  createSdkApi,
  sdkOptions,
  type TSdkRequestOptions,
} from "../sdk";

import { transformToClientProps } from "../../utils/oauth";
import { getCookie, setCookie } from "@onlyoffice/apps-ui-kit/utils/cookie";

import type {
  IClientProps,
  IClientResDTO,
  IClientListProps,
  IClientListDTO,
  TScope,
  IClientReqDTO,
  TConsentData,
  TConsentList,
  TGenerateDeveloperToken,
  TIntrospectDeveloperToken,
} from "../../utils/oauth/types";

const STORAGE_KEY = "x-signature";

const clientManagementApi = createSdkApi(ClientManagementApi);
const clientQueryingApi = createSdkApi(ClientQueryingApi);
const scopeManagementApi = createSdkApi(ScopeManagementApi);
const oauth2Api = createSdkApi(OAuth2Api);

const getOAuth2Headers = (): Record<string, string> => {
  const token = getCookie(STORAGE_KEY) || localStorage.getItem(STORAGE_KEY);

  if (!token) return {};

  return {
    [STORAGE_KEY]: token,
  };
};

const oauthOptions = (options: TSdkRequestOptions = {}) =>
  sdkOptions({ ...options, headers: getOAuth2Headers(), isOAuth: true });

const toClientRequest = (data: IClientReqDTO) => ({
  ...data,
  scopes: new Set(data.scopes),
  redirect_uris: new Set(data.redirect_uris),
  allowed_origins: new Set(data.allowed_origins),
});

export const getClient = async (clientId: string): Promise<IClientProps> => {
  const client = await call<IClientResDTO>(
    clientQueryingApi.getClient({ clientId }, oauthOptions()),
  );

  return transformToClientProps(client);
};

export const getClientList = async (
  page: number,
  limit: number,
  signal?: AbortSignal,
): Promise<IClientListProps> => {
  const data = await call<IClientListDTO>(
    clientQueryingApi.getClients(
      { limit },
      oauthOptions({ params: { page }, signal }),
    ),
  );

  return { ...data, data: data.data.map(transformToClientProps) };
};

export const addClient = async (
  dataParam: IClientReqDTO,
): Promise<IClientProps> => {
  const client = await call<IClientResDTO>(
    clientManagementApi.createClient(
      {
        createClientRequest: toClientRequest({
          ...dataParam,
          logout_redirect_uri: dataParam.website_url,
        }),
      },
      oauthOptions(),
    ),
  );

  return transformToClientProps(client);
};

export const updateClient = async (clientId: string, data: IClientReqDTO) => {
  await call(
    clientManagementApi.updateClient(
      { clientId, updateClientRequest: toClientRequest(data) },
      oauthOptions(),
    ),
  );
};

export const changeClientStatus = async (
  clientId: string,
  status: boolean,
): Promise<void> => {
  await call(
    clientManagementApi.changeActivation(
      { clientId, changeClientActivationRequest: { status } },
      oauthOptions(),
    ),
  );
};

export const regenerateSecret = async (
  clientId: string,
): Promise<{ client_secret: string }> => {
  return call(
    clientManagementApi.regenerateSecret({ clientId }, oauthOptions()),
  );
};

export const deleteClient = async (clientId: string): Promise<void> => {
  await call(clientManagementApi.deleteClient({ clientId }, oauthOptions()));
};

export const getScope = async (name: string): Promise<TScope> => {
  const hdrs = getOAuth2Headers();

  const scope = (await request(
    {
      method: "get",
      url: `/oauth2/scopes/${name}`,
      headers: hdrs,
    },
    false,
    true,
  )) as TScope;

  return scope;
};

export const getScopeList = async (signal?: AbortSignal): Promise<TScope[]> => {
  return call(scopeManagementApi.getScopes(oauthOptions({ signal })));
};

export const getJWTToken = () => {
  return call<string>(oauth2Api.generateJwtToken());
};

export function getOAuthJWTSignature(userId: string) {
  const token =
    getCookie(`${STORAGE_KEY}-${userId}`) ||
    localStorage.getItem(`${STORAGE_KEY}-${userId}`);

  if (!token) return;

  const tokenPayload = JSON.parse(
    window.atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
  );

  // Get the token's original expiration time
  const tokenExpDate = new Date(tokenPayload.exp * 1000); // Convert seconds to milliseconds

  // Check expired token
  if (tokenExpDate < new Date()) return;

  setCookie(STORAGE_KEY, token, { expires: tokenExpDate });
  localStorage.setItem(STORAGE_KEY, token);

  return token;
}

export async function setOAuthJWTSignature(userId: string) {
  const token = await getJWTToken();

  // Parse the token payload to extract information
  const tokenPayload = JSON.parse(
    window.atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
  );

  // Get the token's original expiration time
  const tokenExpDate = new Date(tokenPayload.exp * 1000); // Convert seconds to milliseconds

  setCookie(`${STORAGE_KEY}-${userId}`, token, { expires: tokenExpDate });
  setCookie(STORAGE_KEY, token, { expires: tokenExpDate });

  localStorage.setItem(`${STORAGE_KEY}-${userId}`, token);
  localStorage.setItem(STORAGE_KEY, token);

  return token;
}

export const getConsentList = async (
  page: number = 0,
  limit: number = 50,
): Promise<TConsentList & { consents: IClientProps[] }> => {
  const consentList = await call<TConsentList>(
    clientQueryingApi.getConsents({ limit }, oauthOptions({ params: { page } })),
  );

  const consents: IClientProps[] = [];

  consentList.data.forEach(
    ({ client, invalidated, modified_at }: TConsentData) => {
      if (!client) return;
      const consentClient: IClientResDTO = {
        ...client,
        client_secret: "",
        logout_redirect_uri: "",
      };

      const cl = transformToClientProps(consentClient);

      if (!invalidated) consents.push({ ...cl, modifiedOn: modified_at });
    },
  );

  return { ...consentList, consents };
};

export const revokeUserClient = async (clientId: string): Promise<void> => {
  await call(clientManagementApi.revokeUserClient({ clientId }, oauthOptions()));
};

export const onOAuthSubmit = async (
  clientId: string,
  clientState: string,
  scope: string[],
  userId: string,
) => {
  const hdrs = getOAuth2Headers();

  const formData = new FormData();

  const token = getOAuthJWTSignature(userId);

  if (!token) await setOAuthJWTSignature(userId);

  formData.append("client_id", clientId);
  formData.append("state", clientState);

  scope.forEach((s) => {
    formData.append("scope", s);
  });

  return request(
    {
      method: "post",
      url: `/oauth2/authorize`,
      data: formData,
      withRedirect: true,
      headers: {
        "X-Disable-Redirect": "true",
        ...hdrs,
      },
    },
    false,
    true,
  );
};

export const onOAuthCancel = async (
  clientId: string,
  clientState: string,
  userId: string,
) => {
  const hdrs = getOAuth2Headers();

  const formData = new FormData();

  const token = getOAuthJWTSignature(userId);

  if (!token) await setOAuthJWTSignature(userId);

  formData.append("client_id", clientId);
  formData.append("state", clientState);

  return request(
    {
      method: "post",
      url: `/oauth2/authorize`,
      data: formData,
      withRedirect: true,
      headers: {
        "X-Disable-Redirect": "true",
        ...hdrs,
      },
    },
    false,
    true,
  );
};

export const generateDevelopToken = (
  client_id: string,
  client_secret: string,
  scopes: string[],
): Promise<TGenerateDeveloperToken> | undefined => {
  const hdrs = getOAuth2Headers();

  const params = new URLSearchParams();
  params.append("grant_type", "personal_access_token");
  params.append("client_id", client_id);
  params.append("client_secret", client_secret);
  params.append("scope", scopes.join(" "));

  return request<TGenerateDeveloperToken>(
    {
      method: "post",
      url: "/oauth2/token",
      data: params,
      headers: {
        "X-Disable-Redirect": "true",
        ...hdrs,
      },
    },
    false,
    true,
  );
};

export const revokeDeveloperToken = (
  token: string,
  client_id: string,
  client_secret: string,
) => {
  const hdrs = getOAuth2Headers();

  const params = new URLSearchParams();
  params.append("token", token);
  params.append("client_id", client_id);
  params.append("client_secret", client_secret);

  return request(
    {
      method: "post",
      url: "/oauth2/revoke",
      data: params,
      headers: {
        ...hdrs,
      },
    },
    false,
    true,
  );
};

export const introspectDeveloperToken = (token: string) => {
  const hdrs = getOAuth2Headers();

  const params = new URLSearchParams();
  params.append("token", token);

  return request<TIntrospectDeveloperToken>(
    {
      method: "post",
      url: "/oauth2/introspect",
      data: params,
      headers: { ...hdrs },
    },
    false,
    true,
  );
};
