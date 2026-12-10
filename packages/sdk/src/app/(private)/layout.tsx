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

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getAppEnabled } from "@/api/apps";
import { getSelf } from "@/api/people";
import { FILTER_HEADER, PATHNAME_HEADER } from "@/utils/constants";

import PrivateRoomsNotAvailable from "./_components/not-available";
import PrivateRoomsOptInSource from "./_components/opt-in/PrivateRoomsOptInSource";
import {
  hasPrivateRoomsOptIn,
  PRIVATE_ROOMS_PARAM,
} from "./_utils/private-rooms-opt-in";

export const dynamic = "force-dynamic";

const PRIVATE_ROOMS_APP_ID = "e2e-rooms";

const FORWARDED_PARAMS = [
  "id",
  "showMenu",
  "infoPanelVisible",
  "disableActionButton",
  "downloadToEvent",
  "headerOffset",
  "headerHeight",
  "sortBy",
  "sortOrder",
  "count",
  "page",
  "theme",
  "locale",
  "stylesUrl",
  PRIVATE_ROOMS_PARAM,
];

export default async function PrivateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const hdrs = await headers();

  const filterHeader = hdrs.get(FILTER_HEADER) || "";
  const filterParams = new URLSearchParams(filterHeader);

  // Spec: private-rooms/sdk-surface, "SDK private surface honours the opt-in"
  if (!hasPrivateRoomsOptIn(filterParams)) return <PrivateRoomsNotAvailable />;

  const providerName = filterParams.get("providerName") || "";

  // The state of the app is asked with the user, not after: a page of the
  // section waits for one answer, not for two in a row.
  const [user, appEnabled] = await Promise.all([
    getSelf(),
    getAppEnabled(PRIVATE_ROOMS_APP_ID),
  ]);

  if (!user && providerName) {
    const inviteKey = filterParams.get("inviteKey") || "";
    const emplType = filterParams.get("emplType") || "";
    const uid = filterParams.get("uid") || "";

    const proto = hdrs.get("x-forwarded-proto") || "https";
    const host = hdrs.get("x-forwarded-host") || hdrs.get("host") || "";
    const pathname = hdrs.get(PATHNAME_HEADER) ?? "/encrypted-rooms";

    const returnParams = new URLSearchParams();
    for (const key of FORWARDED_PARAMS) {
      const value = filterParams.get(key);
      if (value) returnParams.set(key, value);
    }
    const returnQs = returnParams.toString();
    const successRedirectURL = `${proto}://${host}/sdk${pathname}${returnQs ? `?${returnQs}` : ""}`;

    const authParams = new URLSearchParams();
    authParams.set("providerName", providerName);
    if (inviteKey) authParams.set("inviteKey", inviteKey);
    if (emplType) authParams.set("emplType", emplType);
    if (uid) authParams.set("uid", uid);
    authParams.set("successRedirectURL", successRedirectURL);

    redirect(`/auth?${authParams.toString()}`);
  }

  // Spec: private-rooms/sdk-surface, "SDK private surface follows the E2E rooms app"
  if (user && appEnabled === false) {
    return <PrivateRoomsNotAvailable />;
  }

  return <PrivateRoomsOptInSource>{children}</PrivateRoomsOptInSource>;
}
