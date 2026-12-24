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

import { WebhooksApi } from "@onlyoffice/docspace-api-sdk";

import { call, createSdkApi } from "../sdk";

const webhooksApi = createSdkApi(WebhooksApi);

type TWebhookState = {
  id: number;
  name: string;
  uri: string;
  enabled: boolean;
  ssl?: boolean;
};

type TWebhooksJournalParams = {
  configId?: number | string;
  eventId?: number | string;
  count?: number;
  startIndex?: number;
  deliveryFrom?: string;
  deliveryTo?: string;
  groupStatus?: number;
};

const toWebhookConfig = (
  name: string,
  uri: string,
  secretKey: string | undefined,
  ssl: boolean | undefined,
  triggers: number | string | undefined,
  targetId: string | undefined,
) => {
  const triggerSet: object = { triggers: Number(triggers) };

  return { name, uri, secretKey, enabled: true, ssl, targetId, ...triggerSet };
};

export function createWebhook(
  name: string,
  uri: string,
  secretKey?: string,
  ssl?: boolean,
  triggers?: number | string,
  targetId?: string,
) {
  return call(
    webhooksApi.createWebhook({
      createWebhooksConfigRequestDto: toWebhookConfig(
        name,
        uri,
        secretKey,
        ssl,
        triggers,
        targetId,
      ),
    }),
  );
}

export function getAllWebhooks(signal?: AbortSignal) {
  return call(webhooksApi.getTenantWebhooks({ signal }));
}

export function updateWebhook(
  id: number,
  name: string,
  uri: string,
  secretKey?: string,
  ssl?: boolean,
  triggers?: number | string,
  targetId?: string,
) {
  return call(
    webhooksApi.updateWebhook({
      updateWebhooksConfigRequestDto: {
        id,
        ...toWebhookConfig(name, uri, secretKey, ssl, triggers, targetId),
      },
    }),
  );
}

export function toggleEnabledWebhook({
  id,
  name,
  uri,
  enabled,
}: TWebhookState) {
  return call(
    webhooksApi.enableWebhook({
      updateWebhooksConfigRequestDto: { id, name, uri, enabled: !enabled },
    }),
  );
}

export function removeWebhook(id: number) {
  return call(webhooksApi.removeWebhook({ id }));
}

export function getWebhooksJournal({
  configId,
  eventId,
  count,
  startIndex,
  deliveryFrom,
  deliveryTo,
  groupStatus,
}: TWebhooksJournalParams) {
  const statusSet: object = groupStatus ? { groupStatus } : {};

  return call(
    webhooksApi.getWebhooksLogs({
      configId: configId ? Number(configId) : undefined,
      eventId: eventId ? Number(eventId) : undefined,
      count: count || undefined,
      startIndex: startIndex || undefined,
      deliveryFrom: deliveryFrom || undefined,
      deliveryTo: deliveryTo || undefined,
      ...statusSet,
    }),
  );
}

export function retryWebhook(webhookId: number | string) {
  return call(webhooksApi.retryWebhook({ id: Number(webhookId) }));
}

export function retryWebhooks(webhooksIds: number[]) {
  return call(
    webhooksApi.retryWebhooks({ webhookRetryRequestDto: { ids: webhooksIds } }),
  );
}

export function getWebhookTriggers() {
  return call(webhooksApi.getWebhookTriggers());
}
