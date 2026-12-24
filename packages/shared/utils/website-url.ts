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

// RFC 3492 (Punycode) parameters, as IDNA uses them.
const BASE = 36;
const T_MIN = 1;
const T_MAX = 26;
const SKEW = 38;
const DAMP = 700;
const INITIAL_BIAS = 72;
const INITIAL_N = 128;
const ACE_PREFIX = "xn--";

const adapt = (delta: number, numPoints: number, firstTime: boolean) => {
  let d = firstTime ? Math.floor(delta / DAMP) : delta >> 1;
  d += Math.floor(d / numPoints);
  let k = 0;
  while (d > ((BASE - T_MIN) * T_MAX) >> 1) {
    d = Math.floor(d / (BASE - T_MIN));
    k += BASE;
  }
  return k + Math.floor(((BASE - T_MIN + 1) * d) / (d + SKEW));
};

const digitOf = (code: number) => {
  if (code >= 0x30 && code <= 0x39) return code - 0x30 + 26; // 0-9
  if (code >= 0x41 && code <= 0x5a) return code - 0x41; // A-Z
  if (code >= 0x61 && code <= 0x7a) return code - 0x61; // a-z
  return BASE;
};

/** Decodes one Punycode label (without its `xn--` prefix); throws on a malformed one. */
const decodePunycode = (input: string): string => {
  const output: number[] = [];
  const basicEnd = Math.max(input.lastIndexOf("-"), 0);

  for (let j = 0; j < basicEnd; j++) {
    const code = input.charCodeAt(j);
    if (code >= 0x80) throw new RangeError("Not a basic code point");
    output.push(code);
  }

  let n = INITIAL_N;
  let bias = INITIAL_BIAS;
  let i = 0;

  for (let index = basicEnd > 0 ? basicEnd + 1 : 0; index < input.length; ) {
    const oldI = i;
    for (let w = 1, k = BASE; ; k += BASE) {
      if (index >= input.length) throw new RangeError("Truncated input");
      const digit = digitOf(input.charCodeAt(index++));
      if (digit >= BASE) throw new RangeError("Invalid digit");
      i += digit * w;
      const t = k <= bias ? T_MIN : k >= bias + T_MAX ? T_MAX : k - bias;
      if (digit < t) break;
      w *= BASE - t;
      if (!Number.isSafeInteger(i) || !Number.isSafeInteger(w)) {
        throw new RangeError("Overflow");
      }
    }
    const length = output.length + 1;
    bias = adapt(i - oldI, length, oldI === 0);
    n += Math.floor(i / length);
    i %= length;
    if (n > 0x10ffff) throw new RangeError("Not a code point");
    output.splice(i++, 0, n);
  }

  return String.fromCodePoint(...output);
};

/**
 * A host name as people read it: every `xn--` label turned back into its
 * Unicode form: "xn--mnchen-3ya.de" reads as the German name of Munich
 * with its u-umlaut. A label that does not decode is kept as it is.
 */
export const toUnicodeHost = (host: string): string =>
  host
    .split(".")
    .map((label) => {
      if (!label.toLowerCase().startsWith(ACE_PREFIX)) return label;
      try {
        return decodePunycode(label.slice(ACE_PREFIX.length));
      } catch {
        return label;
      }
    })
    .join(".");

/**
 * A website address as people read it: the host in Unicode and the rest
 * without percent-encoding. The browser's URL parser stores both encoded,
 * so an address typed in Cyrillic would otherwise read
 * "xn--e1afmkfd.xn--p1ai/%D0%BF...". For display only: links keep the
 * address as stored.
 */
export const getWebsiteDisplayUrl = (url: string): string => {
  const match = /^([a-z][a-z0-9+.-]*:\/\/)?([^/?#]*)(.*)$/i.exec(url);
  if (!match) return url;

  const [, scheme = "", host, rest] = match;
  let readableRest = rest;
  try {
    readableRest = decodeURI(rest);
  } catch {
    // A malformed escape: the rest stays as it is.
  }

  // The port is no part of the last label: with it the label would not decode.
  const [, hostname = host, port = ""] = /^(.*?)(:\d*)?$/.exec(host) ?? [];

  return `${scheme}${toUnicodeHost(hostname)}${port}${readableRest}`;
};
