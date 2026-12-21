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

// Errors of the recovery key, apart from errors.ts: the editor library
// exports everything of that module.

import { CryptoError } from "./errors";

/** The words are no recovery secret: count, word list or checksum. */
export class InvalidRecoverySecretError extends CryptoError {
  constructor() {
    super("Invalid recovery secret", "INVALID_RECOVERY_SECRET");
    this.name = "InvalidRecoverySecretError";
  }
}

/** Registration asked for a key the generation step did not issue, or whose words were not confirmed. */
export class RecoveryKeyNotConfirmedError extends CryptoError {
  constructor() {
    super("Recovery key not issued or not confirmed", "RECOVERY_KEY_NOT_CONFIRMED");
    this.name = "RecoveryKeyNotConfirmedError";
  }
}

/** The server refused the caller's password as wrong. */
export class RecoveryKeyPasswordRefusedError extends CryptoError {
  constructor() {
    super("The caller's password was refused", "RECOVERY_KEY_PASSWORD_REFUSED");
    this.name = "RecoveryKeyPasswordRefusedError";
  }
}

/** The server blocks further attempts of the caller's password. */
export class RecoveryKeyPasswordBlockedError extends CryptoError {
  constructor() {
    super("The attempts of the caller's password are blocked", "RECOVERY_KEY_PASSWORD_BLOCKED");
    this.name = "RecoveryKeyPasswordBlockedError";
  }
}

/** The server's answer an error of a request carries: its status and its `error.type`. */
export const answerOf = (error: unknown) =>
  (error as { response?: { status?: number; data?: { error?: { type?: string } } } } | null)
    ?.response;

/** Which refusal of the caller's password an error is, by its `error.type` (RecoveryKeyManager.DemandPasswordAsync). */
export const passwordRefusalOf = (error: unknown): "refused" | "blocked" | null => {
  const answer = answerOf(error);
  if (answer?.status !== 403) return null;
  const type = answer.data?.error?.type;
  if (type === "ASC.Files.Core.Helpers.RecoveryKeyPasswordRefusedException") return "refused";
  if (type === "ASC.Files.Core.Helpers.RecoveryKeyPasswordBlockedException") return "blocked";
  return null;
};

/** The portal holds a recovery key other than the one just generated. */
export class PortalHasAnotherRecoveryKeyError extends CryptoError {
  constructor() {
    super("The portal has another recovery key", "PORTAL_HAS_ANOTHER_RECOVERY_KEY");
    this.name = "PortalHasAnotherRecoveryKeyError";
  }
}
