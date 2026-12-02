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

import { RoomsType } from "@onlyoffice/apps-ui-kit/enums";

import { VectorizationStatus } from "../../enums";
import { request } from "../client";
import { isChatCapableProfile } from "./enums";
import { getProfileAssignments, getProfileById } from "./index";
import { getProgress } from "../files";
import type { TOperation } from "../files/types";

/**
 * AI Projects: a project is a room of type 12 under the "AI rooms" root
 * (`FolderType.AiHub`) that links Instructions rooms and Knowledge rooms and
 * shares them with a team. The project is an ordinary room of `files/rooms`
 * (list with `searchArea=AiHub&type=12`, create, read, update, delete); its
 * linked rooms are `files/rooms/{id}/sources` and the skills of those rooms
 * `files/rooms/{id}/skills`. The project's model is proxied by ASC.AI.Chat
 * (`ai/projects/{id}/model`) until Files serves it. The project's own
 * instructions and suggestion chips (`files/rooms/{id}/instructions`,
 * `files/rooms/{id}/suggestions`) are removed on the server: their requests
 * are commented out and both are always empty. This
 * module composes the `aiProject` block the page reads from the room, its
 * sources, its model, its instructions and its suggestions. The list answers the rooms
 * without the block (`aiProject.partial`): a project is read again when it
 * is opened or picked.
 *
 * Everything a project shares with a room (pin, mute, leave, owner change,
 * members, invitation links, history) goes through the room routes in
 * `api/rooms`, `api/files` and `api/settings`, as the room panels already do.
 */

const roomsUrl = "/files/rooms";
const modelUrl = (id: number) => `${roomsUrl}/${id}/model`;
// The server removed `files/rooms/{id}/instructions` and
// `files/rooms/{id}/suggestions`: their requests are commented out below,
// and an agent has no instructions or suggestions of its own any more.
// const instructionsUrl = (id: number) => `${roomsUrl}/${id}/instructions`;
// const suggestionsUrl = (id: number) => `${roomsUrl}/${id}/suggestions`;

/** `FileShare` on the server, limited to what a project uses: a Member is the room's Content creator. */
export const AiProjectAccess = {
  None: 0,
  Owner: 1,
  ProjectManager: 9,
  Member: 11,
} as const;
export type TAiProjectAccess =
  (typeof AiProjectAccess)[keyof typeof AiProjectAccess];

export const INSTRUCTIONS_ROOM_TYPE = RoomsType.InstructionsRoom;
export const KNOWLEDGE_ROOM_TYPE = RoomsType.KnowledgeRoom;
export const AI_PROJECT_ROOM_TYPE = RoomsType.AiProjectRoom;
/** Rooms of one type a project links at most (`AiHubService.MaxRoomsPerType`). */
export const AI_PROJECT_MAX_ROOMS_PER_TYPE = 20;
/** Suggestion chips a project keeps at most. */
export const AI_PROJECT_MAX_SUGGESTIONS = 10;
/** Characters the instructions, and each prompt of a suggestion, hold at most. */
export const AI_PROJECT_MAX_TEXT_LENGTH = 10000;
/** Characters the label of a suggestion holds at most. */
export const AI_PROJECT_MAX_SUGGESTION_NAME_LENGTH = 255;

/** A suggestion chip of the project's empty chat: its label, and the prompt a click puts into the composer. */
export type TAiProjectSuggestion = {
  name: string;
  prompt: string;
};

export type TAiProjectUser = {
  id: string;
  displayName: string;
  email?: string;
  avatarSmall?: string;
  hasAvatar?: boolean;
  isOwner?: boolean;
  isAdmin?: boolean;
  isRoomAdmin?: boolean;
  isCollaborator?: boolean;
  isVisitor?: boolean;
};

export type TAiProjectProfile = {
  id: string;
  name: string | null;
  provider: string | null;
  available: boolean;
};

export type TAiProjectSource = {
  id: number;
  /** "" when the room is not available (the server sends `null`). */
  title: string;
  roomType: number;
  /** `false` when the room was deleted, changed type or the caller cannot read it. */
  available: boolean;
  /** The room is in the Archive: it stays usable, read-only. */
  archived: boolean;
  logo?: TAiProjectLogo;
  skillsCount?: number;
  indexedFiles?: number;
  totalFiles?: number;
  /** Knowledge: files whose vectorization failed. */
  failedFiles?: number;
};

/** A room logo: its colour (with `#`) and the built-in cover drawn in it, or uploaded sizes. */
export type TAiProjectLogo = {
  color: string;
  /** The built-in cover drawn in `color`, as the rooms carry it; absent for initials. */
  cover?: TAiProjectCover | null;
  small?: string;
  medium?: string;
  large?: string;
  original?: string;
};

/** A built-in room cover: its id and the SVG it is drawn from. */
export type TAiProjectCover = { id: string; data: string };

/**
 * A non-fatal problem of the last create or update, after the project itself
 * was saved. `roomUnavailable`: rooms the server refused to link or unlink;
 * `modelNotSaved`: the model the server refused to store;
 * `instructionsNotSaved`: the instructions the server refused to store;
 * `suggestionsNotSaved`: the suggestions the server refused to store.
 */
export type TAiProjectWarning = {
  code: "roomUnavailable" | "modelNotSaved" | "instructionsNotSaved" | "suggestionsNotSaved";
  roomId: number | null;
  subjectId: string | null;
  /** Localised on the server. */
  message: string;
};

export type TAiProjectSettings = {
  profile: TAiProjectProfile | null;
  /** The project's own instructions to the chat (its role, tone, main tasks); "" when none. */
  instructions: string;
  /** The suggestion chips of the project's empty chat, in their order. */
  suggestions: TAiProjectSuggestion[];
  instructionsRooms: TAiProjectSource[];
  knowledgeRooms: TAiProjectSource[];
  canEditSettings: boolean;
  /** Present only right after a change that skipped something. */
  warnings?: TAiProjectWarning[];
  /**
   * The room came without its block (the list answers none): the rooms are
   * unknown until the project is read on its own.
   */
  partial?: true;
  /**
   * The model could not be read: `profile` is `null` for want of an answer,
   * not because the project has no model of its own. The chat runs on as
   * the server decides; the project form must not save over the real model.
   */
  modelUnread?: true;
};

/** The room security flags a project reads, plus `Leave`, which the client derives. */
export type TAiProjectSecurity = {
  Read: boolean;
  Rename: boolean;
  EditRoom: boolean;
  EditAccess: boolean;
  ChangeOwner: boolean;
  Delete: boolean;
  Pin: boolean;
  Mute: boolean;
  Leave: boolean;
};

export type TAiProject = {
  id: number;
  title: string;
  roomType: number;
  created: string;
  updated: string;
  createdBy: TAiProjectUser | null;
  updatedBy: TAiProjectUser | null;
  /** The room tags, by name, as a room carries them. */
  tags: string[];
  pinned: boolean;
  mute: boolean;
  inRoom: boolean;
  access: TAiProjectAccess;
  logo: TAiProjectLogo;
  security: TAiProjectSecurity;
  aiProject: TAiProjectSettings;
  /**
   * The storage the project takes and its quota, as a room carries them;
   * the server sends them only to who may edit the project. The quota
   * follows the AI Chat quota setting (`aiAgentsQuota`).
   */
  usedSpace?: number;
  quotaLimit?: number;
  isCustomQuota?: boolean;
};

export type TAiProjectsPage = {
  folders: TAiProject[];
  /** The projects root; its id is the socket channel `DIR-{id}` of the list. */
  current?: { id: number };
  startIndex: number;
  count: number;
  total: number;
};

export type TAiProjectSettingsRequest = {
  profileId?: string | null;
  /** The instructions to the chat; "" clears them, `undefined` keeps them. */
  instructions?: string;
  /** The suggestion chips, at most `AI_PROJECT_MAX_SUGGESTIONS`; `[]` clears them, `undefined` keeps them. */
  suggestions?: TAiProjectSuggestion[];
  instructionsRoomIds?: number[];
  knowledgeRoomIds?: number[];
  /**
   * The rooms the form shows, as it read them: a room linked by this save is
   * taken from here instead of reading the sources back.
   */
  rooms?: TAiProjectSource[];
};

/** An uploaded logo: the temporary file `files/logos` answered and the crop, as a room takes it. */
export type TAiProjectLogoUpload = {
  tmpFile: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type TAiProjectRequest = {
  title?: string;
  /** The tag names, as a room's create and edit take them; sent when present. */
  tags?: string[];
  /**
   * `color` with or without `#`, the id of a built-in cover ("" for the
   * initials), and `image` for an uploaded picture, sent as the room's `logo`.
   */
  logo?: { color?: string; cover?: string; image?: TAiProjectLogoUpload };
  /** The storage quota in bytes, `-1` for none, as a room takes it; sent when present. */
  quota?: number;
  aiProject?: TAiProjectSettingsRequest;
};

export type TAiProjectSkill = {
  /** The id of the skill's Markdown file. */
  id: string;
  name: string;
  description: string;
};

/** A linked room as the skills and knowledge panels show it. */
type TAiProjectLinkedRoom = {
  id: number;
  /** `null` when the room is not available. */
  title: string | null;
  logo: TAiProjectLogo | null;
  /** `false` when the room is gone or the caller can no longer read it. */
  available: boolean;
};

/**
 * A linked Instructions room as `GET files/rooms/{id}/skills` lists it. The
 * server reads the skills through the project, so every linked room is
 * listed and none is marked unavailable.
 */
export type TAiProjectSkillsRoom = Omit<TAiProjectLinkedRoom, "available"> & {
  skills: TAiProjectSkill[];
};

export type TAiProjectKnowledgeFile = {
  id: number;
  title: string;
  fileExst: string;
  indexed: boolean;
  /** `VectorizationStatus` of the file; `null` when it was never queued. */
  vectorizationStatus?: VectorizationStatus | null;
  /** `Vectorization`: the caller may queue the file again after a failure. */
  security?: { Vectorization: boolean };
};

/** The sort keys of the rooms list a project takes. */
export type TAiProjectsSortBy = "DateAndTime" | "AZ" | "DateAndTimeCreation" | "Tags" | "Author";

export type TAiProjectsQuery = {
  filterValue?: string;
  sortBy?: TAiProjectsSortBy;
  sortOrder?: "ascending" | "descending";
  /** Keeps the projects this user or group is in, as `files/rooms` reads it; `excludeSubject` inverts it. */
  subjectId?: string;
  excludeSubject?: boolean;
  /** Keeps the projects this user owns; combines with `subjectId`, as in the rooms list. */
  subjectOwnerId?: string;
  /** Keeps the projects carrying any of these tags; sent as a JSON array. */
  tags?: string[];
  /** Keeps the projects without tags. */
  withoutTags?: boolean;
  startIndex?: number;
  count?: number;
};

const toParams = (query: Record<string, unknown>) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (Array.isArray(value)) {
      // A list goes as a JSON array (`tags=["a","b"]`), as the rooms filter sends it.
      params.set(key, JSON.stringify(value));
    } else if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  }
  const s = params.toString();
  return s ? `?${s}` : "";
};

/* ------------------------- Room <-> project shape ------------------------- */

/** A linked room as the server sends it inside the `aiProject` block. */
type TRoomSource = Omit<TAiProjectSource, "title" | "available" | "archived" | "logo"> & {
  title: string | null;
  available?: boolean;
  archived?: boolean;
  logo?: Partial<TAiProjectLogo> | null;
};

/** A project as a room route answers it: the room with its `aiProject` block. */
export type TAiProjectRoomDto = Omit<
  Partial<TAiProject>,
  "logo" | "security" | "aiProject" | "usedSpace" | "quotaLimit" | "isCustomQuota"
> & {
  id: number;
  usedSpace?: number | null;
  quotaLimit?: number | null;
  isCustomQuota?: boolean | null;
  logo?: Partial<TAiProjectLogo> | null;
  security?: Record<string, boolean>;
  aiProject?:
    | (Omit<TAiProjectSettings, "instructions" | "suggestions" | "instructionsRooms" | "knowledgeRooms"> & {
        instructions?: string | null;
        suggestions?: TAiProjectSuggestion[] | null;
        instructionsRooms?: TRoomSource[];
        knowledgeRooms?: TRoomSource[];
      })
    | null;
};

/** A room colour comes without the `#` the project components draw with. */
const withHash = (color: string | undefined) =>
  !color ? "" : color.startsWith("#") ? color : `#${color}`;

const toLogo = (logo: Partial<TAiProjectLogo> | null | undefined): TAiProjectLogo => ({
  ...logo,
  color: withHash(logo?.color),
});

/**
 * A project as the page reads it, from the room the Files API answers:
 * the logo colour with `#`, `Leave` derived (rooms have no such flag: anyone
 * in the project but its owner may leave) and, while the room comes without
 * its settings block, an empty one marked `partial`.
 */
export const toAiProject = (folder: TAiProjectRoomDto): TAiProject => {
  const security = folder.security ?? {};
  const access = (folder.access ?? AiProjectAccess.None) as TAiProjectAccess;
  const inRoom = !!folder.inRoom;
  const settings = folder.aiProject;
  const toSource = (source: TRoomSource): TAiProjectSource => ({
    ...source,
    title: source.title ?? "",
    available: source.available ?? true,
    archived: !!source.archived,
    logo: source.logo ? toLogo(source.logo) : undefined,
  });
  return {
    id: folder.id,
    title: folder.title ?? "",
    roomType: folder.roomType ?? AI_PROJECT_ROOM_TYPE,
    created: folder.created ?? "",
    updated: folder.updated ?? "",
    createdBy: folder.createdBy ?? null,
    updatedBy: folder.updatedBy ?? folder.createdBy ?? null,
    tags: folder.tags ?? [],
    pinned: !!folder.pinned,
    mute: !!folder.mute,
    inRoom,
    access,
    logo: toLogo(folder.logo),
    security: {
      Read: !!security.Read,
      Rename: !!security.Rename,
      EditRoom: !!security.EditRoom,
      EditAccess: !!security.EditAccess,
      ChangeOwner: !!security.ChangeOwner,
      Delete: !!security.Delete,
      Pin: !!security.Pin,
      Mute: !!security.Mute,
      Leave: inRoom && access !== AiProjectAccess.Owner,
    },
    aiProject: {
      profile: settings?.profile ?? null,
      instructions: settings?.instructions ?? "",
      suggestions: settings?.suggestions ?? [],
      instructionsRooms: (settings?.instructionsRooms ?? []).map(toSource),
      knowledgeRooms: (settings?.knowledgeRooms ?? []).map(toSource),
      canEditSettings: settings?.canEditSettings ?? !!security.EditRoom,
      ...(settings?.warnings?.length ? { warnings: settings.warnings } : {}),
      ...(settings ? {} : { partial: true as const }),
    },
    // Only when sent: the server answers `usedSpace: null` to who may not edit
    // the project, and the Info panel tells a hidden used space by its absence.
    ...(folder.usedSpace != null ? { usedSpace: folder.usedSpace } : {}),
    ...(folder.quotaLimit != null ? { quotaLimit: folder.quotaLimit } : {}),
    ...(folder.isCustomQuota != null ? { isCustomQuota: folder.isCustomQuota } : {}),
  };
};

/**
 * The project as the room components read it (`TRoom`): the room's own
 * colour (no `#`) and the flags the client derives from the entry kind.
 */
export const aiProjectToRoom = (project: TAiProject) => ({
  ...project,
  logo: { ...project.logo, color: project.logo.color.replace("#", "") },
  isRoom: true,
  isFolder: true,
  isAIProject: true,
  private: false,
  shared: false,
  canShare: project.security.EditAccess,
  fileEntryType: 1,
  filesCount: 0,
  foldersCount: 0,
});

// The room fields `files/rooms` takes; the `aiProject` block goes to the
// sources and model routes.
const toRoomFields = ({ title, tags, logo, quota }: TAiProjectRequest) => {
  const body: Record<string, unknown> = {};
  if (title !== undefined) body.title = title;
  if (quota !== undefined) body.quota = quota;
  if (tags !== undefined) body.tags = tags;
  if (logo?.color !== undefined) body.color = logo.color.replace("#", "");
  if (logo?.cover !== undefined) body.cover = logo.cover;
  if (logo?.image !== undefined) body.logo = logo.image;
  return body;
};

/* --------------------------------- Calls --------------------------------- */

/** `FilterType.FilesOnly`. */
const FILTER_FILES_ONLY = 1;
/** Page size of the Files API; a larger `count` answers 400. */
const FILES_PAGE_SIZE = 100;
/** The most pages of a Knowledge room's files read in one go (5,000 files). */
const KNOWLEDGE_FILES_MAX_PAGES = 50;

/** A linked room as `GET files/rooms/{id}/sources` answers it. */
type TSourceDto = { id: number; title: string; logo?: Partial<TAiProjectLogo> | null };
type TSourcesDto = { instructionsRooms: TSourceDto[]; knowledgeRooms: TSourceDto[] };

const getSources = async (id: number) =>
  (await request({ method: "GET", url: `${roomsUrl}/${id}/sources` })) as TSourcesDto;

/**
 * The profile the project's model names, with its name and provider from
 * the AI profiles (`GET ai/profiles/get-by-id`); a profile that is gone or
 * cannot chat is unavailable.
 */
const toProfile = async (profileId: string | null | undefined): Promise<TAiProjectProfile | null> => {
  if (!profileId) return null;
  try {
    const profile = await getProfileById(profileId);
    if (!profile) throw new Error("Profile not found");
    return {
      id: profileId,
      name: profile.name ?? null,
      provider: profile.providerType ?? null,
      available: isChatCapableProfile(profile),
    };
  } catch {
    return { id: profileId, name: null, provider: null, available: false };
  }
};

/**
 * The project's model (`GET files/rooms/{id}/model`, readable by every
 * member); `null` when none is selected or its profile was removed, and the
 * project runs on the portal default.
 */
const getModel = async (id: number) => getAiProjectModel(id);

/**
 * The project's model as the server has it now. With `known` (the model on
 * screen) the profile is not read again while the model stays the same.
 */
export const getAiProjectModel = async (id: number, known?: TAiProjectProfile | null) => {
  const { profileId } = (await request({ method: "GET", url: modelUrl(id) })) as { profileId?: string | null };
  if (known !== undefined && (profileId ?? null) === (known?.id ?? null)) return known;
  return toProfile(profileId);
};

/**
 * The project's instructions to the chat (`GET files/rooms/{id}/instructions`,
 * readable by every member); "" when none are set.
 */
export const getAiProjectInstructions = async (_id: number) => {
  // Removed on the server (see `instructionsUrl`).
  // const res = (await request({ method: "GET", url: instructionsUrl(id) })) as { instructions?: string | null } | null;
  // return res?.instructions ?? "";
  return "";
};

/** Two suggestion lists with the same chips in the same order. */
const sameSuggestions = (a: TAiProjectSuggestion[], b: TAiProjectSuggestion[]) =>
  a.length === b.length && a.every((item, i) => item.name === b[i].name && item.prompt === b[i].prompt);

/**
 * The suggestion chips of the project's empty chat
 * (`GET files/rooms/{id}/suggestions`, readable by every member); `[]` when none.
 */
export const getAiProjectSuggestions = async (_id: number): Promise<TAiProjectSuggestion[]> => {
  // Removed on the server (see `suggestionsUrl`).
  // const res = (await request({ method: "GET", url: suggestionsUrl(id) })) as {
  //   suggestions?: TAiProjectSuggestion[] | null;
  // } | null;
  // return res?.suggestions ?? [];
  return [];
};

/**
 * The project room with the `aiProject` block composed from its sources,
 * its model (`null`: the portal default) and its instructions; every room
 * the server lists is active and readable.
 */
const toSourceRooms = (sources: TSourcesDto) => {
  const toSource = (roomType: number) => (source: TSourceDto) => ({
    id: source.id,
    title: source.title,
    roomType,
    available: true,
    archived: false,
    logo: source.logo ?? null,
  });
  return {
    instructionsRooms: sources.instructionsRooms.map(toSource(INSTRUCTIONS_ROOM_TYPE)),
    knowledgeRooms: sources.knowledgeRooms.map(toSource(KNOWLEDGE_ROOM_TYPE)),
  };
};

type TChatSettings = { instructions: string; suggestions: TAiProjectSuggestion[] };

const withSources = (
  room: TAiProjectRoomDto,
  sources: TSourcesDto,
  profile: TAiProjectProfile | null,
  { instructions, suggestions }: TChatSettings,
  warnings: TAiProjectWarning[] = [],
): TAiProjectRoomDto => {
  return {
    ...room,
    aiProject: {
      profile,
      instructions,
      suggestions,
      ...toSourceRooms(sources),
      canEditSettings: !!room.security?.EditRoom,
      ...(warnings.length ? { warnings } : {}),
    },
  };
};

const errorMessage = (e: unknown) => {
  const response = (e as { response?: { data?: { error?: { message?: string } | string } } })
    ?.response?.data?.error;
  return (typeof response === "string" ? response : response?.message) || String((e as Error)?.message ?? e);
};

/**
 * Brings the project's sources to the lists asked for: rooms not linked yet
 * are linked, linked rooms left out of a sent list are unlinked, a list not
 * sent keeps its rooms. A refused call does not fail the save, as the
 * project itself is already written: it comes back as a warning.
 */
const syncSources = async (
  id: number,
  settings: TAiProjectSettingsRequest | undefined,
  current: TSourcesDto,
) => {
  const toAdd: number[] = [];
  const toRemove: number[] = [];
  const diff = (wanted: number[] | undefined, linked: TSourceDto[]) => {
    if (!wanted) return;
    const linkedIds = linked.map((room) => room.id);
    toAdd.push(...wanted.filter((roomId) => !linkedIds.includes(roomId)));
    toRemove.push(...linkedIds.filter((roomId) => !wanted.includes(roomId)));
  };
  diff(settings?.instructionsRoomIds, current.instructionsRooms);
  diff(settings?.knowledgeRoomIds, current.knowledgeRooms);

  const warnings: TAiProjectWarning[] = [];
  const attempt = async (method: "POST" | "DELETE", roomIds: number[]) => {
    if (!roomIds.length) return false;
    try {
      await request({ method, url: `${roomsUrl}/${id}/sources`, data: { roomIds } });
      return true;
    } catch (e) {
      warnings.push({
        code: "roomUnavailable",
        roomId: roomIds.length === 1 ? roomIds[0] : null,
        subjectId: null,
        message: errorMessage(e),
      });
      return false;
    }
  };
  const removed = (await attempt("DELETE", toRemove)) ? toRemove : [];
  const added = (await attempt("POST", toAdd)) ? toAdd : [];
  return { warnings, removed, added };
};

/**
 * The sources after a sync: the linked rooms without the unlinked ones, then
 * the newly linked ones as the form read them. Read back from the server
 * only when a newly linked room is not among those.
 */
const syncedSources = async (
  id: number,
  linked: TSourcesDto,
  removed: number[],
  added: number[],
  known: TAiProjectSource[] = [],
): Promise<TSourcesDto> => {
  if (!removed.length && !added.length) return linked;
  const byId = new Map(known.map((room) => [room.id, room]));
  if (added.some((roomId) => !byId.has(roomId))) return getSources(id);
  const next = (rooms: TSourceDto[], roomType: number) => [
    ...rooms.filter((room) => !removed.includes(room.id)),
    ...added
      .map((roomId) => byId.get(roomId)!)
      .filter((room) => room.roomType === roomType)
      .map(({ id: roomId, title, logo }) => ({ id: roomId, title, logo: logo ?? null })),
  ];
  return {
    instructionsRooms: next(linked.instructionsRooms, INSTRUCTIONS_ROOM_TYPE),
    knowledgeRooms: next(linked.knowledgeRooms, KNOWLEDGE_ROOM_TYPE),
  };
};

/**
 * Stores the model sent and answers the one the project keeps; a refused
 * write does not fail the save and comes back as a warning. The server
 * cannot clear a model, so `null` (no profile to pick) and `undefined` keep
 * the model without a write.
 */
const saveModel = async (id: number, profileId: string | null | undefined) => {
  const warnings: TAiProjectWarning[] = [];
  try {
    if (profileId) {
      const res = (await request({ method: "PUT", url: modelUrl(id), data: { profileId } })) as {
        profileId?: string | null;
      };
      return { profile: await toProfile(res.profileId), warnings };
    }
  } catch (e) {
    warnings.push({ code: "modelNotSaved", roomId: null, subjectId: null, message: errorMessage(e) });
  }
  // The model kept: a project the model route cannot read runs on the default.
  return { profile: await getModel(id).catch(() => null), warnings };
};

/**
 * Stores the instructions sent and answers the ones the project keeps; a
 * refused write does not fail the save, keeps `previous` and comes back as
 * a warning.
 */
const saveInstructions = async (_id: number, instructions: string, _previous: string) => {
  const warnings: TAiProjectWarning[] = [];
  // Removed on the server (see `instructionsUrl`): nothing is written.
  // try {
  //   const res = (await request({ method: "PUT", url: instructionsUrl(id), data: { instructions } })) as {
  //     instructions?: string | null;
  //   } | null;
  //   return { instructions: res?.instructions ?? instructions, warnings };
  // } catch (e) {
  //   warnings.push({ code: "instructionsNotSaved", roomId: null, subjectId: null, message: errorMessage(e) });
  //   return { instructions: previous, warnings };
  // }
  return { instructions, warnings };
};

/**
 * Stores the suggestions sent and answers the ones the project keeps; a
 * refused write does not fail the save, keeps `previous` and comes back as
 * a warning.
 */
const saveSuggestions = async (
  _id: number,
  suggestions: TAiProjectSuggestion[],
  _previous: TAiProjectSuggestion[],
) => {
  const warnings: TAiProjectWarning[] = [];
  // Removed on the server (see `suggestionsUrl`): nothing is written.
  // try {
  //   const res = (await request({ method: "PUT", url: suggestionsUrl(id), data: { suggestions } })) as {
  //     suggestions?: TAiProjectSuggestion[] | null;
  //   } | null;
  //   return { suggestions: res?.suggestions ?? suggestions, warnings };
  // } catch (e) {
  //   warnings.push({ code: "suggestionsNotSaved", roomId: null, subjectId: null, message: errorMessage(e) });
  //   return { suggestions: previous, warnings };
  // }
  return { suggestions, warnings };
};

export const getAiProjects = async (
  query: TAiProjectsQuery = {},
  signal?: AbortSignal,
) => {
  const res = await request({
    method: "GET",
    url: `${roomsUrl}${toParams({ ...query, searchArea: "AiHub", type: AI_PROJECT_ROOM_TYPE })}`,
    signal,
  });
  // An envelope that reports `total` reaches here as `{ total, items }`.
  const page = (
    res && typeof res === "object" && "items" in res ? (res as { items: unknown }).items : res
  ) as Omit<TAiProjectsPage, "folders"> & { folders: TAiProjectRoomDto[] };
  return { ...page, folders: page.folders.map(toAiProject) } as TAiProjectsPage;
};

/** An agent that uses a skill set or a knowledge base, as the room lists it. */
export type TAiRoomProject = {
  id: number;
  title: string;
  logo: TAiProjectLogo;
};

export type TAiRoomProjectsPage = {
  items: TAiRoomProject[];
  /** The agents of all pages the caller may read. */
  total: number;
};

/**
 * The agents that use a skill set or a knowledge base
 * (`GET files/rooms/{id}/projects`), one page sorted by title. Only the
 * agents the caller may read are listed, so `total` can be lower than the
 * room's `linkedProjectsCount`, which counts every agent.
 */
export const getAiRoomProjects = async (
  roomId: number,
  query: { startIndex?: number; count?: number } = {},
  signal?: AbortSignal,
): Promise<TAiRoomProjectsPage> => {
  const res = await request({
    method: "GET",
    url: `${roomsUrl}/${roomId}/projects${toParams(query)}`,
    signal,
  });
  // An envelope that reports `total` reaches here as `{ total, items }`.
  const paged = !!res && typeof res === "object" && "items" in res;
  const list = ((paged ? (res as { items: unknown }).items : res) ?? []) as (Omit<TAiRoomProject, "logo"> & {
    logo?: Partial<TAiProjectLogo> | null;
  })[];
  return {
    items: list.map((project) => ({ id: project.id, title: project.title ?? "", logo: toLogo(project.logo) })),
    total: paged ? Number((res as { total?: number }).total ?? list.length) : list.length,
  };
};

/** Drops the project's uploaded logo; it is drawn by its colour and cover again. */
export const deleteAiProjectLogo = async (id: number) => {
  const res = await request({ method: "DELETE", url: `${roomsUrl}/${id}/logo` });
  return toAiProject(res as TAiProjectRoomDto);
};

/** The project with its `modelUnread` mark set or dropped. */
const withModelUnread = (project: TAiProject, unread: boolean): TAiProject => {
  const { modelUnread: _, ...aiProject } = project.aiProject;
  return { ...project, aiProject: unread ? { ...aiProject, modelUnread: true } : aiProject };
};

/**
 * Reads a project in full. A model that cannot be read leaves the project
 * without one, marked `modelUnread`; with `requireModel` (the project form,
 * which saves the model it shows) the read fails instead.
 */
export const getAiProject = async (id: number, options?: { requireModel?: boolean }) => {
  let modelUnread = false;
  const [room, sources, profile, instructions, suggestions] = await Promise.all([
    request({ method: "GET", url: `${roomsUrl}/${id}` }),
    getSources(id),
    options?.requireModel
      ? getModel(id)
      : getModel(id).catch(() => {
          modelUnread = true;
          return null;
        }),
    // Instructions or suggestions that cannot be read leave the chat without them.
    getAiProjectInstructions(id).catch(() => ""),
    getAiProjectSuggestions(id).catch(() => []),
  ]);
  const project = toAiProject(withSources(room as TAiProjectRoomDto, sources, profile, { instructions, suggestions }));
  return modelUnread ? withModelUnread(project, true) : project;
};


/** What a project's tile in the list says about it: its model and the names of its linked rooms. */
export type TAiProjectSummary = {
  /** The model's name; `null` when none is selected and the project runs on the portal default. */
  model: string | null;
  /** `false` when the stored model is gone or cannot chat. */
  modelAvailable: boolean;
  skills: string[];
  knowledge: string[];
};

/** The summary of a project already read in full. */
export const toAiProjectSummary = ({ aiProject }: TAiProject): TAiProjectSummary => ({
  model: aiProject.profile?.name ?? null,
  modelAvailable: aiProject.profile?.available !== false,
  skills: aiProject.instructionsRooms.map((room) => room.title).filter(Boolean),
  knowledge: aiProject.knowledgeRooms.map((room) => room.title).filter(Boolean),
});

/**
 * The name of the model an agent without one of its own runs on: the profile
 * bound to the `Chat` action, or to the `Default` slot when that action has
 * none. `null` when neither is bound or the profile cannot be read.
 */
export const getDefaultChatModelName = async (): Promise<string | null> => {
  try {
    const assignments = await getProfileAssignments();
    const profileId = assignments.Chat ?? assignments.Default;
    if (!profileId) return null;
    return (await getProfileById(profileId))?.name ?? null;
  } catch {
    return null;
  }
};

/**
 * The summary of a project of the list, which answers the rooms without
 * their settings: its linked rooms and its model, without the room itself,
 * the instructions or the suggestions.
 */
export const getAiProjectSummary = async (id: number): Promise<TAiProjectSummary> => {
  const [sources, profile] = await Promise.all([
    getSources(id),
    // A model that cannot be read leaves the project on the portal default.
    getModel(id).catch(() => null),
  ]);
  const titles = (rooms: TSourceDto[] | undefined) => (rooms ?? []).map((room) => room.title).filter(Boolean);
  return {
    model: profile?.name ?? null,
    modelAvailable: profile?.available !== false,
    skills: titles(sources.instructionsRooms),
    knowledge: titles(sources.knowledgeRooms),
  };
};

/**
 * The open project with its model and linked rooms as the server has them
 * now, after an edit made elsewhere (the room update announces it). The room
 * itself is not read again; the profile is read only for a new model.
 */
export const refreshAiProjectSettings = async (project: TAiProject): Promise<TAiProject> => {
  const known = project.aiProject.profile;
  const knownInstructions = project.aiProject.instructions;
  const knownSuggestions = project.aiProject.suggestions;
  // A model still unread stays marked; one read now drops the mark.
  let modelUnread = !!project.aiProject.modelUnread;
  const [sources, profile, instructions, readSuggestions] = await Promise.all([
    getSources(project.id),
    getAiProjectModel(project.id, known)
      .then((read) => {
        modelUnread = false;
        return read;
      })
      .catch(() => known),
    getAiProjectInstructions(project.id).catch(() => knownInstructions),
    getAiProjectSuggestions(project.id).catch(() => knownSuggestions),
  ]);
  // The same chips keep their list, so the chat does not rebuild them.
  const suggestions = sameSuggestions(readSuggestions, knownSuggestions) ? knownSuggestions : readSuggestions;
  const { instructionsRooms, knowledgeRooms } = toAiProject(
    withSources({ id: project.id }, sources, profile, { instructions, suggestions }),
  ).aiProject;
  const ids = (rooms: TAiProjectSource[]) => rooms.map(({ id, title }) => `${id}:${title}`).join(",");
  if (
    profile === known &&
    modelUnread === !!project.aiProject.modelUnread &&
    instructions === knownInstructions &&
    suggestions === knownSuggestions &&
    ids(instructionsRooms) === ids(project.aiProject.instructionsRooms) &&
    ids(knowledgeRooms) === ids(project.aiProject.knowledgeRooms)
  )
    return project;
  return withModelUnread(
    {
      ...project,
      aiProject: { ...project.aiProject, profile, instructions, suggestions, instructionsRooms, knowledgeRooms },
    },
    modelUnread,
  );
};

export const createAiProject = async (data: TAiProjectRequest) => {
  const room = (await request({
    method: "POST",
    url: roomsUrl,
    data: { ...toRoomFields(data), roomType: AI_PROJECT_ROOM_TYPE },
  })) as TAiProjectRoomDto;
  const none: TSourcesDto = { instructionsRooms: [], knowledgeRooms: [] };
  const { warnings, removed, added } = await syncSources(room.id, data.aiProject, none);
  const sources = await syncedSources(room.id, none, removed, added, data.aiProject?.rooms);
  // A new project runs on the default until a model is chosen.
  const model = data.aiProject?.profileId
    ? await saveModel(room.id, data.aiProject.profileId)
    : { profile: null, warnings: [] };
  // A new project has no instructions until some are written.
  const text = data.aiProject?.instructions ?? "";
  const saved = text ? await saveInstructions(room.id, text, "") : { instructions: "", warnings: [] };
  const chips = data.aiProject?.suggestions ?? [];
  const savedChips = chips.length ? await saveSuggestions(room.id, chips, []) : { suggestions: [], warnings: [] };
  return toAiProject(
    withSources(
      room,
      sources,
      model.profile,
      { instructions: saved.instructions, suggestions: savedChips.suggestions },
      [...warnings, ...model.warnings, ...saved.warnings, ...savedChips.warnings],
    ),
  );
};

/** The room fields of an edit that differ from the opened project; an uploaded picture always goes. */
const changedRoomFields = (fields: Record<string, unknown>, current: TAiProject) => {
  const changed = { ...fields };
  if (changed.title === current.title) delete changed.title;
  const tags = changed.tags as string[] | undefined;
  if (tags && tags.length === current.tags.length && tags.every((tag) => current.tags.includes(tag)))
    delete changed.tags;
  const sameColor = changed.color === current.logo.color.replace("#", "");
  const sameCover = changed.cover === (current.logo.cover?.id ?? "");
  // A room takes its colour and cover together.
  if (sameColor && sameCover) {
    delete changed.color;
    delete changed.cover;
  }
  return changed;
};

/**
 * Saves the edit form. `current` is the project as the form opened it: its
 * linked rooms are the base of the sources diff and its model is not
 * written again when the form keeps it, so a save sends only what changed.
 * The sources are not read back: what was linked and unlinked is applied
 * to them (see `syncedSources`).
 */
export const updateAiProject = async (id: number, data: TAiProjectRequest, current?: TAiProject) => {
  const fields = current ? changedRoomFields(toRoomFields(data), current) : toRoomFields(data);
  const toSourceDto = ({ id: roomId, title, logo }: TAiProjectSource): TSourceDto => ({
    id: roomId,
    title,
    logo: logo ?? null,
  });
  const known: TSourcesDto | null = current
    ? {
        instructionsRooms: current.aiProject.instructionsRooms.map(toSourceDto),
        knowledgeRooms: current.aiProject.knowledgeRooms.map(toSourceDto),
      }
    : null;
  // With nothing of the room itself changed, it is neither written nor read:
  // the opened project stands for it.
  const keepRoom = !!current && !Object.keys(fields).length;
  const [room, linked] = await Promise.all([
    keepRoom
      ? null
      : request(
          Object.keys(fields).length
            ? { method: "PUT", url: `${roomsUrl}/${id}`, data: fields }
            : { method: "GET", url: `${roomsUrl}/${id}` },
        ),
    known ?? getSources(id),
  ]);
  const { warnings, removed, added } = await syncSources(id, data.aiProject, linked);
  const sources = await syncedSources(id, linked, removed, added, data.aiProject?.rooms);
  const profileId = data.aiProject?.profileId;
  const keepModel =
    !!current && (profileId === undefined || profileId === (current.aiProject.profile?.id ?? null));
  const model = keepModel
    ? { profile: current.aiProject.profile, warnings: [] as TAiProjectWarning[] }
    : await saveModel(id, profileId);
  // A model kept from a project whose model could not be read is still unknown.
  const modelUnread = keepModel && !!current?.aiProject.modelUnread;
  // The instructions are written only when the form changed them; without
  // the opened project they are read back.
  const text = data.aiProject?.instructions;
  const previous = current?.aiProject.instructions ?? "";
  const saved =
    text === undefined || (current && text === previous)
      ? {
          instructions: current ? previous : await getAiProjectInstructions(id).catch(() => ""),
          warnings: [] as TAiProjectWarning[],
        }
      : await saveInstructions(id, text, previous);
  // The suggestions likewise.
  const chips = data.aiProject?.suggestions;
  const previousChips = current?.aiProject.suggestions ?? [];
  const savedChips =
    chips === undefined || (current && sameSuggestions(chips, previousChips))
      ? {
          suggestions: current ? previousChips : await getAiProjectSuggestions(id).catch(() => []),
          warnings: [] as TAiProjectWarning[],
        }
      : await saveSuggestions(id, chips, previousChips);
  const chat = { instructions: saved.instructions, suggestions: savedChips.suggestions };
  const allWarnings = [...warnings, ...model.warnings, ...saved.warnings, ...savedChips.warnings];
  if (current && !room) {
    const { aiProject } = toAiProject(
      withSources(
        { id, security: current.security } as TAiProjectRoomDto,
        sources,
        model.profile,
        chat,
        allWarnings,
      ),
    );
    return withModelUnread({ ...current, aiProject }, modelUnread);
  }
  return withModelUnread(
    toAiProject(withSources(room as TAiProjectRoomDto, sources, model.profile, chat, allWarnings)),
    modelUnread,
  );
};

/** How often a queued delete is asked how far it got. */
export const AI_PROJECT_DELETE_POLL_MS = 1000;

/**
 * Deletes a project for good. The server queues the delete as a file
 * operation: it is followed until it ends, as the Files list follows its
 * own, and one that ends with an error rejects with it. An operation the
 * server no longer lists has ended.
 */
export const deleteAiProject = async (id: number) => {
  let operation = (await request({
    method: "DELETE",
    url: `${roomsUrl}/${id}`,
    data: { deleteAfter: false },
  })) as TOperation | undefined;
  while (operation?.id && !operation.finished && !operation.error) {
    await new Promise((resolve) => {
      setTimeout(resolve, AI_PROJECT_DELETE_POLL_MS);
    });
    const operationId: string = operation.id;
    operation = (await getProgress(operationId))?.find((item) => item.id === operationId);
  }
  if (operation?.error) throw new Error(operation.error);
};

export const getAiProjectSkills = async (id: number) => {
  const res = await request({ method: "GET", url: `${roomsUrl}/${id}/skills` });
  return (res as { rooms: TAiProjectSkillsRoom[] }).rooms.map((room) => ({
    ...room,
    logo: room.logo ? toLogo(room.logo) : null,
  }));
};

type TKnowledgeFileDto = {
  id: number;
  title: string;
  fileExst?: string;
  vectorizationStatus?: VectorizationStatus | null;
  security?: { Vectorization?: boolean };
};

/** A page of a folder's files; an envelope that reports `total` reaches here as `{ total, items }`. */
const readFilesPage = async (roomId: number, startIndex: number, count: number) => {
  const res = await request({
    method: "GET",
    url: `/files/${roomId}${toParams({ filterType: FILTER_FILES_ONLY, startIndex: startIndex || undefined, count })}`,
  });
  const page = (
    res && typeof res === "object" && "items" in res ? (res as { items: unknown }).items : res
  ) as { files?: TKnowledgeFileDto[]; total?: number } | null;
  return { files: page?.files ?? [], total: page?.total };
};

/**
 * A linked Knowledge room's files (`GET files/{roomId}`, files only) with
 * their vectorization state: the Knowledge card's expanded row and the state
 * of a knowledge base. The room is read page by page until its `total` is
 * in, up to `KNOWLEDGE_FILES_MAX_PAGES` pages.
 */
export const getAiProjectKnowledgeFiles = async (roomId: number): Promise<TAiProjectKnowledgeFile[]> => {
  const files: TKnowledgeFileDto[] = [];
  for (let pageIndex = 0; pageIndex < KNOWLEDGE_FILES_MAX_PAGES; pageIndex += 1) {
    const page = await readFilesPage(roomId, files.length, FILES_PAGE_SIZE);
    files.push(...page.files);
    // The last page: shorter than asked, or the total reached.
    if (page.files.length < FILES_PAGE_SIZE || (page.total !== undefined && files.length >= page.total)) break;
  }
  return files.map((file) => {
    const status = file.vectorizationStatus ?? null;
    return {
      id: file.id,
      title: file.title,
      fileExst: file.fileExst ?? file.title.slice(file.title.lastIndexOf(".")),
      indexed: status === VectorizationStatus.Completed,
      vectorizationStatus: status,
      security: { Vectorization: !!file.security?.Vectorization },
    };
  });
};

/**
 * How many files a linked Knowledge room holds (`GET files/{roomId}`, files
 * only: one row is asked for, the answer's `total` is what is read), for the
 * number in the Knowledge card's title before the room is expanded.
 */
export const getAiProjectKnowledgeFilesCount = async (roomId: number): Promise<number> =>
  (await readFilesPage(roomId, 0, 1)).total ?? 0;
