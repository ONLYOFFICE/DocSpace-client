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

import type { TFunction } from "i18next";

import {
  CryptoError,
  EncryptedCreateError,
  InvalidFormatError,
  InvalidPassphraseError,
  InvalidRecoveryPhraseError,
  KeyCheckUnavailableError,
  KeyNotFoundError,
  KeyReplacedError,
  NoAccessError,
  UnsupportedSuiteError,
  UnsupportedVersionError,
  WebCryptoUnavailableError,
} from "./errors";
import { OrganizationKeyNotTrustedError } from "./recovery-key-sender";
import { hasActiveRecoveryKey } from "../../context/recovery-key";

/**
 * The message of an encryption error that has a message of its own, or null
 * for an error only the general Common:EncryptionError describes.
 */
export function getSpecificEncryptionErrorMessage(
  t: TFunction,
  error: unknown,
): string | null {
  if (error instanceof EncryptedCreateError) {
    return error.code === "UNSUPPORTED_EXTENSION"
      ? t("Common:PrivateRoomCreateNotSupported", {
          extension: error.extension,
        })
      : t("Common:EncryptionKeysNotConfigured");
  }
  if (error instanceof WebCryptoUnavailableError) {
    return t("Common:EncryptionRequiresHttps");
  }
  if (error instanceof InvalidPassphraseError) {
    return t("Common:InvalidPassphrase");
  }
  if (error instanceof InvalidRecoveryPhraseError) {
    return t("Common:InvalidRecoveryPhrase");
  }
  if (error instanceof InvalidFormatError) {
    return t("Common:EncryptionInvalidKeyFile");
  }
  if (
    error instanceof UnsupportedVersionError ||
    error instanceof UnsupportedSuiteError
  ) {
    return t("Common:EncryptionUnsupportedKeyVersion");
  }
  // Spec: private-rooms/file-operations, "A file without a wrap for the user is reported as no access"
  if (error instanceof NoAccessError) {
    return t("Common:EncryptedFileNoAccessYet");
  }
  if (error instanceof KeyReplacedError) {
    return hasActiveRecoveryKey()
      ? t("Common:EncryptedFileKeyReplacedWithRecoveryKey")
      : t("Common:EncryptedFileKeyReplaced");
  }
  if (error instanceof KeyNotFoundError) {
    return t("Common:NoEncryptionKey");
  }
  if (error instanceof KeyCheckUnavailableError) {
    return t("Common:EncryptedKeyCheckFailed");
  }
  return null;
}

/**
 * What to do about a file the organization issued that does not open here, or
 * null for another error. For the client only: the SDK shows nothing of it.
 */
// Spec: private-rooms/file-operations, "A file the organization issued says why it does not open"
export function getIssuedFileHint(t: TFunction, error: unknown): string | null {
  if (!(error instanceof OrganizationKeyNotTrustedError)) return null;
  return error.entryClosed
    ? t("Common:EncryptedFileIssuedClosedHint")
    : t("Common:EncryptedFileIssuedUnconfirmedHint");
}

export function getEncryptionErrorMessage(
  t: TFunction,
  error: unknown,
): string {
  return (
    getSpecificEncryptionErrorMessage(t, error) ?? t("Common:EncryptionError")
  );
}

/**
 * The message of a failed encrypted copy, download or open: the key of an
 * encryption error, the server's own message, or Common:EncryptedOperationFailed.
 */
export function getEncryptedOperationErrorMessage(
  t: TFunction,
  error: unknown,
): string {
  if (error instanceof CryptoError) return getEncryptionErrorMessage(t, error);
  const serverMessage = (
    error as { response?: { data?: { error?: { message?: unknown } } } }
  )?.response?.data?.error?.message;
  if (typeof serverMessage === "string" && serverMessage) return serverMessage;
  return t("Common:EncryptedOperationFailed");
}
