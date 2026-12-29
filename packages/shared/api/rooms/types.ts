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

import type {
  CreateRoomFromTemplateDto,
  CreateRoomRequestDto,
  CreateThirdPartyRoomRequest,
  RoomGroupRequestDto,
  RoomTemplateDto,
  UpdateRoomRequest,
} from "@onlyoffice/docspace-api-sdk";
import type { TLogo } from "@onlyoffice/apps-ui-kit/types";
import type { TAIRoomChatSettings } from "@onlyoffice/apps-ui-kit/types/ai";

import type { TFile, TFolder, TShareSettings } from "../files/types";
import type {
  DistributedTaskStatus,
  ExportRoomIndexTaskStatus,
  FolderType,
  LinkSharingEntityType,
  RoomsType,
  ShareAccessRights,
  ValidationStatus,
  VectorizationStatus,
} from "../../enums";
import type {
  TAvailableShareRights,
  TCreatedBy,
  TPathParts,
} from "../../types";
import type { TUser } from "../people/types";
import type { TGroup } from "../groups/types";

export type { TAIRoomChatSettings };

export type TRoomSecurity = {
  ChangeOwner: boolean;
  CopyLink: boolean;
  CreateRoomFrom: boolean;
  Embed: boolean;
  IndexExport: boolean;
  HistoryExport: boolean;
  Reconnect: boolean;
  Read: boolean;
  Create: boolean;
  Delete: boolean;
  EditRoom: boolean;
  Rename: boolean;
  CopyTo: boolean;
  Copy: boolean;
  MoveTo: boolean;
  Move: boolean;
  Pin: boolean;
  Mute: boolean;
  EditAccess: boolean;
  Duplicate: boolean;
  Download: boolean;
  CopySharedLink: boolean;
  UseChat: boolean;
  CreateKnowledgeBase: boolean;
  CreateWebsite?: boolean;
};

// Server: KnowledgeBaseSkipReason, sent as its name. `None` is a file the
// knowledge base takes; the others are the first reason that leaves it out.
export type TKnowledgeBaseSkipReason =
  | "None"
  | "NoAccess"
  | "UnsupportedFormat"
  | "TooLarge";

// Server: KnowledgeBaseSourceFileDto.
export type TKnowledgeBaseSourceFile = {
  id: number;
  title: string;
  reason: TKnowledgeBaseSkipReason;
};

// Server: KnowledgeBaseSourceSummaryDto. Every file of the room is counted
// once: either as eligible or under the first reason that leaves it out
// (access, then format, then size). `files` names each counted file.
export type TKnowledgeBaseSourceSummary = {
  eligibleCount: number;
  eligibleSize: number;
  skipped: {
    unsupportedFormat: number;
    tooLarge: number;
    noAccess: number;
  };
  protected: boolean;
  files: TKnowledgeBaseSourceFile[];
};

// Server: CreateKnowledgeBaseFromRoomRequest.
export type TCreateKnowledgeBaseFromRoomData = {
  title: string;
  confirmProtected?: boolean;
};

// Server: KnowledgeBaseCreatingStatusDto, the record of one job. Each start
// makes a job of its own, named by `id`. `roomId` is -1 until the base
// exists and after a failed operation that deleted it; `error` is null when
// there is none. `skippedCount` holds the files of the room that were left
// out as not eligible and the files whose copy failed.
export type TKnowledgeBaseCreatingStatus = {
  id: string;
  sourceRoomId: number;
  roomId: number;
  progress: number;
  error: string | null;
  isCompleted: boolean;
  copiedCount: number;
  skippedCount: number;
};

export type TRoomLifetime = {
  deletePermanently: boolean;
  period: number;
  value: number;
};

export type TWatermark = {
  additions: number;
  imageHeight: number;
  imageScale: number;
  imageWidth: number;
  rotate: number;
  imageUrl?: string;
  text?: string;
  scale?: number;
  image?: File | string;
  isImage?: boolean;
};

/** A room an agent links, as its `aiSummary` names it. */
export type TAiSummaryRoom = { id: number; title: string };

/**
 * What an agent is made of, as its room answers it: its own chat model,
 * `null` when it has none or its profile is gone (`name` is `null` when the
 * models could not be read), and its linked rooms by title.
 */
export type TAiSummary = {
  model: { profileId: string; name: string | null } | null;
  skillSets: TAiSummaryRoom[];
  knowledgeBases: TAiSummaryRoom[];
};

export type TRoom = {
  parentId: number;
  filesCount: number;
  foldersCount: number;
  /**
   * How many agents use the room as a source, readable by the caller or
   * not. Only a skill set and a knowledge base carry it.
   */
  linkedProjectsCount?: number;
  /** Only an agent carries it. */
  aiSummary?: TAiSummary;
  /**
   * How far the files of a knowledge base are indexed: `Failed` when one
   * could not be, else `InProgress` while one is, else `Completed`; `null`
   * when no file is queued. Only a knowledge base carries it.
   */
  vectorizationStatus?: VectorizationStatus | null;
  /**
   * How many websites a knowledge base holds, in any state of indexing: the
   * number of the whole room, whatever the filter of its list. Only a
   * knowledge base carries it.
   */
  websitesCount?: number | null;
  new: number;
  mute: boolean;
  tags: string[];
  logo: TLogo;
  pinned: boolean;
  newRoom?: boolean;
  roomType: RoomsType;
  private: boolean;
  inRoom: boolean;
  id: number;
  usedSpace?: number;
  fileEntryType: number;
  rootFolderId: number;
  canShare: boolean;
  title: string;
  access: ShareAccessRights;
  shared: boolean;
  /**
   * The working external links set on the entry itself. Answered only for a
   * private room and its items, and only to the owner and the room managers;
   * null for anybody else.
   */
  externalLinksCount?: number | null;
  created: string;
  createdBy: TCreatedBy;
  updated: string;
  rootFolderType: FolderType;
  updatedBy: TCreatedBy;
  isArchive?: boolean;
  security: TRoomSecurity;
  lifetime?: TRoomLifetime;
  external?: boolean;
  passwordProtected?: boolean;
  requestToken?: string;
  isLinkExpired?: boolean;
  indexing?: boolean;
  denyDownload?: boolean;
  watermark?: TWatermark;
  providerKey?: string;
  quotaLimit?: number;
  isTemplate?: boolean;
  isAvailable?: boolean;
  isRoom?: boolean;
  chatSettings?: TAIRoomChatSettings;
  shareSettings?: TShareSettings;
  availableShareRights?: TAvailableShareRights;
  path?: TPathParts[];
  sendFormToExternalDB?: boolean;
  saveFormAsXLSX?: boolean;
};

export type TRoomSettings = {
  logo?: unknown;
  lifetime?: unknown;
  watermark?: unknown;
};

type TWithRoomSettings<T> = Omit<T, keyof TRoomSettings> & TRoomSettings;

export type TCreateRoomData = TWithRoomSettings<CreateRoomRequestDto>;

export type TCreateThirdPartyRoomData =
  TWithRoomSettings<CreateThirdPartyRoomRequest>;

export type TEditRoomData = TWithRoomSettings<UpdateRoomRequest>;

export type TCreateRoomFromTemplateData = Omit<
  TWithRoomSettings<CreateRoomFromTemplateDto>,
  "tags"
> & { tags?: unknown };

export type TCreateTemplateData = Omit<RoomTemplateDto, "logo" | "share"> & {
  logo?: unknown;
  share?: unknown;
};

export type TCreateRoomGroupData = Omit<
  RoomGroupRequestDto,
  "icon" | "rooms"
> & {
  icon: string | null;
  rooms: (string | number)[] | null;
};

export type TRoomInvitation = {
  id?: string | number;
  email?: string | null;
  access?: string | number;
};

export type TRoomInvitations = {
  invitations: TRoomInvitation[];
  notify?: boolean;
  message?: string;
  sharingMessage?: string;
  culture?: string;
  force?: boolean;
};

export type TGetRooms = {
  files: TFile[];
  folders: TRoom[];
  current: TFolder;
  pathParts: TPathParts[];
  startIndex: number;
  count: number;
  total: number;
  new: number;
};

export type TExportRoomIndexTask = {
  id: string;
  error: string;
  percentage: number;
  isCompleted: boolean;
  status: ExportRoomIndexTaskStatus;
  resultFileId: number;
  resultFileName: string;
  resultFileUrl: string;
};

export type TNewFilesItem =
  | TFile[]
  | { room: TRoom; items: TFile[] }
  | { agent: TRoom; items: TFile[] };

export type TNewFiles = {
  date: string;
  items: TNewFilesItem[];
};

export type TValidateShareRoom = {
  id: string;
  isAuthenticated: boolean;
  linkId: string;
  shared: boolean;
  status: ValidationStatus;
  tenantId: number;
  title: string;

  isRoom: boolean;
  type: LinkSharingEntityType;

  entityId?: string;
  entityTitle?: string;
  entityType?: LinkSharingEntityType;
  isRoomMember?: boolean;
  /** The link belongs to an item of a private room; absent on any other link. */
  isPrivate?: boolean;
  /**
   * A link of a private item: whether its visitor types a password to make
   * the proof. Without a proof such a link answers the status of a missing
   * password also when it asks for none.
   */
  passwordRequired?: boolean;
  /**
   * The private key of the link sealed under its secret, in the answer to the
   * request whose proof opened the link and in no other.
   */
  linkPrivateKeyEnc?: string;
};

export type TPublicRoomPassword = TValidateShareRoom;

export type RoomMember = {
  access: number;
  oldAccess?: number;
  canEditAccess: boolean;
  isLocked: boolean;
  isOwner: boolean;
  subjectType: number;
  sharedTo: TUser | TGroup;
};

export type TGetRoomMembers = {
  total: number;
  items: RoomMember[];
};

type TAccessibility = {
  ImageView: boolean;
  MediaView: boolean;
  WebView: boolean;
  WebEdit: boolean;
  WebReview: boolean;
  WebCustomFilterEditing: boolean;
  WebRestrictedEditing: boolean;
  WebComment: boolean;
  CoAuhtoring: boolean;
  CanConvert: boolean;
  MustConvert: boolean;
};

export interface TFeedData {
  accessibility?: TAccessibility;
  parentId: number;
  toFolderId: number;
  parentTitle: string;
  parentType: number;
  fromParentType: number;
  fromParentTitle: string;
  fromFolderId?: number;
  id: string | number;
  title?: string;
  newTitle?: string;
  oldTitle?: string;
  oldIndex?: number;
  newIndex?: number;
  viewUrl?: string;
  /** The address of a knowledge base website, kept also once it is deleted. */
  url?: string;
  version?: number;
  lifeTime?: {
    value: number;
    period: number;
  };
  group?: {
    id: string;
    name: string;
    isSystem?: boolean;
  };
  tags?: string[];
  sharedTo?: {
    title: string;
    shareLink: string;
    requestToken: string;
    primary: boolean;
    linkType: number;
    isExpired: boolean;
    internal: boolean;
    id: string;
    denyDownload: boolean;
  };
}

interface Initiator {
  id: string | number;
  avatar: string;
  avatarSmall: string;
  avatarMedium: string;
  avatarMax: string;
  avatarOriginal: string;
  displayName: string;
  hasAvatar: boolean;
  isAnonim: boolean;
  profileUrl: string;
  email?: string;
}

export enum FeedAction {
  Create = "create",
  Upload = "upload",
  Update = "update",
  Convert = "convert",
  Delete = "delete",
  Rename = "rename",
  Move = "move",
  Copy = "copy",
  Revoke = "revoke",
  Change = "changeIndex",
  Reorder = "reorderIndex",
  Submitted = "submitted",
  StartedFilling = "startedFilling",
  Locked = "locked",
  Unlocked = "unlocked",
  Archived = "archived",
  Unarchived = "unarchived",
  Export = "export",
  Invite = "invite",
  CHANGE_COLOR = "changeColor",
  CHANGE_COVER = "changeCover",
  CHANGE_OWNER = "changeOwner",
  DeleteVersion = "deleteVersion",
  FormStartedToFill = "formStartedToFill",
  FormPartiallyFilled = "formPartiallyFilled",
  FormCompletelyFilled = "formCompletelyFilled",
  FormStopped = "formStopped",
  CustomFilterDisabled = "customFilterDisabled",
  CustomFilterEnabled = "customFilterEnabled",
}

export enum FeedTarget {
  File = "file",
  Folder = "folder",
  Room = "room",
  Agent = "agent",
  RoomTag = "roomTag",
  RoomLogo = "roomLogo",
  RoomExternalLink = "roomExternalLink",
  User = "user",
  Group = "group",
  /** A website of a knowledge base. */
  Website = "website",
}

export enum FeedActionKeys {
  FileCreated = "FileCreated",
  FileUploaded = "FileUploaded",
  UserFileUpdated = "UserFileUpdated",
  FileConverted = "FileConverted",
  FileRenamed = "FileRenamed",
  FileMoved = "FileMoved",
  FileMovedToTrash = "FileMovedToTrash",
  FileCopied = "FileCopied",
  FileDeleted = "FileDeleted",
  FileIndexChanged = "FileIndexChanged",
  FormSubmit = "FormSubmit",
  FormOpenedForFilling = "FormOpenedForFilling",
  FileLocked = "FileLocked",
  FileUnlocked = "FileUnlocked",
  FileVersionRemoved = "FileVersionRemoved",
  /** A key write of an encrypted file (MessageAction 5164); the History tab leaves it out. */
  FileKeysSet = "FileKeysSet",
  FormStartedToFill = "FormStartedToFill",
  FormPartiallyFilled = "FormPartiallyFilled",
  FormCompletelyFilled = "FormCompletelyFilled",
  FormStopped = "FormStopped",
  FileCustomFilterDisabled = "FileCustomFilterDisabled",
  FileCustomFilterEnabled = "FileCustomFilterEnabled",
  FolderCreated = "FolderCreated",
  FolderRenamed = "FolderRenamed",
  FolderLocked = "FolderLocked",
  FolderUnlocked = "FolderUnlocked",
  FolderMoved = "FolderMoved",
  FolderMovedToTrash = "FolderMovedToTrash",
  FolderCopied = "FolderCopied",
  FolderDeleted = "FolderDeleted",
  FolderIndexChanged = "FolderIndexChanged",
  FolderIndexReordered = "FolderIndexReordered",
  RoomCreated = "RoomCreated",
  RoomRenamed = "RoomRenamed",
  RoomCopied = "RoomCopied",
  RoomWatermarkSet = "RoomWatermarkSet",
  RoomWatermarkDisabled = "RoomWatermarkDisabled",
  RoomIndexingEnabled = "RoomIndexingEnabled",
  RoomIndexingDisabled = "RoomIndexingDisabled",
  RoomLifeTimeSet = "RoomLifeTimeSet",
  RoomLifeTimeDisabled = "RoomLifeTimeDisabled",
  RoomDenyDownloadEnabled = "RoomDenyDownloadEnabled",
  RoomDenyDownloadDisabled = "RoomDenyDownloadDisabled",
  RoomArchived = "RoomArchived",
  RoomUnarchived = "RoomUnarchived",
  RoomIndexExportSaved = "RoomIndexExportSaved",
  AddedRoomTags = "AddedRoomTags",
  DeletedRoomTags = "DeletedRoomTags",
  RoomLogoCreated = "RoomLogoCreated",
  RoomLogoDeleted = "RoomLogoDeleted",
  RoomColorChanged = "RoomColorChanged",
  RoomCoverChanged = "RoomCoverChanged",
  RoomExternalLinkCreated = "RoomExternalLinkCreated",
  RoomExternalLinkRenamed = "RoomExternalLinkRenamed",
  RoomExternalLinkDeleted = "RoomExternalLinkDeleted",
  RoomExternalLinkRevoked = "RoomExternalLinkRevoked",
  RoomCreateUser = "RoomCreateUser",
  RoomChangeOwner = "RoomChangeOwner",
  RoomUpdateAccessForUser = "RoomUpdateAccessForUser",
  RoomRemoveUser = "RoomRemoveUser",
  RoomInviteResend = "RoomInviteResend",
  RoomGroupAdded = "RoomGroupAdded",
  RoomUpdateAccessForGroup = "RoomUpdateAccessForGroup",
  RoomGroupRemove = "RoomGroupRemove",
  AgentCreated = "AgentCreated",
  AgentRenamed = "AgentRenamed",
  SkillSetCreated = "SkillSetCreated",
  SkillSetRenamed = "SkillSetRenamed",
  KnowledgeBaseCreated = "KnowledgeBaseCreated",
  KnowledgeBaseRenamed = "KnowledgeBaseRenamed",
  SkillSetCopied = "SkillSetCopied",
  KnowledgeBaseCopied = "KnowledgeBaseCopied",
  KnowledgeWebsiteAdded = "KnowledgeWebsiteAdded",
  KnowledgeWebsiteDeleted = "KnowledgeWebsiteDeleted",
}

export type TFeedAction<T = TFeedData> = {
  id: number;
  action: {
    id: number;
    key: FeedActionKeys;
  };
  data: T;
  date: string;
  initiator: Initiator;
  related: Omit<TFeedAction<T>, "related">[];
};

export type TFeed = {
  total: number;
  items: TFeedAction[];
};

export type ExternalSyncDB = {
  id: string;
  forms: { id: number; title: string; success: boolean; error?: string }[];
  error?: string;
  isCompleted: boolean;
  percentage: number;
  status: DistributedTaskStatus;
};
