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

import { render } from "@testing-library/react";
import type { TFunction } from "i18next";
import { createElement } from "react";
import { describe, expect, it } from "vitest";

import { HasRecoveryKeyProvider } from "../../../context/recovery-key";

import {
  getEncryptionErrorMessage,
  getSpecificEncryptionErrorMessage,
} from "../error-i18n";
import {
  DecryptionError,
  KeyCheckUnavailableError,
  KeyNotFoundError,
  NoAccessError,
  KeyReplacedError,
} from "../errors";

const t = ((key: string) => key) as unknown as TFunction;

describe("A file without a wrap for the user is reported as no access", () => {
  it("Key holder without a wrap", () => {
    const message = getEncryptionErrorMessage(t, new NoAccessError("user-1"));

    expect(message).toBe("Common:EncryptedFileNoAccessYet");
    expect(message).not.toBe("Common:NoAccessToEncryptedFile");
  });

  it("keeps the missing-key message for a missing key", () => {
    expect(getEncryptionErrorMessage(t, new KeyNotFoundError())).toBe(
      "Common:NoEncryptionKey",
    );
  });
});

describe("A peer key that could not be checked is reported per operation", () => {
  it("Download, copy or preview with a sender key that could not be checked", () => {
    expect(getEncryptionErrorMessage(t, new KeyCheckUnavailableError())).toBe(
      "Common:EncryptedKeyCheckFailed",
    );
  });
});

describe("getSpecificEncryptionErrorMessage", () => {
  it("names an error that has a message of its own", () => {
    expect(getSpecificEncryptionErrorMessage(t, new NoAccessError("u"))).toBe(
      "Common:EncryptedFileNoAccessYet",
    );
  });

  it("Download of one such file", () => {
    expect(getSpecificEncryptionErrorMessage(t, new KeyReplacedError())).toBe(
      "Common:EncryptedFileKeyReplaced",
    );
  });

  it("returns null where only the general message applies", () => {
    expect(
      getSpecificEncryptionErrorMessage(t, new DecryptionError("tag")),
    ).toBeNull();
    expect(getSpecificEncryptionErrorMessage(t, new Error("x"))).toBeNull();
    expect(getEncryptionErrorMessage(t, new DecryptionError("tag"))).toBe(
      "Common:EncryptionError",
    );
  });
});

describe("Texts that say access cannot be restored have a wording for a portal with a recovery key: encryption errors", () => {
  const textWith = (hasRecoveryKey: boolean) => {
    const view = render(
      createElement(HasRecoveryKeyProvider, { value: hasRecoveryKey }),
    );
    const text = getSpecificEncryptionErrorMessage(t, new KeyReplacedError());
    view.unmount();
    return text;
  };

  it("Without a recovery key the text is the former one", () => {
    expect(textWith(false)).toBe("Common:EncryptedFileKeyReplaced");
  });

  it("With a recovery key the text is the new one", () => {
    expect(textWith(true)).toBe("Common:EncryptedFileKeyReplacedWithRecoveryKey");
    expect(
      getSpecificEncryptionErrorMessage(t, new KeyReplacedError()),
    ).toBe("Common:EncryptedFileKeyReplaced");
  });
});
