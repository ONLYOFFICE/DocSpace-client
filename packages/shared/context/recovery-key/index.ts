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

import {
  createContext,
  createElement,
  type ReactNode,
  useContext,
  useEffect,
} from "react";

// Spec: private-rooms/key-management, "Texts about who can open the files have a wording for a portal with a recovery key".
/**
 * Whether the files settings the page holds carry an active recovery key; the
 * texts about encrypted rooms take their second wording then. A page without
 * a provider keeps the former texts.
 */
export const HasRecoveryKeyContext = createContext(false);

export const useHasRecoveryKey = () => useContext(HasRecoveryKeyContext);

/** Whether the files settings carry a disabled recovery key that is not deleted yet. */
export const HasDisabledRecoveryKeyContext = createContext(false);

/**
 * For the texts about who can open the files. A disabled key opens them until
 * it is deleted, though no access is returned with it: the texts about the
 * return of access ask useHasRecoveryKey.
 */
export const useRecoveryKeyOpensFiles = () => {
  const isDisabled = useContext(HasDisabledRecoveryKeyContext);
  return useHasRecoveryKey() || isDisabled;
};

let active = false;

export const hasActiveRecoveryKey = () => active;

export const HasRecoveryKeyProvider = ({
  value,
  isDisabled = false,
  children,
}: {
  value: boolean;
  isDisabled?: boolean;
  children?: ReactNode;
}) => {
  active = value;
  useEffect(
    () => () => {
      active = false;
    },
    [],
  );
  return createElement(
    HasRecoveryKeyContext.Provider,
    { value },
    createElement(HasDisabledRecoveryKeyContext.Provider, { value: isDisabled }, children),
  );
};
