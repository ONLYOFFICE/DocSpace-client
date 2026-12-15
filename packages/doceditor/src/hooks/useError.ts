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

import { combineUrl } from "@docspace/shared/utils/combineUrl";
import { frameCallCommand } from "@docspace/shared/utils/common";
import { keepPageForLogin } from "@docspace/shared/utils/referenceUrl";

import { TError } from "@/types";

interface UseErrorProps {
  error?: TError;
  editorUrl?: string;
  isSDK?: boolean;
}

const useError = ({ error, editorUrl, isSDK }: UseErrorProps) => {
  React.useEffect(() => {
    if (error?.message === "unauthorized" && !isSDK) {
      keepPageForLogin();

      window.open(
        combineUrl(window.ClientConfig?.proxy?.url, "/login"),
        "_self",
      );
    }
    if (error?.message === "unavailable") {
      window.open(
        combineUrl(window.ClientConfig?.proxy?.url, "/unavailable"),
        "_self",
      );
    }

    if (error?.message === "restore-backup") {
      window.open(
        combineUrl(window.ClientConfig?.proxy?.url, "/preparation-portal"),
        "_self",
      );
    }
  }, [error, isSDK]);

  React.useEffect(() => {
    if (error?.status === 402) {
      const portalUrl = window.location.origin;

      window.history.pushState({}, "false", portalUrl);
      document.location.reload();
    } else {
      const tempElm = document.getElementById("loader");

      const isLoadingDocumentError = !!error;
      const isLoadedDocument = !error && editorUrl;

      if (tempElm && (isLoadingDocumentError || isLoadedDocument))
        tempElm.outerHTML = "";

      if (isLoadingDocumentError) frameCallCommand("setIsLoaded");
    }
  }, [editorUrl, error]);

  const getErrorMessage = React.useCallback(() => {
    if (typeof error !== "string") return error?.message;

    return error;
  }, [error]);

  return { getErrorMessage };
};

export default useError;
