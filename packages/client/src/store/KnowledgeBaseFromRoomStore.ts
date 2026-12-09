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


import { makeAutoObservable, runInAction } from "mobx";

import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import {
  createKnowledgeBaseFromRoom,
  getKnowledgeBaseCreatingStatus,
  getKnowledgeBaseSourceSummary,
} from "@docspace/shared/api/rooms";
import type {
  TKnowledgeBaseCreatingStatus,
  TRoom,
} from "@docspace/shared/api/rooms/types";
import { OPERATIONS_NAME } from "@docspace/shared/constants";
import { FolderType, RoomsType } from "@docspace/shared/enums";
import type { SettingsStore } from "@docspace/shared/store/SettingsStore";
import type { UserStore } from "@docspace/shared/store/UserStore";
import type { CurrentQuotasStore } from "@docspace/shared/store/CurrentQuotaStore";
import type { TTranslation } from "@docspace/shared/types";

import type CreateEditRoomStore from "./CreateEditRoomStore";
import type DialogsStore from "./DialogsStore";
import type SecondaryProgressDataStore from "./SecondaryProgressDataStore";

/** How often the status of the operation is read, in milliseconds. */
export const KNOWLEDGE_BASE_POLL_INTERVAL = 1000;

/**
 * How many reads of the status may fail in a row before the operation is
 * reported as failed. The server goes on with the copy whatever happens to
 * one request, so a single lost answer says nothing about the operation.
 */
export const KNOWLEDGE_BASE_POLL_FAILURES_LIMIT = 3;

/**
 * The one operation of this kind a user may run: the server keeps a single
 * record per account, so the progress panel holds a single item for it.
 */
const OPERATION_ID = "create-knowledge-base-from-room";

type TRequestError = {
  response?: { status?: number; data?: { error?: { message?: string } } };
  message?: string;
};

const getStatusCode = (error: unknown) =>
  (error as TRequestError)?.response?.status;

/**
 * Makes a knowledge base as a one-time copy of a room: starts the server
 * operation, follows it in the operations progress and shows its result.
 * Spec: knowledge-base-from-room.
 */
class KnowledgeBaseFromRoomStore {
  /** True from the confirmed start until the operation ends. */
  isRunning = false;

  constructor(
    private secondaryProgressDataStore: SecondaryProgressDataStore,
    private dialogsStore: DialogsStore,
    private currentQuotaStore: CurrentQuotasStore,
    private settingsStore: SettingsStore,
    private userStore: UserStore,
    private createEditRoomStore: CreateEditRoomStore,
    private wait: (ms: number) => Promise<void> = (ms) =>
      new Promise((resolve) => {
        setTimeout(resolve, ms);
      }),
  ) {
    // The injected stores are references, not state of this store.
    makeAutoObservable<
      this,
      | "secondaryProgressDataStore"
      | "dialogsStore"
      | "currentQuotaStore"
      | "settingsStore"
      | "userStore"
      | "createEditRoomStore"
      | "wait"
    >(this, {
      secondaryProgressDataStore: false,
      dialogsStore: false,
      currentQuotaStore: false,
      settingsStore: false,
      userStore: false,
      createEditRoomStore: false,
      wait: false,
    });
  }

  getSummary = (roomId: number, signal?: AbortSignal) =>
    getKnowledgeBaseSourceSummary(roomId, signal);

  /**
   * Spec: "Progress of the operation", scenario "A second start": while the
   * user's operation runs no dialog is opened for another one.
   */
  refuseWhileRunning = (t: TTranslation) => {
    if (!this.isRunning) return false;

    toastr.info(t("Files:KnowledgeBaseIsBeingCreated"));
    return true;
  };

  /**
   * Starts the operation and resolves once the server has answered the
   * start: true when an operation is now followed, false when the start was
   * refused. The operation itself goes on in the background.
   */
  start = async (
    room: Pick<TRoom, "id">,
    title: string,
    confirmProtected: boolean,
    t: TTranslation,
  ) => {
    if (this.refuseWhileRunning(t)) return false;

    this.isRunning = true;

    let status: TKnowledgeBaseCreatingStatus;

    try {
      status = await createKnowledgeBaseFromRoom(room.id, {
        title: title.trim(),
        ...(confirmProtected && { confirmProtected }),
      });
    } catch (error) {
      runInAction(() => {
        this.isRunning = false;
      });
      await this.showRefusal(error, t);
      return false;
    }

    // Not awaited: the dialog closes and the operation is followed in the
    // operations progress.
    void this.follow(status, title.trim(), t);

    return true;
  };

  /**
   * Spec: "A failed operation" and "A start refused while indexing is off".
   * The server answers a missing right and indexing that is off with the
   * same 403, so the AI configuration is read again to tell them apart.
   */
  private showRefusal = async (error: unknown, t: TTranslation) => {
    const statusCode = getStatusCode(error);

    if (statusCode === 402) {
      this.dialogsStore.setQuotaWarningDialogVisible(true, "aiAgents");
      return;
    }

    if (statusCode === 403) {
      try {
        await this.settingsStore.getAIConfig();
      } catch {
        // The server's own text is shown when the state cannot be read.
      }

      if (this.settingsStore.aiConfig?.vectorizationEnabled === false) {
        const { user } = this.userStore;

        toastr.error(
          user?.isOwner || user?.isAdmin
            ? t("Common:KnowledgeRoomCreationNeedsVectorizationAdmin")
            : t("Common:KnowledgeRoomCreationNeedsVectorizationUser"),
        );
        return;
      }
    }

    toastr.error(error as Error);
  };

  private follow = async (
    started: TKnowledgeBaseCreatingStatus,
    title: string,
    t: TTranslation,
  ) => {
    const { setSecondaryProgressBarData } = this.secondaryProgressDataStore;
    const item = {
      operation: OPERATIONS_NAME.createKnowledgeBase,
      operationId: OPERATION_ID,
      label: t("Files:CreatingKnowledgeBase"),
    };
    const fail = (message: string, percent: number) => {
      setSecondaryProgressBarData({
        ...item,
        label: message,
        percent,
        completed: true,
        alert: true,
      });
      toastr.error(message);
    };

    let status = started;

    setSecondaryProgressBarData({
      ...item,
      percent: status.progress,
      completed: false,
      alert: false,
    });

    let failedReads = 0;

    try {
      while (!status.isCompleted) {
        await this.wait(KNOWLEDGE_BASE_POLL_INTERVAL);

        let next: TKnowledgeBaseCreatingStatus | undefined;

        try {
          next = await getKnowledgeBaseCreatingStatus();
          failedReads = 0;
        } catch (error) {
          failedReads += 1;
          if (failedReads >= KNOWLEDGE_BASE_POLL_FAILURES_LIMIT) throw error;
          continue;
        }

        // The record outlives the operation by an hour, so an answer without
        // one means the operation was lost on the server.
        if (!next) throw new Error(t("Common:UnexpectedError"));

        status = next;

        if (!status.isCompleted) {
          setSecondaryProgressBarData({ ...item, percent: status.progress });
        }
      }
    } catch (error) {
      fail(
        (error as TRequestError)?.response?.data?.error?.message ??
          (error as TRequestError)?.message ??
          t("Common:UnexpectedError"),
        status.progress,
      );
      return;
    } finally {
      runInAction(() => {
        this.isRunning = false;
      });
    }

    if (status.error) {
      fail(status.error, status.progress);
      return;
    }

    setSecondaryProgressBarData({ ...item, percent: 100, completed: true });

    toastr.success(
      status.skippedCount > 0
        ? t("Files:KnowledgeBaseCreatedFilesSkipped", {
            count: status.skippedCount,
          })
        : t("Files:KnowledgeBaseFromRoomCreated"),
    );

    // A knowledge base counts against the AI rooms limit, whose count the
    // server does not push over the socket.
    void this.currentQuotaStore.fetchPortalQuota(true).catch(() => {});

    await this.createEditRoomStore.onOpenNewRoom({
      id: status.roomId,
      title,
      roomType: RoomsType.KnowledgeRoom,
      rootFolderType: FolderType.AiHub,
    } as TRoom);
  };
}

export default KnowledgeBaseFromRoomStore;
