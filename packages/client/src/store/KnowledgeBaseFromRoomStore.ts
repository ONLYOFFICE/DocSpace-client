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


import { createElement } from "react";
import { makeAutoObservable, runInAction } from "mobx";

import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import {
  createKnowledgeBaseFromRoom,
  getKnowledgeBaseCreatingStatus,
  getKnowledgeBaseSourceSummary,
  getRoomInfo,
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

import KnowledgeBaseCreatedToast from "../components/KnowledgeBaseCreatedToast";
import i18n from "../i18n";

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

type TRequestError = {
  response?: { status?: number; data?: { error?: { message?: string } } };
  message?: string;
};

const getStatusCode = (error: unknown) =>
  (error as TRequestError)?.response?.status;

/**
 * The record of a job when the value is one, or nothing. A proxy or a route
 * of the same prefix may answer the request with a page or another body, and
 * such an answer must not pass for a job.
 */
const asStatus = (value: unknown): TKnowledgeBaseCreatingStatus | undefined => {
  if (!value || typeof value !== "object") return undefined;

  const { id, roomId, progress, isCompleted } =
    value as Partial<TKnowledgeBaseCreatingStatus>;

  return typeof id === "string" &&
    id.length > 0 &&
    typeof roomId === "number" &&
    typeof progress === "number" &&
    typeof isCompleted === "boolean"
    ? (value as TKnowledgeBaseCreatingStatus)
    : undefined;
};

/** The records of jobs in an answer of the status route; none for any other body. */
const asStatuses = (value: unknown): TKnowledgeBaseCreatingStatus[] =>
  Array.isArray(value)
    ? value
        .map(asStatus)
        .filter((status): status is TKnowledgeBaseCreatingStatus => !!status)
    : [];

/**
 * Makes a knowledge base as a one-time copy of a room: starts the server
 * operation, follows it in the operations progress and shows its result.
 * Each start is a job of its own on the server, followed by its id.
 * Spec: knowledge-base-from-room.
 */
class KnowledgeBaseFromRoomStore {
  /** True from a confirmed start until the server has answered it. */
  private isStarting = false;

  /** The ids of the jobs this tab follows. */
  private followed = new Set<string>();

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

  /** True from a confirmed start until every job this tab follows has ended. */
  get isRunning() {
    return this.isStarting || this.followed.size > 0;
  }

  getSummary = (roomId: number, signal?: AbortSignal) =>
    getKnowledgeBaseSourceSummary(roomId, signal);

  /**
   * Spec: "Progress of the operation", scenario "A second start": while an
   * operation this tab follows runs, no dialog is opened for another one.
   */
  refuseWhileRunning = (t: TTranslation) => {
    if (!this.isRunning) return false;

    toastr.info(t("Files:KnowledgeBaseIsBeingCreated"));
    return true;
  };

  /**
   * Starts the operation and resolves once the server has answered the
   * start: true when the new job is now followed, false when the start was
   * refused. The job itself goes on in the background.
   */
  start = async (
    room: Pick<TRoom, "id">,
    title: string,
    confirmProtected: boolean,
    t: TTranslation,
  ) => {
    if (this.refuseWhileRunning(t)) return false;

    this.isStarting = true;

    let job: TKnowledgeBaseCreatingStatus | undefined;

    try {
      job = asStatus(
        await createKnowledgeBaseFromRoom(room.id, {
          title: title.trim(),
          ...(confirmProtected && { confirmProtected }),
        }),
      );

      // Without its id the job cannot be followed.
      if (!job) throw new Error(t("Common:UnexpectedError"));
    } catch (error) {
      runInAction(() => {
        this.isStarting = false;
      });
      await this.showRefusal(error, t);
      return false;
    }

    runInAction(() => {
      this.followed.add(job.id);
      this.isStarting = false;
    });

    // Not awaited: the dialog closes and the job is followed in the
    // operations progress.
    void this.follow(job, title.trim(), t);

    return true;
  };

  /**
   * Spec: "An operation found on load". Picks up every running job of the
   * account after the page was loaded again or opened in another tab.
   */
  resume = async () => {
    let jobs: TKnowledgeBaseCreatingStatus[];

    try {
      jobs = asStatuses(await getKnowledgeBaseCreatingStatus());
    } catch {
      return;
    }

    // A job this tab follows already is not followed twice.
    const running = jobs.filter(
      (job) => !job.isCompleted && !this.followed.has(job.id),
    );

    if (!running.length) return;

    runInAction(() => {
      running.forEach((job) => this.followed.add(job.id));
    });

    try {
      await i18n.loadNamespaces(["Files", "Common"]);
    } catch {
      // The keys are shown as they are when the texts cannot be loaded.
    }

    const t = i18n.t.bind(i18n) as TTranslation;

    await Promise.all(running.map((job) => this.follow(job, undefined, t)));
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

  /**
   * Follows one job to its end by its id. `title` is left out for a job this
   * tab did not start; the name of its base is then read from the base.
   */
  private follow = async (
    started: TKnowledgeBaseCreatingStatus,
    title: string | undefined,
    t: TTranslation,
  ) => {
    const { setSecondaryProgressBarData } = this.secondaryProgressDataStore;
    const item = {
      operation: OPERATIONS_NAME.createKnowledgeBase,
      operationId: started.id,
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
          next = asStatuses(
            await getKnowledgeBaseCreatingStatus(started.id),
          ).find((job) => job.id === started.id);
          failedReads = 0;
        } catch (error) {
          failedReads += 1;
          if (failedReads >= KNOWLEDGE_BASE_POLL_FAILURES_LIMIT) throw error;
          continue;
        }

        // The record outlives the job by minutes, and a job whose worker
        // stopped loses it, so a read without it means the job was lost.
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
        this.followed.delete(started.id);
      });
    }

    if (status.error) {
      fail(status.error, status.progress);
      return;
    }

    setSecondaryProgressBarData({ ...item, percent: 100, completed: true });

    // A knowledge base counts against the AI rooms limit, whose count the
    // server does not push over the socket.
    void this.currentQuotaStore.fetchPortalQuota(true).catch(() => {});

    const room = {
      id: status.roomId,
      title: title ?? (await this.readTitle(status.roomId)),
      roomType: RoomsType.KnowledgeRoom,
      rootFolderType: FolderType.AiHub,
    } as TRoom;

    // The user is left where they are: the message names the base and its
    // name opens it, as the messages of the file operations do.
    toastr.success(
      createElement(KnowledgeBaseCreatedToast, {
        title: room.title,
        skippedCount: status.skippedCount,
        onOpen: () => {
          toastr.clear();
          void this.createEditRoomStore.onOpenNewRoom(room);
        },
      }),
    );
  };

  /** The name of a base this tab did not name; its id when it cannot be read. */
  private readTitle = async (roomId: number) => {
    try {
      return ((await getRoomInfo(roomId)) as TRoom).title;
    } catch {
      return `#${roomId}`;
    }
  };
}

export default KnowledgeBaseFromRoomStore;
