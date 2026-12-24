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
  MessagesApi,
  OwnerApi,
  UserDataApi,
} from "@onlyoffice/docspace-api-sdk";

import type { RecaptchaType } from "../../enums";
import type { Nullable } from "../../types";
import type { TTaskProgress } from "../people/types";
import { call, confirmOptions, createSdkApi, sdkOptions } from "../sdk";

const messagesApi = createSdkApi(MessagesApi);
const ownerApi = createSdkApi(OwnerApi);
const userDataApi = createSdkApi(UserDataApi);

export function sendRecoverRequest(
  email: string,
  message: string,
  recaptchaResponse: string | null | undefined = "",
  recaptchaType?: RecaptchaType,
) {
  return call<string>(
    messagesApi.sendAdminMail({
      adminMessageSettingsRequestDto: {
        email,
        message,
        recaptchaResponse,
        recaptchaType,
      },
    }),
  );
}

export function sendRegisterRequest(email: string) {
  return call<string>(
    messagesApi.sendJoinInviteMail({
      adminMessageBaseSettingsRequestDto: { email },
    }),
  );
}

export function sendOwnerChange(ownerId: string) {
  return call(
    ownerApi.sendOwnerChangeInstructions({
      ownerIdSettingsRequestDto: { ownerId },
    }),
  );
}

export function ownerChange(
  ownerId: string,
  confirmKey: Nullable<string> = null,
) {
  return call(
    ownerApi.updatePortalOwner(
      { ownerIdSettingsRequestDto: { ownerId } },
      sdkOptions(confirmOptions(confirmKey)),
    ),
  );
}

export function dataReassignment(
  fromUserId: string,
  toUserId: string,
  deleteProfile: boolean,
) {
  return call<TTaskProgress>(
    userDataApi.startReassign({
      startReassignRequestDto: { fromUserId, toUserId, deleteProfile },
    }),
  );
}

export function dataReassignmentProgress(id: string) {
  return call<Nullable<TTaskProgress>>(
    userDataApi.getReassignProgress({ userId: id }),
  );
}

export function dataReassignmentTerminate(userId: string) {
  return call<Nullable<TTaskProgress>>(
    userDataApi.terminateReassign({ terminateRequestDto: { userId } }),
  );
}
