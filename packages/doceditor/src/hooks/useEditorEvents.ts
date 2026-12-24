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

import React, { useCallback } from "react";
import { match } from "ts-pattern";
import isUndefined from "lodash/isUndefined";
import { useSearchParams } from "next/navigation";

import {
  addFileToRecentlyViewed,
  createFile,
  getEditDiff,
  getEditHistory,
  getProtectUsers,
  getReferenceData,
  getSharedUsers,
  openEdit,
  restoreDocumentsVersion,
  sendEditorNotify,
  markAsFavorite,
  removeFromFavorite,
  manageFormFilling,
} from "@docspace/shared/api/files";
import type {
  TEditHistory,
  TGetReferenceData,
  TSharedUsers,
} from "@docspace/shared/api/files/types";
import {
  getProfilesList,
  getProfileAssignments,
  getWebSearchConfigured,
} from "@docspace/shared/api/ai";
// import { DEFAULT_SERVER_API_ROUTES } from "@onlyoffice/apps-ui-kit/ai-agent/providers";
// import type { ServerAPIConfig } from "@onlyoffice/apps-ui-kit/ai-agent/providers";
import { isOAuthFrame } from "@docspace/shared/utils/oauthToken";
import { CREATED_FORM_KEY, FILLING_STATUS_ID } from "@docspace/shared/constants";
import {
  assign,
  frameCallCommand,
  frameCallEvent,
} from "@docspace/shared/utils/common";
import { combineUrl } from "@docspace/shared/utils/combineUrl";
import { getSafeReturnUrl } from "@docspace/shared/utils/getSafeReturnUrl";
import {
  FormFillingManageAction,
  StartFillingMode,
} from "@docspace/shared/enums";
import { toastr, type TData } from "@onlyoffice/apps-ui-kit/components/toast";
import { FolderType } from "@onlyoffice/apps-ui-kit/enums";
import type { Nullable } from "@docspace/shared/types";
import { LATIN_NUMBERING_SYSTEM } from "@docspace/shared/utils/latin-digits";
import { IS_DESKTOP_EDITOR } from "@/utils/constants";
import { getRefreshFileAction } from "@/utils/refreshFileAction";

import { isMobile } from "react-device-detect";

import {
  getCurrentDocumentVersion,
  getDocEditor,
  getFormsSectionFolderUrl,
  isFormRole,
  isFormRoomFile,
  setDocumentTitle,
  toFormsSectionUrl,
} from "@/utils";

import type {
  TCatchError,
  TDocEditor,
  TEvent,
  THistoryData,
  UseEventsProps,
  TEditorAIEvent,
} from "@/types";
import { onSDKInfo } from "@/utils/events";
import externalAIFetch, { abortAllRequests } from "@/utils/aiProxy";

let docEditor: TDocEditor | null = null;

const useEditorEvents = ({
  user,
  successAuth,
  fileInfo,
  config,
  doc,
  errorMessage,
  isSkipError,
  openOnNewPage,
  t,
  sdkConfig,
  organizationName,
  shareKey,
  setFillingStatusDialogVisible,
  openShareFormDialog,
  onOpenRoleMappingPanel,
  disconnectUsers,
  takeFieldsSnapshot,
  reportFieldChanges,
  scheduleFieldChanges,
  closeFieldChanges,
}: UseEventsProps) => {
  const searchParams = useSearchParams();

  const [documentReady, setDocumentReady] = React.useState(false);
  const [createUrl, setCreateUrl] = React.useState<Nullable<string>>(null);
  const [usersInRoom, setUsersInRoom] = React.useState<TSharedUsers[]>([]);
  const [docTitle, setDocTitle] = React.useState("");
  const [docSaved, setDocSaved] = React.useState(false);
  const aiInitedRef = React.useRef(false);

  const onSDKRequestReferenceData = React.useCallback(
    async (event: object) => {
      const currEvent = event as TEvent;

      const link = currEvent?.data?.link ?? "";
      const reference = currEvent?.data?.referenceData;
      const path = currEvent?.data?.path ?? "";

      // (inDto.FileKey, inDto.InstanceId, inDto.SourceFileId, inDto.Path, inDto.Link);
      // string fileId, string portalName, T sourceFileId, string path, string link
      const data = {
        fileKey: reference?.fileKey ?? "",
        instanceId: reference?.instanceId ?? "",
        sourceFileId: fileInfo?.id,
        path,
        link,
      } as TGetReferenceData;

      const referenceData = await getReferenceData(data);

      docEditor?.setReferenceData?.(referenceData);
    },
    [fileInfo?.id],
  );

  const onSDKRequestOpen = React.useCallback(
    async (event: object) => {
      const currEvent = event as TEvent;
      const windowName = currEvent.data.windowName;
      const reference = currEvent.data;

      try {
        const data = {
          fileKey: reference.referenceData
            ? reference.referenceData.fileKey
            : "",
          instanceId: reference.referenceData
            ? reference.referenceData.instanceId
            : "",
          sourceFileId: fileInfo?.id,
          path: reference.path || "",
        };

        const result = await getReferenceData(data);

        if (result.error) throw new Error(result.error);

        const link = result.link;
        window.open(link, windowName);
      } catch (e) {
        const winEditor = window.open("", windowName);

        winEditor?.close();
        docEditor?.showMessage?.(
          (e as { message?: string })?.message ??
            t("ErrorConnectionLost") ??
            "",
        );
      }
    },
    [fileInfo?.id, t],
  );

  const fixSize = React.useCallback(() => {
    try {
      // fix the editor sizes - bug 57099
      if (config?.type === "mobile") {
        const wrapEl = document.getElementsByTagName("iframe");
        if (wrapEl.length) {
          wrapEl[0].style.height = `${window.screen.availHeight}px`;
          window.scrollTo(0, -1);
          wrapEl[0].style.height = `${window.innerHeight}px`;
        }
      }
    } catch (e) {
      console.error("fixSize failed", e);
    }
  }, [config?.type]);

  const checkAndRequestRoles = useCallback(() => {
    const fillingStatus = window?.sessionStorage.getItem(FILLING_STATUS_ID);

    if (fillingStatus === "true") {
      docEditor?.requestRoles?.();
      window?.sessionStorage.removeItem(FILLING_STATUS_ID);
    }
  }, []);

  const onSDKAppReady = React.useCallback(() => {
    docEditor = getDocEditor() ?? null;

    fixSize();

    if (errorMessage || isSkipError)
      return docEditor?.showMessage?.(errorMessage || t("Common:InvalidLink"));

    console.log("ONLYOFFICE Document Editor is ready", docEditor);
    const url = window.location.href;

    const index = url.indexOf("#message/");

    if (index > -1) {
      const splitUrl = url.split("#message/");

      if (splitUrl.length === 2) {
        const message = decodeURIComponent(splitUrl[1]).replace(/\+/g, " ");

        docEditor?.showMessage?.(message);
        window.history.pushState({}, "", url.substring(0, index));
      } else if (config?.Error) docEditor?.showMessage?.(config.Error);
    }

    const message = searchParams.get("message");

    if (message) {
      docEditor?.showMessage?.(message);
      let search = "?";
      let idx = 0;
      searchParams.forEach((value, key) => {
        if (key !== "message") {
          if (idx) search += "&";
          idx++;
          search += `${key}=${value}`;
        }
      });

      window.history.pushState({}, "", `/doceditor${search}`);
    }
  }, [config?.Error, errorMessage, isSkipError, searchParams, t, fixSize]);

  const onDocumentReady = React.useCallback(async () => {
    setDocumentReady(true);

    frameCallCommand("setIsLoaded");

    checkAndRequestRoles();

    takeFieldsSnapshot?.();

    frameCallEvent({
      event: "onAppReady",
      data: { frameId: sdkConfig?.frameId },
    });

    if (config?.errorMessage) docEditor?.showMessage?.(config.errorMessage);

    if (!aiInitedRef.current) {
      // AI is not available to guests (and anonymous share-link viewers):
      // don't init the editor's AI plugin for them at all — mirrors the
      // portal, where guests get no AI chat, and the backend gateway
      // rejects guest calls anyway.
      // Spec: private-rooms/editor-integration, "AI editor tools disabled for encrypted files"
      const aiAllowed =
        Boolean(user) && !user?.isVisitor && !config?.file?.encrypted;
      const connector = aiAllowed ? docEditor?.createConnector?.() : undefined;

      if (connector && !isOAuthFrame()) {
        aiInitedRef.current = true;

        let aiAvailable = false;
        const modelProfileMap = new Map<string, string>();

        // The host posts callEditorTool as soon as we signal document
        // readiness, but the editor's AI plugin attaches its ai_onCallTool
        // handler only once its Actions are initialized (whenAiReady).
        // Queue early calls and flush them when the plugin is ready so
        // they aren't dispatched into the void.
        let aiActionsReady = false;
        const pendingEditorToolCalls: Array<{
          name: string;
          arguments: Record<string, unknown>;
        }> = [];
        const markAiActionsReady = () => {
          aiActionsReady = true;
          const pending = pendingEditorToolCalls.splice(0);
          if (pending.length) {
            console.log(
              `[doceditor] AI actions ready, flushing ${pending.length} queued tool call(s)`,
            );
          }
          pending.forEach((call) => connector.sendEvent("ai_onCallTool", call));
        };

        if (successAuth) {
          try {
            const hasError = (data: unknown) =>
              !!data &&
              typeof data === "object" &&
              "error" in data &&
              !!data.error;

            const whenAiReady = (
              type: "Tools" | "Actions",
              onReady: (data?: unknown) => void,
            ) => {
              connector.executeMethod("AI", [{ type }], (data) => {
                if (hasError(data)) connector.attachEvent("ai_onInit", onReady);
                else onReady(data);
              });
            };

            const sendTools = (data?: unknown) =>
              window.parent?.postMessage(
                { type: "initedAiPlugin", data },
                window.location.origin,
              );

            // const editorOrigin = (() => {
            //   try {
            //     return config?.editorUrl
            //       ? new URL(config.editorUrl).origin
            //       : "";
            //   } catch {
            //     return "";
            //   }
            // })();
            // const sameOrigin =
            //   typeof window !== "undefined" &&
            //   editorOrigin === window.location.origin;

            // if (sameOrigin) {
            //   aiAvailable = true;
            //   whenAiReady("Tools", sendTools);
            //   whenAiReady("Actions", () => {
            //     connector.sendEvent("ai_onCustomInit", {
            //       actionsOverride: true,
            //       apiConfig: {
            //         origin: window.location.origin,
            //         baseUrl: "/api/2.0/ai",
            //         routes: DEFAULT_SERVER_API_ROUTES,
            //       } satisfies ServerAPIConfig,
            //     });
            //     markAiActionsReady();
            //   });
            // } else {
            {
              const profiles = await getProfilesList();

              if (profiles && profiles.length > 0) {
                aiAvailable = true;

                profiles.forEach((p) => {
                  if (modelProfileMap.has(p.modelId)) {
                    console.warn(
                      `Duplicate modelId "${p.modelId}" across AI profiles; external fetch may resolve to the wrong profile.`,
                    );
                  }
                  modelProfileMap.set(p.modelId, p.id);
                });

                const aiProfiles = profiles.map((p) => ({
                  id: p.id,
                  name: p.name,
                  modelId: p.modelId,
                  // No `key` / `headers`: requests go through the NewAi
                  // passthrough, which attaches the profile's credentials
                  // server-side, and the list no longer carries them for
                  // anyone but an administrator.
                  // The plugin expects the legacy boolean ("can this model
                  // think"); the server now describes reasoning as an object,
                  // and an object is truthy even when `thinks` is false.
                  reasoning: p.reasoning?.thinks ?? false,
                  capabilities: p.capabilities,
                  canUseTool: p.canUseTool ?? false,
                  useResponsesApi: p.useResponsesApi,
                  providerType: p.providerType,
                }));

                const validProfileIds = new Set(profiles.map((p) => p.id));

                const [assignments, webSearchConfigured] = await Promise.all([
                  getProfileAssignments(),
                  getWebSearchConfigured(),
                ]);

                const actions: Record<string, { model: string }> = {};
                Object.entries(assignments ?? {}).forEach(
                  ([action, profileId]) => {
                    if (validProfileIds.has(profileId))
                      actions[action] = { model: profileId };
                  },
                );

                // Older editor AI plugins resolve the Chat action without
                // falling back to Default (current adapters do fall back),
                // and generate tools silently no-op with no Chat model.
                // Mirror the fallback here so generation works against a
                // not-yet-updated document server.
                if (!actions.Chat && actions.Default)
                  actions.Chat = actions.Default;

                // Placeholder config only — the real provider and its key
                // stay on the server. The .invalid host makes the plugin's
                // web_search/web_crawling requests travel the
                // ai_onExternalFetch bridge, where aiProxy maps them to the
                // NewAi web-search passthrough.
                const webSearch = webSearchConfigured
                  ? {
                      provider: "onlyoffice",
                      baseUrl:
                        "https://onlyoffice-external.invalid/websearch/v1",
                    }
                  : undefined;

                whenAiReady("Tools", sendTools);
                whenAiReady("Actions", () => {
                  connector.sendEvent("ai_onCustomInit", {
                    actionsOverride: true,
                    // AI settings are managed in DocSpace: hide the plugin's
                    // own settings entry points entirely (toolbar button and
                    // the chat window's settings dialog). The composer's
                    // profile pick stays available.
                    settingsLock: "removed",
                    profiles: aiProfiles,
                    actions,
                    webSearch,
                  });
                  markAiActionsReady();
                });

                connector.attachEvent("ai_onExternalFetch", (e: unknown) =>
                  externalAIFetch(
                    connector,
                    e as TEditorAIEvent,
                    modelProfileMap,
                    fileInfo?.id,
                  ),
                );
              }
            }
          } catch (error) {
            console.error("Failed to initialize AI provider:", error);
          }
        }

        // The editor may be hosted either in an iframe (host is `window.parent`)
        // or in a new tab opened via `window.open` (host is `window.opener`,
        // while `window.parent` === self). Resolve the real host window so the
        // ready signal and tool results reach the opener in both cases.
        const hostWindow =
          window.opener && window.opener !== window
            ? (window.opener as Window)
            : window.parent;
        const hostOrigin = window.location.origin;

        const onParentMessage = (event: MessageEvent) => {
          if (event.source !== hostWindow || event.origin !== hostOrigin)
            return;
          const payload = event.data;
          if (
            !payload ||
            typeof payload !== "object" ||
            (payload as { type?: unknown }).type !== "callEditorTool"
          )
            return;

          const {
            callId,
            name,
            arguments: args,
          } = payload as {
            callId?: string;
            name?: string;
            arguments?: Record<string, unknown>;
          };
          if (typeof name !== "string") return;

          if (aiAvailable) {
            const call = { name, arguments: args ?? {} };
            if (aiActionsReady) {
              connector.sendEvent("ai_onCallTool", call);
            } else {
              console.log(
                `[doceditor] AI plugin not ready yet, queueing tool call "${name}"`,
              );
              pendingEditorToolCalls.push(call);
            }
            hostWindow?.postMessage(
              { type: "editorToolResult", callId, result: "" },
              hostOrigin,
            );
          } else {
            hostWindow?.postMessage(
              {
                type: "editorToolResult",
                callId,
                result: JSON.stringify({ error: "AI provider not configured" }),
              },
              hostOrigin,
            );
          }
        };
        window.addEventListener("message", onParentMessage);
        hostWindow?.postMessage({ type: "editorDocumentReady" }, hostOrigin);
      }
    }

    // Do not remove: it's for Back button on Mobile App
    if (docEditor) {
      assign(
        window as unknown as { [key: string]: object },
        ["ASC", "Files", "Editor", "docEditor"],
        docEditor,
      );
    }
  }, [
    config?.errorMessage,
    config?.file?.encrypted,
    sdkConfig?.frameId,
    checkAndRequestRoles,
    t,
    successAuth,
    fileInfo?.id,
    takeFieldsSnapshot,
  ]);

  const onUserActionRequired = React.useCallback(() => {
    frameCallCommand("setIsLoaded");
  }, []);

  const onSDKRequestClose = React.useCallback(async () => {
    await closeFieldChanges?.();

    const editorGoBack = sdkConfig?.editorGoBack;
    const returnUrl = getSafeReturnUrl(sdkConfig?.returnUrl);

    // Editor opened at the top level (broken out of an SDK iframe): return
    // to the originating listing instead of emitting a close event (which
    // only works inside the SDK editor frame).
    if (returnUrl) {
      window.location.replace(returnUrl);
    } else if (editorGoBack === "event") {
      frameCallEvent({ event: "onEditorCloseCallback" });
    } else {
      const backUrl = config?.editorConfig?.customization?.goback?.url;

      if (!backUrl) return;

      window.location.replace(
        isFormRoomFile(fileInfo)
          ? (toFormsSectionUrl(backUrl, fileInfo?.folderId) ?? backUrl)
          : backUrl,
      );
    }
  }, [
    sdkConfig?.editorGoBack,
    sdkConfig?.returnUrl,
    config?.editorConfig?.customization?.goback?.url,
    fileInfo,
    closeFieldChanges,
  ]);

  const getDefaultFileName = React.useCallback(
    (withExt = false) => {
      const documentType = config?.documentType;

      const fileExt =
        documentType === "word"
          ? "docx"
          : documentType === "slide"
            ? "pptx"
            : documentType === "cell"
              ? "xlsx"
              : "pdf";

      let fileName = t("Common:NewDocument");

      switch (fileExt) {
        case "xlsx":
          fileName = t("Common:NewSpreadsheet");
          break;
        case "pptx":
          fileName = t("Common:NewPresentation");
          break;
        case "pdf":
          fileName = t("Common:NewPDFForm");
          break;
        default:
          break;
      }

      if (withExt) {
        fileName = `${fileName}.${fileExt}`;
      }

      return fileName;
    },
    [config?.documentType, t],
  );

  const onSDKRequestCreateNew = React.useCallback(() => {
    const defaultFileName = getDefaultFileName(true);

    if (!fileInfo?.folderId) return;

    createFile(fileInfo.folderId, defaultFileName ?? "")
      ?.then((newFile) => {
        const searchQuery = new URLSearchParams({
          fileId: newFile.id.toString(),
        });

        if (newFile.isForm && newFile.security.Edit) {
          searchQuery.append("action", "edit");
        }

        const newUrl = combineUrl(
          window.ClientConfig?.proxy?.url,
          `/doceditor?${searchQuery.toString()}`,
        );
        window.open(newUrl, openOnNewPage ? "_blank" : "_self");
      })
      .catch((e) => {
        toastr.error(e);
      });
  }, [fileInfo?.folderId, getDefaultFileName, openOnNewPage]);

  const getDocumentHistory = React.useCallback(
    (fileHistory: TEditHistory[], historyLength: number) => {
      const result = [];

      for (let i = 0; i < historyLength; i++) {
        const changes = fileHistory[i].changes;
        const serverVersion = fileHistory[i].serverVersion;
        const version = fileHistory[i].version;
        const versionGroup = fileHistory[i].versionGroup;

        const changesModified = [...changes];

        changesModified.forEach((item) => {
          item.created = `${new Date(item.created).toLocaleString(
            config?.editorConfig.lang,
            { numberingSystem: LATIN_NUMBERING_SYSTEM },
          )}`;
        });

        const obj = {
          ...(changes.length !== 0 && { changes: changesModified }),
          created: `${new Date(fileHistory[i].created).toLocaleString(
            config?.editorConfig.lang,
            { numberingSystem: LATIN_NUMBERING_SYSTEM },
          )}`,
          ...(serverVersion && { serverVersion }),
          key: fileHistory[i].key,
          user: {
            id: fileHistory[i].user.id,
            name: fileHistory[i].user.name,
          },
          version,
          versionGroup,
        };

        result.push(obj);
      }
      return result;
    },
    [config?.editorConfig.lang],
  );

  const onSDKRequestRestore = React.useCallback(
    async (event: object) => {
      const restoreVersion = (event as TEvent).data.version;

      if (!fileInfo?.id) return;
      try {
        const updateVersions = await restoreDocumentsVersion(
          fileInfo.id,
          restoreVersion ?? 0,
          doc ?? "",
        );
        const historyLength = updateVersions.length;
        docEditor?.refreshHistory?.({
          currentVersion: getCurrentDocumentVersion(
            updateVersions,
            historyLength,
          ),
          history: getDocumentHistory(updateVersions, historyLength),
        });
      } catch (error) {
        let newErrorMessage = "";

        const typedError = error as TCatchError;
        if (typeof typedError === "object") {
          newErrorMessage =
            ("response" in typedError &&
              typedError?.response?.data?.error?.message) ||
            ("statusText" in typedError && typedError?.statusText) ||
            ("message" in typedError && typedError?.message) ||
            "";
        } else {
          newErrorMessage = error as string;
        }

        docEditor?.refreshHistory?.({
          error: `${newErrorMessage}`, // TODO: maybe need to display something else.
        });
      }
    },
    [doc, fileInfo?.id, getDocumentHistory],
  );

  const onSDKRequestHistory = React.useCallback(async () => {
    try {
      //   const search = window.location.search;
      //   const shareIndex = search.indexOf("share=");
      //   const requestToken =
      //     shareIndex > -1 ? search.substring(shareIndex + 6) : null;
      //   const docIdx = search.indexOf("doc=");

      if (!fileInfo?.id) return;

      const fileHistory = await getEditHistory(fileInfo.id, doc ?? "");
      const historyLength = fileHistory.length;

      docEditor?.refreshHistory?.({
        currentVersion: getCurrentDocumentVersion(fileHistory, historyLength),
        history: getDocumentHistory(fileHistory, historyLength),
      });
    } catch (error) {
      let newErrorMessage = "";
      const typedError = error as TCatchError;
      if (typeof typedError === "object") {
        newErrorMessage =
          ("response" in typedError &&
            typedError?.response?.data?.error?.message) ||
          ("statusText" in typedError && typedError?.statusText) ||
          ("message" in typedError && typedError?.message) ||
          "";
      } else {
        newErrorMessage = error as string;
      }
      docEditor?.refreshHistory?.({
        error: `${newErrorMessage}`, // TODO: maybe need to display something else.
      });
    }
  }, [doc, fileInfo?.id, getDocumentHistory]);

  const onSDKRequestSendNotify = React.useCallback(
    async (event: object) => {
      const currEvent = event as TEvent;

      const actionData = currEvent.data.actionLink;
      // Spec: editor-integration, "Mention notifications of an encrypted file carry no comment text"
      const comment = fileInfo?.encrypted ? "" : currEvent.data.message;
      const emails = currEvent.data.emails;

      if (!fileInfo?.id) return;
      try {
        await sendEditorNotify(
          fileInfo.id,
          actionData ?? "",
          emails ?? [],
          comment ?? "",
        );

        if (usersInRoom.length === 0) return;

        const usersNotFound = emails?.filter((row) =>
          usersInRoom.every((value) => {
            return row !== value.email;
          }),
        );

        if (usersNotFound && usersNotFound.length > 0) {
          docEditor?.showMessage?.(
            t
              ? t("UsersWithoutAccess", {
                  users: usersNotFound,
                })
              : "",
          );
        }
      } catch (e) {
        toastr.error(e as TData);
      }
    },
    [fileInfo?.id, fileInfo?.encrypted, t, usersInRoom],
  );

  const onSDKRequestUsers = React.useCallback(
    async (event: object) => {
      try {
        const currEvent = event as TEvent;
        const c = currEvent?.data?.c;
        if (!fileInfo?.id) return;
        const users = await (c == "protect"
          ? getProtectUsers(fileInfo.id)
          : getSharedUsers(fileInfo.id));

        if (c !== "protect") {
          setUsersInRoom(users);
        }

        docEditor?.setUsers?.({
          c: c ?? "",
          users,
        });
      } catch (e) {
        docEditor?.showMessage?.(
          ((e as { message?: string })?.message || t("ErrorConnectionLost")) ??
            "",
        );
      }
    },
    [fileInfo?.id, t],
  );

  const onSDKRequestHistoryData = React.useCallback(
    async (event: object) => {
      const version = (event as { data: number }).data;

      try {
        // const search = window.location.search;
        // const shareIndex = search.indexOf("share=");
        // const requestToken =
        //   shareIndex > -1 ? search.substring(shareIndex + 6) : null;
        if (!fileInfo?.id) return;
        const versionDifference = await getEditDiff(
          fileInfo.id,
          version,
          doc ?? "",
          // requestToken,
        );
        const changesUrl = versionDifference.changesUrl;
        const previous = versionDifference.previous;
        const token = versionDifference.token;

        const obj: THistoryData = {
          url: versionDifference.url,
          version,
          key: versionDifference.key,
          fileType: versionDifference.fileType,
        };

        if (changesUrl) obj.changesUrl = changesUrl;
        if (previous)
          obj.previous = {
            fileType: previous.fileType,
            key: previous.key,
            url: previous.url,
          };
        if (token) obj.token = token;

        docEditor?.setHistoryData?.(obj);
      } catch (error) {
        let newErrorMessage = "";
        const typedError = error as TCatchError;
        if (typeof typedError === "object") {
          newErrorMessage =
            ("response" in typedError &&
              typedError?.response?.data?.error?.message) ||
            ("statusText" in typedError && typedError?.statusText) ||
            ("message" in typedError && typedError?.message) ||
            "";
        } else {
          newErrorMessage = error as string;
        }

        docEditor?.setHistoryData?.({
          error: `${newErrorMessage}`, // TODO: maybe need to display something else.
          version,
        });
      }
    },
    [doc, fileInfo?.id],
  );

  const onDocumentStateChange = React.useCallback(
    (event: object) => {
      // Before the readiness check: the editor keeps the handler of its first render. A rename shows as a change at
      // once, while its save may come only when the editor is left, so the fields are read on both.
      const modified = (event as { data: boolean }).data;
      scheduleFieldChanges?.(modified);

      if (!documentReady) return;

      setDocSaved(!modified);

      setTimeout(() => {
        if (docSaved) {
          setDocumentTitle(
            t,
            docTitle,
            config?.document.fileType ?? "",
            documentReady,
            successAuth ?? false,
            organizationName,
            setDocTitle,
          );
        } else {
          setDocumentTitle(
            t,
            `*${docTitle}`,
            config?.document.fileType ?? "",
            documentReady,
            successAuth ?? false,
            organizationName,
            setDocTitle,
          );
        }
      }, 500);
    },
    [
      t,
      config?.document.fileType,
      docSaved,
      docTitle,
      documentReady,
      successAuth,
      organizationName,
      scheduleFieldChanges,
    ],
  );

  const onMetaChange = React.useCallback(
    async (event: object) => {
      const newTitle = (event as { data: { title: string } }).data.title;
      const favorite = (event as { data: { favorite: boolean } }).data.favorite;

      // Favorites are withheld for an encrypted file, as in the client.
      if (favorite !== fileInfo?.isFavorite && fileInfo?.id && !fileInfo.encrypted) {
        try {
          if (favorite) {
            await markAsFavorite([fileInfo.id], []);
          } else {
            await removeFromFavorite([fileInfo.id], []);
          }
        } catch (error) {
          console.error(error);
        } finally {
          docEditor?.setFavorite?.(favorite);
        }
      }

      if (newTitle && newTitle !== docTitle) {
        setDocumentTitle(
          t,
          newTitle,
          config?.document.fileType ?? "",
          documentReady,
          successAuth ?? false,
          organizationName,
          setDocTitle,
        );
        setDocTitle(newTitle);
      }
    },
    [
      t,
      config?.document.fileType,
      docTitle,
      documentReady,
      successAuth,
      organizationName,
    ],
  );

  const generateLink = (actionData: object) => {
    return encodeURIComponent(JSON.stringify(actionData));
  };

  const onMakeActionLink = React.useCallback((event: object) => {
    const url = window.location.href;

    const actionData = (event as { data: object }).data;

    const link = generateLink(actionData);

    const urlFormation = url.split("&anchor=")[0];

    const linkFormation = `${urlFormation}&anchor=${link}`;

    docEditor?.setActionLink?.(linkFormation);
  }, []);

  // const onRequestStartFilling = React.useCallback(
  //   (event: object) => {
  //     console.log("onRequestStartFilling", { event });

  //     if (!fileInfo?.id) return;

  //     docEditor?.startFilling?.();
  //     startFilling(fileInfo?.id);
  //   },
  //   [fileInfo?.id],
  // );

  React.useEffect(() => {
    // console.log("render docspace config", { ...window.ClientConfig });
    if (IS_DESKTOP_EDITOR || (typeof window !== "undefined" && !openOnNewPage))
      return;

    // FireFox security issue fix (onRequestCreateNew will be blocked)
    const documentType = config?.documentType || "word";
    const defaultFileName = getDefaultFileName();
    const url = new URL(
      combineUrl(
        window.location.origin,
        window.ClientConfig?.proxy?.url,
        "/filehandler.ashx",
      ),
    );
    url.searchParams.append("action", "create");
    url.searchParams.append("doctype", documentType);
    url.searchParams.append("title", defaultFileName ?? "");
    setCreateUrl(url.toString());
  }, [config?.documentType, getDefaultFileName, openOnNewPage]);

  const onOrientationChange = React.useCallback(() => {
    fixSize();
  }, [fixSize]);

  React.useEffect(() => {
    if (isMobile) {
      if (window.screen?.orientation) {
        window.screen.orientation.addEventListener(
          "change",
          onOrientationChange,
        );
      } else {
        window.addEventListener("orientationchange", onOrientationChange);
      }
    }

    return () => {
      window.removeEventListener("orientationchange", onOrientationChange);
      window.screen?.orientation?.removeEventListener(
        "change",
        onOrientationChange,
      );
    };
  }, [onOrientationChange]);

  React.useEffect(() => {
    return () => {
      abortAllRequests();
      docEditor = null;
    };
  }, []);

  const onSubmit = useCallback(() => {
    const origin = window.location.origin;

    const otherSearchParams = new URLSearchParams();

    const roomId = config?.document?.referenceData.roomId;
    const fileId = fileInfo?.id;

    if (config?.fillingSessionId)
      otherSearchParams.append("fillingSessionId", config.fillingSessionId);

    if (config?.startFillingMode === StartFillingMode.StartFilling) {
      otherSearchParams.append(
        "type",
        StartFillingMode.StartFilling.toString(),
      );

      if (!isUndefined(fileId)) {
        otherSearchParams.append("formId", fileId.toString());
      }

      if (!isUndefined(roomId)) {
        otherSearchParams.append("roomId", roomId);
      }
    }

    const combinedSearchParams = new URLSearchParams({
      ...Object.fromEntries(searchParams),
      ...Object.fromEntries(otherSearchParams),
    });

    window.location.replace(
      `${origin}/doceditor/completed-form?${combinedSearchParams.toString()}`,
    );
  }, [
    config?.document?.referenceData.roomId,
    config?.fillingSessionId,
    config?.startFillingMode,
    fileInfo?.id,
    searchParams,
  ]);

  const onRequestFillingStatus = useCallback(() => {
    setFillingStatusDialogVisible?.(true);
  }, [setFillingStatusDialogVisible]);

  const onRequestStartFilling = useCallback(
    (event: object) => {
      match(config?.startFillingMode)
        .with(StartFillingMode.ShareToFillOut, () => openShareFormDialog?.())
        .with(StartFillingMode.StartFilling, () => {
          if (
            typeof event === "object" &&
            event !== null &&
            "data" in event &&
            isFormRole(event.data)
          )
            onOpenRoleMappingPanel?.(event.data);
        })
        .with(StartFillingMode.StartFillingRoomForm, async () => {
          await reportFieldChanges?.();

          await manageFormFilling(fileInfo!.id, FormFillingManageAction.Start);

          await disconnectUsers?.();

          sessionStorage.setItem(CREATED_FORM_KEY, JSON.stringify(fileInfo));

          window.location.replace(getFormsSectionFolderUrl(fileInfo!.folderId));
        })
        .otherwise(() => {
          console.error("Unknown start filling mode");
        });
    },
    [
      config?.startFillingMode,
      openShareFormDialog,
      onOpenRoleMappingPanel,
      reportFieldChanges,
    ],
  );

  const onRequestRefreshFile = React.useCallback(async () => {
    if (!fileInfo?.id) return;

    const action = getRefreshFileAction(
      searchParams.get("action"),
      config?.editorConfig.mode,
    );

    const res = await openEdit(
      fileInfo.id,
      undefined,
      doc,
      undefined,
      shareKey,
      config?.editorType,
      action,
    );

    getDocEditor()?.refreshFile(res);
  }, [
    fileInfo?.id,
    doc,
    shareKey,
    searchParams,
    config?.editorType,
    config?.editorConfig.mode,
  ]);

  const onInfo = React.useCallback(
    async (e: object) => {
      onSDKInfo(e);

      // Add to recently viewed files in any mode (read or edit)
      if (
        successAuth &&
        fileInfo?.id &&
        fileInfo?.rootFolderType !== FolderType.DefaultTemplates
      ) {
        addFileToRecentlyViewed(fileInfo.id);
      }
    },
    [onSDKInfo, successAuth, fileInfo?.id],
  );

  return {
    createUrl,
    documentReady,
    usersInRoom,

    onDocumentReady,
    onUserActionRequired,
    onSDKRequestOpen,
    onSDKRequestReferenceData,
    onSDKAppReady,
    onSDKRequestClose,
    onSDKRequestCreateNew,
    onSDKRequestHistory,
    onSDKRequestUsers,
    onSDKRequestSendNotify,
    onSDKRequestRestore,
    onSDKRequestHistoryData,
    onDocumentStateChange,
    onMetaChange,
    onMakeActionLink,
    // onRequestStartFilling,
    setDocTitle,
    onSubmit,
    onRequestFillingStatus,
    onRequestStartFilling,
    onRequestRefreshFile,
    onInfo,
  };
};

export default useEditorEvents;
