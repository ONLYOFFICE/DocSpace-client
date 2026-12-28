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

import uniqueid from "lodash/uniqueId";

import { OPERATIONS_NAME } from "@docspace/shared/constants";
import { getTrustedRecoveryKey } from "@docspace/shared/services/encryption/recovery-key-trust";
import {
  type PassOutcome,
  type PassProgress,
  runRecoveryKeyPass,
} from "@docspace/shared/services/private-room/recovery-key-coverage";

import type { TOperationName } from "SRC_DIR/store/FilesActionsStore";

export type SetOperation = (data: {
  operation: TOperationName;
  operationId: string;
  percent: number;
  completed?: boolean;
  alert?: boolean;
}) => void;

let current: {
  ended: Promise<PassOutcome>;
  listeners: Set<(progress: PassProgress) => void>;
} | null = null;

/**
 * Runs the pass and shows it in the panel of operations; a call while the page
 * runs one joins it, and runs its own when that one stopped for a key trusted
 * again by then.
 */
// Spec: private-rooms/encryption-core, "The client shows a pass that writes as an operation"
// Spec: private-rooms/encryption-core, "Existing files are covered by a pass in the background"
export const runPassAsOperation = async (
  userId: string,
  setOperation?: SetOperation,
  onProgress?: (progress: PassProgress) => void,
): Promise<PassOutcome> => {
  if (current) {
    if (onProgress) current.listeners.add(onProgress);
    const outcome = await current.ended;
    const isStopped = outcome === "key-changed" || outcome === "locked";
    return isStopped && getTrustedRecoveryKey()
      ? runPassAsOperation(userId, setOperation, onProgress)
      : outcome;
  }
  const operation = OPERATIONS_NAME.roomReencryption;
  const operationId = uniqueid("operation_");
  const listeners = new Set<(progress: PassProgress) => void>();
  let shown = false;
  let isDone = false;
  const ended = runRecoveryKeyPass(userId, (progress) => {
    listeners.forEach((listener) => listener(progress));
    if (progress.covered === 0) return;
    shown = true;
    setOperation?.({
      operation,
      operationId,
      percent: Math.floor((progress.roomsDone / progress.roomsTotal) * 100),
    });
  })
    .then((outcome) => {
      isDone = outcome === "done";
      return outcome;
    })
    .finally(() => {
      current = null;
      if (shown)
        setOperation?.({
          operation,
          operationId,
          percent: 100,
          completed: true,
          alert: !isDone,
        });
    });
  if (onProgress) listeners.add(onProgress);
  current = { ended, listeners };
  return ended;
};
