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

import Script from "next/script";

import { getStaticHash } from "@docspace/shared/utils/static-hash";

const browserDetectorHash = getStaticHash("browserDetector.js");
const configHash = getStaticHash("config.json");

const Scripts = () => {
  return (
    <>
      <Script
        id="browser-detector"
        src={`/static/scripts/browserDetector.js?hash=${browserDetectorHash}`}
      />

      <Script id="portal-config" strategy="beforeInteractive">
        {`
          console.log("It's DocEditor INIT");

          (function () {
            if (typeof Node !== "function" || !Node.prototype) return;

            var originalRemoveChild = Node.prototype.removeChild;
            Node.prototype.removeChild = function (child) {
              if (child && child.parentNode !== this) {
                if (child.parentNode) return child.parentNode.removeChild(child);
                return child;
              }
              return originalRemoveChild.apply(this, arguments);
            };

            var originalInsertBefore = Node.prototype.insertBefore;
            Node.prototype.insertBefore = function (newNode, referenceNode) {
              if (referenceNode && referenceNode.parentNode !== this) {
                return originalInsertBefore.call(this, newNode, null);
              }
              return originalInsertBefore.apply(this, arguments);
            };
          })();

          // Mark as frame when loaded with a share/key token or inside an SDK
          // frame so the axiosClient 401 handler does not redirect to login.
          (function() {
            var sp = new URLSearchParams(window.location.search);
            if (sp.has("share") || sp.has("key") || sp.get("isSDK") === "true") {
              window.ClientConfig = window.ClientConfig || {};
              window.ClientConfig.isFrame = true;
            }
          })();

          fetch("/static/scripts/config.json?hash=${configHash}")
            .then((response) => {
              if (!response.ok) {
                throw new Error("HTTP error " + response.status);
              }
              return response.json();
            })
            .then((config) => {
              window.ClientConfig = {
                ...window.ClientConfig,
                ...config,
              };

              if (
                window.navigator.userAgent.includes("ZoomWebKit") ||
                window.navigator.userAgent.includes("ZoomApps")
              ) {
                window.ClientConfig.editor = {
                  openOnNewPage: false,
                  requestClose: true,
                };
              }
            })
            .catch((e) => {
              console.error("Failed to load config:", e);
              window.ClientConfig = {
                ...window.ClientConfig,
                errorOnLoad: e,
              };
            });
          `}
      </Script>
    </>
  );
};

export default Scripts;
