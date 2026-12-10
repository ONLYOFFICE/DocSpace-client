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

import React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { frameCallEvent, getFrameId } from "@docspace/shared/utils/common";

import { useSdkMethods } from "@/providers/sdkMethods";

import { withPrivateRoomsOptInWhen } from "../_utils/private-rooms-opt-in";
import { usePrivateRoomsOptIn } from "./usePrivateRoute";

export type PrivateFrameSection = "rooms" | "archive";

export const sectionFromPathname = (pathname: string): PrivateFrameSection =>
  pathname.startsWith("/encrypted-rooms/archive") ? "archive" : "rooms";

// Spec: private-rooms/sdk-surface, "Frame events carry no item of a private room".
export const withoutSearchText = (query: string): string => {
  const params = new URLSearchParams(query);
  if (!params.has("search") && !params.has("filterValue")) return query;
  params.delete("search");
  params.delete("filterValue");
  const rest = params.toString();
  return rest ? `?${rest}` : "";
};

export const usePrivateFrameBridge = () => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const optedIn = usePrivateRoomsOptIn();

  const appReadySent = React.useRef(false);
  React.useEffect(() => {
    if (appReadySent.current) return;
    appReadySent.current = true;
    frameCallEvent({ event: "onAppReady", data: { frameId: getFrameId() } });
  }, []);

  const section = sectionFromPathname(pathname ?? "");
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    frameCallEvent({
      event: "onNavigate",
      data: {
        section,
        pathname: window.location.pathname,
        search: withoutSearchText(window.location.search),
      },
    });
  }, [section, pathname, searchParams]);

  useSdkMethods({
    navigateSection: (data) => {
      const sec = (data as { section?: string } | undefined)?.section;
      if (sec === "archive") {
        router.replace(withPrivateRoomsOptInWhen("/encrypted-rooms/archive", optedIn));
      } else if (sec === "rooms") {
        router.replace(withPrivateRoomsOptInWhen("/encrypted-rooms", optedIn));
      } else {
        throw new Error(`Unknown section: ${String(sec)}`);
      }
      return { section: sec };
    },
  });
};

export default usePrivateFrameBridge;
