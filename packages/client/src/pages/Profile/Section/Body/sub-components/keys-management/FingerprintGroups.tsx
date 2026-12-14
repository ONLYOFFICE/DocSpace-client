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

import { splitFingerprint } from "@docspace/shared/services/encryption/fingerprint";

import styles from "./KeysManagement.module.scss";

// Lines of four groups, each of two halves, so a narrow screen breaks a
// line between its halves and never elsewhere.
const fingerprintLines = (groups: string[]) => {
  const halves: string[][] = [];
  for (let i = 0; i < groups.length; i += 2) halves.push(groups.slice(i, i + 2));
  const lines: string[][][] = [];
  for (let i = 0; i < halves.length; i += 2) lines.push(halves.slice(i, i + 2));
  return lines;
};

/** A fingerprint in groups of eight; a selection copies them on one line. */
export const FingerprintGroups = ({ fingerprint }: { fingerprint: string }) => (
  <span
    onCopy={(event) => {
      event.clipboardData.setData(
        "text/plain",
        splitFingerprint(fingerprint).join(" "),
      );
      event.preventDefault();
    }}
  >
    {fingerprintLines(splitFingerprint(fingerprint)).map((line, lineIndex) => (
      <React.Fragment key={lineIndex}>
        {lineIndex > 0 ? " " : null}
        <span className={styles.fingerprintLine}>
          {line.map((half, halfIndex) => (
            <React.Fragment key={halfIndex}>
              {halfIndex > 0 ? " " : null}
              <span className={styles.fingerprintHalf}>
                {half.map((group, index) => (
                  <React.Fragment key={`${index}-${group}`}>
                    {index > 0 ? " " : null}
                    <span
                      className={styles.fingerprintGroup}
                      data-testid="key_fingerprint_group"
                    >
                      {group}
                    </span>
                  </React.Fragment>
                ))}
              </span>
            </React.Fragment>
          ))}
        </span>
      </React.Fragment>
    ))}
  </span>
);
