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

import { http } from "msw";

import { BASE_URL, API_PREFIX } from "../../e2e/utils";
import type { RequestLog } from "../privacyroom";
import { LATIN_NUMBERING_SYSTEM } from "../../../utils/latin-digits";
import { getFilesSettings } from "./filesSettings";

/** RecoveryKeyManager.IsWrapOf: a version 3 wrap of 102 bytes made by `makerId`. */
const isRecoveryKeyWrapOf = (value: string, makerId: string) => {
  let bytes: string;
  try {
    bytes = atob(value);
  } catch {
    return false;
  }
  if (bytes.length !== 102 || btoa(bytes) !== value || bytes.charCodeAt(4) !== 3) {
    return false;
  }
  const maker = Array.from(bytes.slice(38, 54), (c) =>
    c.charCodeAt(0).toString(16).padStart(2, "0"),
  ).join("");
  return maker === makerId.replace(/-/g, "").toLowerCase();
};

/** The user id at bytes 38 to 53 of a version 3 wrap, as IsWrapOf reads it; null for any other value. */
export const recoveryWrapMakerOf = (value: string) => {
  let bytes: string;
  try {
    bytes = atob(value);
  } catch {
    return null;
  }
  if (bytes.length !== 102 || btoa(bytes) !== value || bytes.charCodeAt(4) !== 3) return null;
  const hex = Array.from(bytes.slice(38, 54), (c) =>
    c.charCodeAt(0).toString(16).padStart(2, "0"),
  ).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

export type EncryptedFileKey = {
  userId: string;
  publicKeyId: string;
  privateKeyEnc: string;
};

export type EncryptedFileSeed = {
  id: number;
  title: string;
  serverTitle?: string;
  size?: number;
  encrypted?: boolean;
  fileKeys?: EncryptedFileKey[];
  bytes?: Uint8Array;
  encryptedNameHeader?: string;
  /** One of `folders`; the room itself when left out. */
  folderId?: number;
  /**
   * The working links set on the file, as FileEntryDtoHelper answers them to
   * the owner and the room managers; left out, the entry carries no count,
   * as for any other caller.
   */
  externalLinksCount?: number;
  /** The file's `version` and `versionGroup`; 1 when left out. */
  versionGroup?: number;
  /** The user who created the file; the room's owner when left out. */
  createdBy?: string;
};

export type EncryptedFileRecord = Required<
  Omit<
    EncryptedFileSeed,
    | "bytes"
    | "encryptedNameHeader"
    | "folderId"
    | "externalLinksCount"
    | "versionGroup"
    | "createdBy"
  >
> & {
  externalLinksCount?: number;
  bytes?: Uint8Array;
  encryptedNameHeader?: string;
  folderId?: number;
  versionGroup?: number;
  createdBy?: string;
};

export type EncryptedFolderSeed = { id: number; title: string };

export type UploadSessionRecord = {
  id: string;
  /** The account that opened the session. */
  userId: string;
  folderId: number;
  fileName: string;
  fileSize: number;
  encrypted: boolean;
  chunks: Uint8Array[];
  completed: boolean;
  resultFileId?: number;
  created: string;
  expired: string;
};

export type EncryptedFilesHandlerHandle = {
  getFiles: () => EncryptedFileRecord[];
  getFile: (fileId: number) => EncryptedFileRecord;
  setFiles: (files: EncryptedFileSeed[]) => void;
  setFileKeys: (fileId: number, keys: EncryptedFileKey[]) => void;
  setRoomUserKeys: (keys: RoomMemberKeyEntry[]) => void;
  /** Marks a file as lying outside a private room (publickeys answers 415). */
  setFileOutsidePrivateRoom: (fileId: number) => void;
  /**
   * Marks users who cannot read the room's files: a key write skips their
   * entry and names them in `skippedUserIds`. The mock keeps no access list,
   * so the spec says who the server would refuse.
   */
  setUnreadableUsers: (userIds: string[]) => void;
  /**
   * The working external links of the room and of its items, each with the
   * files it covers (the mock keeps no tree of folders, so the spec names
   * them): a link is a recipient of the keys of those files.
   */
  setLinks: (links: Array<{ id: string; fileIds: number[] }>) => void;
  /**
   * The users who may change the room's access (its owner and managers), for
   * the missing-keys route. Until set, the owner and every user with a key in
   * `roomUserKeys` may.
   */
  setRoomAccessManagers: (userIds: string[]) => void;
  /**
   * The users who may change the owner of the room: its owner, and a
   * DocSpace admin who is a member of it (FileSecurity, ChangeOwner on a
   * private room). Until set, the caller may.
   */
  setOwnerChangers: (userIds: string[]) => void;
  /**
   * Mirrors the private-room branch of FileSharingAceHelper
   * .SetAceObjectAsync: the users whose share on the room was removed lose
   * their entries on every file of the room, its folders included
   * (RevokeFileKeysAsync); the room's creator keeps theirs, and an
   * ordinary room keeps every key.
   */
  revokeFileKeys: (userIds: string[]) => void;
  /** Answers as another signed-in user until `reset`. */
  setCurrentUserId: (userId: string) => void;
  /**
   * The recovery key of the portal (RecoveryKeyManager.GetAsync); null when
   * it has none. A key write treats an entry for its id by its own rules.
   */
  setRecoveryKey: (key: { id: string; state: string } | null) => void;
  /**
   * Whether the caller may create in the room (FileSecurity.CanCreateAsync
   * on the parent room); a key write answers 403 without it. True until set.
   */
  setCallerMayCreate: (mayCreate: boolean) => void;
  /** A SaaS portal: the batch key routes of the port answer 403. */
  setSaas: (isSaas: boolean) => void;
  /**
   * Files whose keys the storage fails to store, after every check passed:
   * the item of a batch carries `error` 500, the write for one file answers
   * 500, and nothing is stored for them.
   */
  setStoreFailure: (fileIds: number[]) => void;
  /**
   * The bytes a new upload may take (the room's free space); a session for a
   * larger file is refused as the server refuses it. Null lifts the limit.
   */
  setFreeSpace: (bytes: number | null) => void;
  getSessions: () => UploadSessionRecord[];
  getRequests: () => RequestLog[];
  reset: () => void;
};

export type RoomMemberKeyEntry = {
  id: string;
  userId: string;
  publicKey: string;
  privateKeyEnc: string;
  date: string;
  cryptoEngineId: string;
};

export type EncryptedFilesHandlerOptions = {
  roomId: number;
  initialFiles?: EncryptedFileSeed[];
  ownerId?: string;
  roomUserKeys?: RoomMemberKeyEntry[];
  /** The signed-in user: access reads return only this user's entries. */
  currentUserId?: string;
  /** The signed-in user's own key pairs, returned as `userKeys`. */
  callerKeys?: RoomMemberKeyEntry[];
  /**
   * The room lies in the Archive section. Rights then follow the Archive
   * branch of FileSecurity.FilterEntryAsync (FileSecurity.cs, FolderType.Archive)
   * for the room owner: files keep Read, Download, ReadHistory and Copy and
   * lose Edit, Rename, Move, Delete and Duplicate; the room denies Create,
   * CopyTo and MoveTo.
   */
  archived?: boolean;
  /** `false` serves an ordinary room through the same routes. */
  isPrivate?: boolean;
  /** The room's title; "Private Room" when left out. */
  title?: string;
  /** Folders directly inside the room. */
  folders?: EncryptedFolderSeed[];
  /**
   * The rights of the active room, as FolderDtoHelper sends them in
   * `security`; the active room carries none when left out.
   */
  roomSecurity?: Record<string, boolean>;
  /**
   * Mock-only: rights the archived room reports in place of the server's,
   * for a spec that checks the client does not rely on them.
   */
  archivedRoomSecurity?: Record<string, boolean>;
  /**
   * Mock-only: another instance serves other rooms in the same spec, so a
   * file, folder or upload session this room does not hold falls through to
   * it instead of being answered 403 or 404.
   */
  withOtherRooms?: boolean;
  handle?: { current: EncryptedFilesHandlerHandle | null };
};

const DEFAULT_CURRENT_USER_ID = "66faa6e4-f133-11ea-b126-00ffeec8b4ef"; // matches successSelf
const MOCK_TENANT_ID = 1;
/** The Rooms section folder id the room mocks share (see privateRoomList.ts). */
const ROOMS_SECTION_ID = 2002;
/** The Archive section folder id of the root mock (see root.ts). */
const ARCHIVE_SECTION_ID = 11244;

const sectionOf = (archived: boolean) =>
  archived
    ? { id: ARCHIVE_SECTION_ID, title: "Archive", folderType: 20 }
    : { id: ROOMS_SECTION_ID, title: "Rooms", folderType: 14 };
/** ChunkedUploadSessionHolder.SlidingExpiration. */
const SESSION_SLIDING_EXPIRATION_MS = 12 * 60 * 60 * 1000;
/** FileUploader.EncryptedFileNameRegex. */
const ENCRYPTED_FILE_NAME =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(\.[a-z0-9]+)?$/;

/** Configuration.DocType for the extensions the mock seeds use. */
const DOCUMENT_TYPE_BY_EXTENSION = {
  docx: "word",
  xlsx: "cell",
  pptx: "slide",
  pdf: "pdf",
} as const;
/**
 * The extensions of the mock's seeds whose category File.FilterType reports
 * as a document, a spreadsheet or a presentation.
 */
const OFFICE_EXTENSIONS = [".docx", ".xlsx", ".pptx"];
/** FileChecker.Dse3Magic and Dse3FlagIsForm: the form bit of the flags byte. */
const DSE3_MAGIC = [0x44, 0x53, 0x45, 0x33];
const DSE3_FLAGS_OFFSET = 6;
const DSE3_FLAG_IS_FORM = 0x02;
/**
 * Mirrors FileChecker.CheckExtendedPDFstream for an encrypted upload: the
 * stored bytes start with the DSE3 magic and carry the form bit.
 */
const hasFormFlag = (bytes?: Uint8Array) =>
  !!bytes &&
  bytes.length > DSE3_FLAGS_OFFSET &&
  DSE3_MAGIC.every((b, i) => bytes[i] === b) &&
  (bytes[DSE3_FLAGS_OFFSET] & DSE3_FLAG_IS_FORM) !== 0;

/**
 * Mirrors FileUtility.GetAccessibility: every entry is decided by the
 * extension of the stored title against the portal's extension lists (the
 * ones the files-settings mock serves), nothing by the encrypted flag.
 * WebView is GetWebViewAccessibility (a web-previewed extension other than
 * .pdf); WebReview, WebCustomFilterEditing and WebComment also need WebEdit.
 * CanConvert is false for a file whose room is private (FileUtility.CanConvert).
 */
const viewAccessibilityOf = (fileExst: string) => {
  const ext = fileExst.toLowerCase();
  const s = getFilesSettings();
  const has = (list: string[] | undefined) =>
    !!list?.some((r) => r.toLowerCase() === ext);
  const webEdit = has(s.extsWebEdited);
  return {
    ImageView: has(s.extsImagePreviewed),
    MediaView: has(s.extsMediaPreviewed),
    WebView: ext !== ".pdf" && has(s.extsWebPreviewed),
    WebEdit: webEdit,
    WebReview: has(s.extsWebReviewed) && webEdit,
    WebCustomFilterEditing: has(s.extsWebCustomFilterEditing) && webEdit,
    WebRestrictedEditing: has(s.extsWebRestrictedEditing),
    WebComment: has(s.extsWebCommented) && webEdit,
    CanConvert: false,
    MustConvert: has(s.extsMustConvert),
  };
};


/** What a key route answers for one file: its answer, or a refusal. */
type FileAccessOutcome<T> =
  | { ok: true; value: T }
  | { ok: false; status: number; message: string };

/** One room of the coverage summary (RecoveryKeyRoomCoverage). */
export type RoomCoverage = {
  roomId: number;
  title: string;
  totalFiles: number;
  uncoveredFiles: number;
  uncheckedFiles: number;
  /** With an entry for the key replaced last and none for the current one. */
  formerKeyFiles: number;
  archived: boolean;
  ownerId: string;
  ownerRemoved: boolean;
};

/** What one room holds for the recovery of a user, as the recovery routes read it. */
export type RoomRecovery = {
  roomId: number;
  title: string;
  isPrivate: boolean;
  archived: boolean;
  /** The user may read the room. */
  readable: boolean;
  /**
   * The encrypted files the user holds no entry for under a current key,
   * ascending by id, each with the entry of the recovery key or null.
   */
  files: Array<{ fileId: number; wrap: string | null }>;
};

export type RoomFileAccess = {
  roomId: number;
  /**
   * The room as the recovery routes read it for `userId`, whose current key ids are `keyIds`; an entry one of
   * `formerSenders` issued does not count as held.
   */
  recovery: (
    userId: string,
    keyIds: string[],
    recoveryKeyId: string,
    formerSenders?: string[],
  ) => RoomRecovery;
  /** Who holds an entry of an encrypted file that one of `senders` issued, once for each such entry; nobody outside a private room. */
  issuedTo: (senders: string[]) => string[];
  /** Stores a user's entry of one file in place of theirs; "not-found" for no encrypted file of the room. */
  storeForUser: (
    fileId: number,
    key: EncryptedFileKey,
  ) => "stored" | "not-found" | "failed";
  /**
   * The encrypted files of a private room, those without an entry for `keyId` and those whose entry is not older than
   * `verifiedOn`, every one with an entry while it is null, and those with an entry for `formerKeyId` only; null for any other room.
   */
  coverage: (
    keyId: string,
    verifiedOn?: string | null,
    formerKeyId?: string,
  ) => RoomCoverage | null;
  has: (fileId: number) => boolean;
  /** The owner and the users of `roomUserKeys`, each once, with the role given at an addition (null when none was). */
  members: () => Array<{ userId: string; access: number | null }>;
  /** Adds a user with a role and the key pairs they hold, as an addition by the organization does. */
  addMember: (
    userId: string,
    access: number,
    pairs: Array<{ id: string; publicKey: string }>,
  ) => void;
  /** Makes a user the owner of the room. */
  setOwner: (userId: string) => void;
  /** The entries stored for the recovery key `keyId`, ascending by file id. */
  recoveryEntries: (keyId: string) => Array<{ fileId: number; privateKeyEnc: string }>;
  /** The first 4096 bytes of the stored content of a file of the room, or null for none. */
  headerOf: (fileId: number) => Uint8Array | null;
  /** Deletes the entry of the recovery key `keyId` of one file; false when it had none. */
  deleteRecoveryEntry: (fileId: number, keyId: string) => boolean;
  isSaas: () => boolean;
  write: (
    fileId: number,
    keys: EncryptedFileKey[],
  ) => FileAccessOutcome<{
    skippedUserIds: string[];
    alreadyWrittenUserIds: string[];
    refusedUserIds: string[];
  }>;
  readOwn: (fileId: number) => FileAccessOutcome<Record<string, unknown>[]>;
};

// The rooms served on each port, newest first: a batch route spans the files
// of several rooms, as the server's does, and never the rooms of another port.
// A newer handler set of a room replaces the older one, and the E2E fixtures
// forget the rooms of a port before each test (`forgetRoomsOfPort`), as they
// drop its handlers.
// shortcut: within one test, other rooms of earlier handler sets on the port stay listed; fine while no spec reuses a file id in another room.
const roomsByPort = new Map<string, RoomFileAccess[]>();
const roomOfFile = (port: string, fileId: number) =>
  (roomsByPort.get(port) ?? []).find((room) => room.has(fileId));
/**
 * FileDao.GetPrivateRoomsCoverageAsync over the rooms served on a port: the
 * totals of every private room and its rooms, ascending by id.
 */
export const coverageOfPort = (
  port: string,
  keyId: string,
  verifiedOn: string | null = null,
  formerKeyId?: string,
) => {
  const rooms = (roomsByPort.get(port) ?? [])
    .map((room) => room.coverage(keyId, verifiedOn, formerKeyId))
    .filter((room): room is RoomCoverage => room !== null)
    .sort((a, b) => a.roomId - b.roomId);
  const sum = (field: "totalFiles" | "uncoveredFiles" | "uncheckedFiles" | "formerKeyFiles") =>
    rooms.reduce((total, room) => total + room[field], 0);
  return {
    totalFiles: sum("totalFiles"),
    uncoveredFiles: sum("uncoveredFiles"),
    uncheckedFiles: sum("uncheckedFiles"),
    formerKeyFiles: sum("formerKeyFiles"),
    rooms,
  };
};
/** The address the information about a file gives for its stored content. */
const contentUrlOf = (fileId: number, port?: string) =>
  `${port ? `${BASE_URL}:${port}` : BASE_URL}/api/2.0/files/file/${fileId}/download`;
/** The rooms served on a port, ascending by id. */
export const roomsOfPort = (port: string) =>
  (roomsByPort.get(port) ?? []).slice().sort((a, b) => a.roomId - b.roomId);
/** Forgets the rooms served on a port; the E2E fixtures call it before each test. */
export const forgetRoomsOfPort = (port: string) => {
  roomsByPort.delete(port);
};
const isSaasPort = (port: string) =>
  (roomsByPort.get(port) ?? []).some((room) => room.isSaas());

/** FileStorageService.MaxFileKeyLength. */
const MAX_FILE_KEY_LENGTH = 4096;
/** FilesControllerCommon.BatchLimit. */
const BATCH_LIMIT = 200;
const BATCH_REFUSAL = (parameter: string) =>
  `Value does not fall within the expected range. (Parameter '${parameter}')`;
/** FilesCommonResource.ErrorMessage_SecurityException, sent as an InvalidOperationException. */
const SECURITY_MESSAGE =
  "You don't have enough permission to perform the operation";
/** CustomExceptionHandler and ApiRefusal.Of for a SecurityException. */
const ACCESS_DENIED_MESSAGE = "Access denied";
/** FilesControllerCommon.BatchItemKeysLimit: the most entries one item of a batch write takes. */
const BATCH_ITEM_KEYS_LIMIT = 500;
/** FilesControllerCommon.BatchKeysLimit: the most entries all items of a batch write have together. */
const BATCH_KEYS_LIMIT = 10_000;
/** FilesControllerCommon.ItemFailedMessage: a failure of the storage, told from a refusal. */
const ITEM_FAILED_MESSAGE = "The file keys could not be stored. Try again later.";
/**
 * A 400 of the model validation of ASP.NET: SuccessApiResponse wraps the
 * ValidationProblemDetails as `response` and joins its messages, each with
 * the parameter it is about, into `error.message`.
 */
export const validationProblem = (errors: Record<string, string[]>) =>
  new Response(
    JSON.stringify({
      response: {
        type: "https://tools.ietf.org/html/rfc9110#section-15.5.1",
        title: "One or more validation errors occurred.",
        status: 400,
        errors,
      },
      status: 1,
      statusCode: 400,
      error: {
        message: Object.keys(errors)
          .map((name) =>
            errors[name].map((text) => `${text} (Parameter '${name}')`).join(" "),
          )
          .join(" "),
      },
    }),
    { status: 400, headers: { "Content-Type": "application/json" } },
  );

/** One int query parameter of a request DTO: its value, or the message the model validation gives. */
export const rangedQuery = (
  url: URL,
  name: string,
  property: string,
  min: number,
  max: number,
  fallback: number,
): { value: number } | { error: string } => {
  const raw = url.searchParams.get(name);
  if (raw === null) return { value: fallback };
  if (!/^-?\d+$/.test(raw)) {
    return { error: `The value '${raw}' is not valid for ${property}.` };
  }
  const value = Number(raw);
  return value < min || value > max
    ? { error: `The field ${property} must be between ${min} and ${max}.` }
    : { value };
};

/** FilesCommonResource.ErrorMessage_FileNotFound, sent as an InvalidOperationException. */
const FILE_NOT_FOUND_MESSAGE = "The required file was not found";

const okResponse = <T>(response: T, statusCode = 200): Response =>
  new Response(
    JSON.stringify({ response, status: 0, statusCode }),
    { status: statusCode, headers: { "Content-Type": "application/json" } },
  );

const errorResponse = (
  status: number,
  message: string,
  type?: string,
): Response =>
  new Response(
    JSON.stringify({
      error: { message, ...(type && { type }) },
      status: 1,
      statusCode: status,
    }),
    { status, headers: { "Content-Type": "application/json" } },
  );

/** Mirrors CommonFileSizeComment.FilesSizeToString with the English postfixes. */
const filesSizeToString = (size: number) => {
  const names = ["bytes", "KB", "MB", "GB", "TB"];
  let power = 0;
  let result = size;
  if (result >= 1024) {
    power = Math.min(
      Math.floor(Math.log(result) / Math.log(1024)),
      names.length - 1,
    );
    result /= 1024 ** power;
  }
  return `${result.toLocaleString("en-US", { numberingSystem: LATIN_NUMBERING_SYSTEM, maximumFractionDigits: 2 })} ${names[power]}`;
};

const seedToRecord = (seed: EncryptedFileSeed): EncryptedFileRecord => ({
  id: seed.id,
  title: seed.title,
  serverTitle: seed.serverTitle ?? seed.title,
  size: seed.size ?? 0,
  encrypted: seed.encrypted ?? true,
  fileKeys: seed.fileKeys ?? [],
  bytes: seed.bytes,
  encryptedNameHeader: seed.encryptedNameHeader,
  folderId: seed.folderId,
  externalLinksCount: seed.externalLinksCount,
  versionGroup: seed.versionGroup,
  createdBy: seed.createdBy,
});

/** EmployeeDto of a user the mock has no directory entry for. */
const userDto = (id: string) => ({
  id,
  displayName: "Test User",
  avatar: "",
  avatarOriginal: "",
  avatarMax: "",
  avatarMedium: "",
  avatarSmall: "",
  profileUrl: "",
  hasAvatar: false,
  isAnonim: false,
});

const buildFileDto = (
  record: EncryptedFileRecord,
  roomId: number,
  ownerId: string,
  port?: string,
  archived = false,
  isPrivate = true,
) => {
  const section = sectionOf(archived);
  const dotIdx = record.serverTitle.lastIndexOf(".");
  const fileExst = dotIdx > 0 ? record.serverTitle.slice(dotIdx) : "";
  const creator = userDto(record.createdBy ?? ownerId);
  const ext = fileExst.toLowerCase();
  const isPdf = ext === ".pdf";
  return {
    id: record.id,
    title: record.serverTitle,
    fileExst,
    fileType: 0,
    fileStatus: 0,
    fileEntryType: 2,
    folderId: record.folderId ?? roomId,
    rootFolderId: section.id,
    rootFolderType: section.folderType,
    ...(!archived && { parentRoomType: 19 }),
    pureContentLength: record.size,
    contentLength: `${record.size} bytes`,
    version: record.versionGroup ?? 1,
    versionGroup: record.versionGroup ?? 1,
    access: 0,
    canShare: true,
    shared: false,
    ...(record.externalLinksCount === undefined
      ? {}
      : { externalLinksCount: record.externalLinksCount }),
    mute: false,
    ...(record.encrypted ? { encrypted: true } : {}),
    thumbnailStatus: 1,
    thumbnailUrl: "",
    viewUrl: contentUrlOf(record.id, port),
    webUrl: contentUrlOf(record.id, port),
    shortWebUrl: "",
    created: new Date().toISOString(),
    updated: new Date().toISOString(),
    createdBy: creator,
    updatedBy: creator,
    viewAccessibility: viewAccessibilityOf(fileExst),
    // The 27 actions FileSecurity.SetSecurity asks FilterEntryAsync about for
    // a file, as the room's owner gets them. In the Rooms branch the owner is
    // granted every action not refused before HasFullAccessAsync. Refused for
    // a file of a private room: Copy, Duplicate, Vectorization, StartFilling,
    // Convert, AskAi and Embed. Refused whatever the room: FillForms outside
    // a form-filling room, the filling rights outside a form-filling or
    // virtual data room, OpenForm on a file that is not a PDF, and
    // SubmitToFormGallery unless the stored category is a document, a
    // spreadsheet, a presentation or a PDF form (the form bit of the DSE3
    // header). The Archive branch admits Read, Download and ReadHistory of
    // these and, for a room that is not private, Copy. AskAi in an ordinary
    // room follows the portal's AI settings, which the mock does not model.
    // Refused for an encrypted file before all of that, the owner included
    // and whether the room is archived or not: Rename, ReadHistory,
    // EditHistory, Lock, CopyLink, CustomFilter and SubmitToFormGallery.
    security: {
      Read: true,
      Edit: true,
      Delete: true,
      Download: true,
      Copy: !isPrivate,
      Move: true,
      Rename: true,
      Comment: true,
      FillForms: false,
      Review: true,
      CustomFilter: true,
      ReadHistory: true,
      Lock: true,
      EditHistory: true,
      Duplicate: !isPrivate,
      SubmitToFormGallery:
        OFFICE_EXTENSIONS.includes(ext) ||
        (isPdf && hasFormFlag(record.bytes)),
      Convert: false,
      CreateRoomFrom: false,
      CopyLink: true,
      Embed: false,
      StartFilling: false,
      FillingStatus: false,
      ResetFilling: false,
      StopFilling: false,
      OpenForm: isPdf,
      Vectorization: false,
      AskAi: false,
      ...(archived && {
        Edit: false,
        Delete: false,
        Move: false,
        Rename: false,
        Comment: false,
        Review: false,
        CustomFilter: false,
        ReadHistory: true,
        Lock: false,
        EditHistory: false,
        Duplicate: false,
        SubmitToFormGallery: false,
        CopyLink: false,
        OpenForm: false,
      }),
      ...(record.encrypted && {
        Rename: false,
        ReadHistory: false,
        EditHistory: false,
        Lock: false,
        CopyLink: false,
        CustomFilter: false,
        SubmitToFormGallery: false,
      }),
    },
  };
};

/**
 * The room as FolderDtoHelper.GetAsync builds it. `foldersCount` is the
 * stored count of folders below it (FolderQueries.UpdateFoldersCountAsync);
 * the mock's folders all sit directly in the room.
 */
const buildFolderDto = (
  roomId: number,
  archived = false,
  isPrivate = true,
  title = "Private Room",
  foldersCount = 0,
) => {
  const section = sectionOf(archived);
  return {
    id: roomId,
    title,
    parentId: section.id,
    filesCount: 0,
    foldersCount,
    rootFolderId: section.id,
    rootFolderType: section.folderType,
    roomType: 5,
    shared: false,
    private: isPrivate,
    // FolderDtoHelper sets InRoom for the room's creator and for a user with
    // a direct share record; the mock's current user is always one of them.
    inRoom: true,
    // FileSecurity.FilterEntryAsync denies Copy, Duplicate and IndexExport
    // on a private room before the section rules, archived or not.
    ...(archived && {
      security: {
        Read: true,
        Download: true,
        Copy: false,
        Duplicate: false,
        IndexExport: false,
        Create: false,
        CopyTo: false,
        MoveTo: false,
        EditRoom: false,
        Rename: false,
      },
    }),
  };
};

/**
 * A folder inside the room, as FolderDtoHelper.GetAsync builds it: `private`
 * is the folder's own setting, which only a room carries, and the rights
 * follow FileSecurity.FilterEntryAsync for the room owner. A subfolder of a
 * private room loses Copy and CopyTo, archived or not; in Archive only Read,
 * ReadHistory and Download pass otherwise for a folder that is not the room.
 */
const buildSubfolderDto = (
  folder: EncryptedFolderSeed,
  roomId: number,
  archived: boolean,
  isPrivate: boolean,
) => {
  const section = sectionOf(archived);
  const activeSecurity = {
    Read: true,
    Create: true,
    Delete: true,
    Download: true,
    Rename: true,
    Move: true,
    MoveTo: true,
    Copy: !isPrivate,
    CopyTo: !isPrivate,
    Duplicate: !isPrivate,
    EditAccess: !isPrivate,
    ...(isPrivate && { IndexExport: false, UseChat: false }),
  };
  return {
    id: folder.id,
    title: folder.title,
    parentId: roomId,
    filesCount: 0,
    foldersCount: 0,
    fileEntryType: 1,
    rootFolderId: section.id,
    rootFolderType: section.folderType,
    shared: false,
    private: false,
    ...(!archived && { parentRoomType: 19 }),
    security: archived
      ? {
          Read: true,
          ReadHistory: true,
          Copy: false,
          Download: true,
          Create: false,
          Delete: false,
          Rename: false,
          Move: false,
          MoveTo: false,
          CopyTo: false,
          Duplicate: false,
          EditAccess: false,
        }
      : activeSecurity,
  };
};

export const encryptedFilesHandlers = (
  port: string,
  opts: EncryptedFilesHandlerOptions,
) => {
  const roomId = opts.roomId;
  // Restoring the room from Archive (PUT fileops/move) moves it to Rooms.
  let archived = !!opts.archived;
  const isPrivate = opts.isPrivate ?? true;
  const roomTitle = opts.title ?? "Private Room";
  const folders = opts.folders ?? [];
  const withOtherRooms = !!opts.withOtherRooms;
  const holdsFolder = (folderId: number) =>
    folderId === roomId || folders.some((f) => f.id === folderId);
  const roomDto = () => ({
    ...buildFolderDto(roomId, archived, isPrivate, roomTitle, folders.length),
    ...(!archived && opts.roomSecurity && { security: opts.roomSecurity }),
    ...(archived &&
      opts.archivedRoomSecurity && { security: opts.archivedRoomSecurity }),
  });
  const initialOwnerId =
    opts.ownerId ?? "66faa6e4-f133-11ea-b126-00ffeec8b4ef";
  /** The room's creator; POST files/owner hands the room over. */
  let ownerId = initialOwnerId;
  const files = new Map<number, EncryptedFileRecord>();
  for (const seed of opts.initialFiles ?? []) {
    files.set(seed.id, seedToRecord(seed));
  }
  const sessions = new Map<string, UploadSessionRecord>();
  const requests: RequestLog[] = [];
  let roomUserKeys: RoomMemberKeyEntry[] = [...(opts.roomUserKeys ?? [])];
  let currentUserId = opts.currentUserId ?? DEFAULT_CURRENT_USER_ID;
  let freeSpace: number | null = null;
  const createdOn = new Map<string, string>();
  // Entries a test seeded count as written when the handlers were made.
  const seededOn = new Date().toISOString();
  const outsidePrivateRoom = new Set<number>();
  const unreadableUsers = new Set<string>();
  // The roles given by an addition through the recovery routes.
  const roles = new Map<string, number>();
  const storeFails = new Set<number>();
  const links = new Map<string, number[]>();
  let accessManagers: Set<string> | null = null;
  let ownerChangers: Set<string> | null = null;
  let recoveryKey: { id: string; state: string } | null = null;
  // The ids a replacement left behind: a write under one of them stores
  // nothing for it and names it among the skipped (the wrap is stored under
  // the lock of the replacement, RecoveryKeyManager.StoreWrapIfCurrentAsync).
  const formerRecoveryKeyIds = new Set<string>();
  let callerMayCreate = true;
  let isSaas = false;
  /** files_file_keys.create_on: set when the row is written. */
  const keyCreatedOn = (fileId: number, userId: string) => {
    const key = `${fileId}:${userId}`;
    if (!createdOn.has(key)) createdOn.set(key, new Date().toISOString());
    return createdOn.get(key) as string;
  };
  let nextFileId = 1000;
  let nextSessionId = 1;
  /** FileOperationDto entries of the moves this room ran, for fileops. */
  const operations: Record<string, unknown>[] = [];

  const sessionBytes = (session: UploadSessionRecord) =>
    session.chunks.reduce((acc, c) => acc + c.byteLength, 0);

  const readChunk = async (request: Request) => {
    const filePart = (await request.formData()).get("file");
    return typeof filePart === "object" && filePart
      ? new Uint8Array(await filePart.arrayBuffer())
      : new Uint8Array();
  };

  /** ChunkedUploadSessionDto; `location` is FilesLinkUtility.GetUploadChunkLocationUrl. */
  const sessionDto = (session: UploadSessionRecord, path: number[]) => ({
    id: session.id,
    path,
    created: session.created,
    expired: session.expired,
    location: `${BASE_URL}:${port}/ChunkedUploader.ashx?uid=${session.id}`,
    bytes_total: session.fileSize,
  });

  /** Stores the session's parts as one file; returns the UploadSessionResponseDto. */
  const completeSession = (session: UploadSessionRecord) => {
    session.completed = true;
    const id = nextFileId++;
    session.resultFileId = id;
    const merged = new Uint8Array(sessionBytes(session));
    let offset = 0;
    for (const c of session.chunks) {
      merged.set(c, offset);
      offset += c.byteLength;
    }
    const record: EncryptedFileRecord = {
      id,
      title: session.fileName,
      serverTitle: session.fileName,
      size: session.fileSize,
      encrypted: session.encrypted,
      fileKeys: [],
      bytes: merged,
      folderId: session.folderId,
    };
    files.set(id, record);
    return {
      id,
      folderId: session.folderId,
      version: 1,
      title: session.fileName,
      uploaded: true,
      file: buildFileDto(
        record,
        session.folderId,
        ownerId,
        port,
        archived,
        isPrivate,
      ),
    };
  };

  const handle: EncryptedFilesHandlerHandle = {
    getFiles: () => Array.from(files.values()),
    getFile: (id) => {
      const f = files.get(id);
      if (!f) throw new Error(`Mock encrypted file ${id} not found`);
      return f;
    },
    setFiles: (seeds) => {
      files.clear();
      for (const seed of seeds) files.set(seed.id, seedToRecord(seed));
    },
    setFileKeys: (id, keys) => {
      const f = files.get(id);
      if (!f) throw new Error(`Mock encrypted file ${id} not found`);
      f.fileKeys = keys;
    },
    setRoomUserKeys: (keys) => {
      roomUserKeys = [...keys];
    },
    setFileOutsidePrivateRoom: (fileId) => {
      outsidePrivateRoom.add(fileId);
    },
    setUnreadableUsers: (userIds) => {
      unreadableUsers.clear();
      for (const id of userIds) unreadableUsers.add(String(id));
    },
    setStoreFailure: (fileIds) => {
      storeFails.clear();
      for (const id of fileIds) storeFails.add(id);
    },
    setLinks: (list) => {
      links.clear();
      for (const link of list) links.set(link.id, link.fileIds.slice());
    },
    setRoomAccessManagers: (userIds) => {
      accessManagers = new Set(userIds.map(String));
    },
    setOwnerChangers: (userIds) => {
      ownerChangers = new Set(userIds.map(String));
    },
    revokeFileKeys: (userIds) => {
      if (!isPrivate) return;
      const revoked = userIds.map(String).filter((id) => id !== ownerId);
      for (const f of Array.from(files.values())) {
        f.fileKeys = f.fileKeys.filter(
          (k) => !revoked.includes(String(k.userId)),
        );
      }
    },
    setCurrentUserId: (userId) => {
      currentUserId = userId;
    },
    setRecoveryKey: (key) => {
      if (recoveryKey && recoveryKey.id.toLowerCase() !== key?.id.toLowerCase()) {
        formerRecoveryKeyIds.add(recoveryKey.id.toLowerCase());
      }
      recoveryKey = key;
    },
    setCallerMayCreate: (mayCreate) => {
      callerMayCreate = mayCreate;
    },
    setSaas: (saas) => {
      isSaas = saas;
    },
    setFreeSpace: (bytes) => {
      freeSpace = bytes;
    },
    getSessions: () => Array.from(sessions.values()),
    getRequests: () => [...requests],
    reset: () => {
      files.clear();
      sessions.clear();
      createdOn.clear();
      outsidePrivateRoom.clear();
      unreadableUsers.clear();
      roles.clear();
      storeFails.clear();
      links.clear();
      accessManagers = null;
      ownerChangers = null;
      recoveryKey = null;
      formerRecoveryKeyIds.clear();
      callerMayCreate = true;
      isSaas = false;
      requests.length = 0;
      roomUserKeys = [];
      nextFileId = 1000;
      nextSessionId = 1;
      operations.length = 0;
      currentUserId = opts.currentUserId ?? DEFAULT_CURRENT_USER_ID;
      freeSpace = null;
      archived = !!opts.archived;
      ownerId = initialOwnerId;
    },
  };
  if (opts.handle) opts.handle.current = handle;

  const apiBase = `${BASE_URL}:${port}/${API_PREFIX}`;

  const refusal = (status: number, message: string) =>
    ({ ok: false, status, message }) as const;

  /** FileStorageService.SetEncryptionInfoAsync and GetOwnFileKeysAsync for one file of this room. */
  /** Whether one of the senders issued the entry: RecoveryKeyManager.SenderTextStart and SenderTextLength (../server at ed58f1667d). */
  const isIssuedBy = (key: EncryptedFileKey, senders: string[]) =>
    senders.indexOf(String(key.privateKeyEnc).slice(52, 72)) !== -1;

  const access: RoomFileAccess = {
    roomId,
    recovery: (userId, keyIds, recoveryKeyId, formerSenders = []) => {
      const user = userId.toLowerCase();
      const current = keyIds.map((id) => id.toLowerCase());
      const keyOf = recoveryKeyId.toLowerCase();
      const ownsCurrent = (k: EncryptedFileKey) =>
        String(k.userId).toLowerCase() === user &&
        current.indexOf(String(k.publicKeyId).toLowerCase()) !== -1 &&
        !isIssuedBy(k, formerSenders);
      return {
        roomId,
        title: roomTitle,
        isPrivate,
        archived,
        readable: !unreadableUsers.has(userId),
        files: Array.from(files.values())
          .filter((f) => f.encrypted && !f.fileKeys.some(ownsCurrent))
          .sort((a, b) => a.id - b.id)
          .map((f) => ({
            fileId: f.id,
            wrap:
              f.fileKeys.find((k) => String(k.userId).toLowerCase() === keyOf)
                ?.privateKeyEnc ?? null,
          })),
      };
    },
    issuedTo: (senders) =>
      isPrivate
        ? Array.from(files.values())
            .filter((f) => f.encrypted)
            .flatMap((f) => f.fileKeys.filter((k) => isIssuedBy(k, senders)).map((k) => String(k.userId)))
        : [],
    storeForUser: (fileId, key) => {
      const f = files.get(fileId);
      if (!f || !f.encrypted) return "not-found";
      if (storeFails.has(fileId)) return "failed";
      const user = String(key.userId).toLowerCase();
      f.fileKeys = [
        ...f.fileKeys.filter((k) => String(k.userId).toLowerCase() !== user),
        key,
      ];
      createdOn.set(`${fileId}:${key.userId}`, new Date().toISOString());
      return "stored";
    },
    coverage: (keyId, verifiedOn = null, formerKeyId) => {
      if (!isPrivate) return null;
      const encrypted = Array.from(files.values()).filter((f) => f.encrypted);
      const id = keyId.toLowerCase();
      const holds = (f: (typeof encrypted)[number], recipient?: string) =>
        f.fileKeys.some((k) => String(k.userId).toLowerCase() === recipient);
      return {
        roomId,
        title: roomTitle,
        totalFiles: encrypted.length,
        uncoveredFiles: encrypted.filter((f) => !holds(f, id)).length,
        // AbstractQueries.PrivateRoomsCoverageAsync (../server at 45b6664005).
        formerKeyFiles: encrypted.filter((f) => holds(f, formerKeyId?.toLowerCase()) && !holds(f, id))
          .length,
        // FileDao.UncheckedFrom (../server at 248ae7edea) compares from the second of the check on.
        // shortcut: the mock compares to the millisecond, so a test need not wait a second; round down when one covers that second.
        uncheckedFiles: encrypted.filter((f) => {
          const entry = f.fileKeys.find((k) => String(k.userId).toLowerCase() === id);
          if (!entry) return false;
          const writtenOn = createdOn.get(`${f.id}:${entry.userId}`) ?? seededOn;
          return !verifiedOn || Date.parse(writtenOn) >= Date.parse(verifiedOn);
        }).length,
        archived,
        ownerId,
        // shortcut: the mock keeps no directory of users, so an owner is never removed; add one when a spec needs it.
        ownerRemoved: false,
      };
    },
    has: (fileId) => files.has(fileId),
    members: () => {
      const ids = [ownerId, ...roomUserKeys.map((k) => String(k.userId))];
      return ids
        .filter((id, i) => ids.findIndex((other) => other.toLowerCase() === id.toLowerCase()) === i)
        .map((userId) => ({ userId, access: roles.get(userId.toLowerCase()) ?? null }));
    },
    addMember: (userId, role, pairs) => {
      roles.set(userId.toLowerCase(), role);
      roomUserKeys = [
        ...roomUserKeys,
        ...pairs.map((pair) => ({
          id: pair.id,
          userId,
          publicKey: pair.publicKey,
          privateKeyEnc: "",
          date: new Date(0).toISOString(),
          cryptoEngineId: "",
        })),
      ];
    },
    setOwner: (userId) => {
      ownerId = userId;
    },
    recoveryEntries: (keyId) => {
      const id = keyId.toLowerCase();
      return Array.from(files.values())
        .filter((f) => f.encrypted)
        .sort((a, b) => a.id - b.id)
        .flatMap((f) =>
          f.fileKeys
            .filter((k) => String(k.userId).toLowerCase() === id)
            .map((k) => ({ fileId: f.id, privateKeyEnc: k.privateKeyEnc })),
        );
    },
    headerOf: (fileId) => {
      const f = files.get(fileId);
      return f ? (f.bytes ?? new Uint8Array(0)).slice(0, 4096) : null;
    },
    deleteRecoveryEntry: (fileId, keyId) => {
      const f = files.get(fileId);
      const id = keyId.toLowerCase();
      if (!f || !f.fileKeys.some((k) => String(k.userId).toLowerCase() === id)) return false;
      f.fileKeys = f.fileKeys.filter((k) => String(k.userId).toLowerCase() !== id);
      return true;
    },
    isSaas: () => isSaas,
    write: (fileId, body) => {
      const f = files.get(fileId);
      if (!f) return refusal(403, FILE_NOT_FOUND_MESSAGE);
      if (!isPrivate) return refusal(403, SECURITY_MESSAGE);
      if (!callerMayCreate) return refusal(403, ACCESS_DENIED_MESSAGE);
      const named = body.map((k) => String(k.userId));
      if (new Set(named).size !== named.length) {
        return refusal(
          400,
          "Value does not fall within the expected range. (Parameter 'keys')",
        );
      }
      // FileStorageService.MaxFileKeyLength (../server at 069c29735e).
      if (
        body.some(
          (k) =>
            typeof k.privateKeyEnc !== "string" ||
            k.privateKeyEnc.length === 0 ||
            k.privateKeyEnc.length > MAX_FILE_KEY_LENGTH,
        )
      ) {
        return refusal(400, BATCH_REFUSAL("privateKeyEnc"));
      }
      const activeKeyId =
        recoveryKey?.state === "active" ? recoveryKey.id.toLowerCase() : null;
      const forRecoveryKey = (k: EncryptedFileKey) =>
        String(k.userId).toLowerCase() === activeKeyId;
      const recoveryEntries = body.filter(forRecoveryKey);
      if (
        recoveryEntries.some(
          (k) => !isRecoveryKeyWrapOf(k.privateKeyEnc, currentUserId),
        )
      ) {
        return refusal(
          400,
          "Value does not fall within the expected range. (Parameter 'privateKeyEnc')",
        );
      }
      // The key has no key pair of its own: its entry names the key itself.
      if (
        recoveryEntries.some(
          (k) => String(k.publicKeyId).toLowerCase() !== activeKeyId,
        )
      ) {
        return refusal(
          400,
          "Value does not fall within the expected range. (Parameter 'publicKeyId')",
        );
      }
      const keys = body.filter((k) => !forRecoveryKey(k));
      const refused = (k: EncryptedFileKey) => {
        const id = String(k.userId);
        const covered = links.get(id);
        return covered
          ? covered.indexOf(fileId) === -1
          : unreadableUsers.has(id) ||
              id.toLowerCase() === recoveryKey?.id.toLowerCase() ||
              formerRecoveryKeyIds.has(id.toLowerCase());
      };
      const skippedUserIds = keys.filter(refused).map((k) => String(k.userId));
      const managesRoom = accessManagers
        ? accessManagers.has(currentUserId)
        : currentUserId === ownerId ||
          roomUserKeys.some((k) => String(k.userId) === currentUserId);
      const refusedUserIds: string[] = [];
      const accepted = keys.filter((k) => {
        if (refused(k)) return false;
        const uid = String(k.userId);
        const stored = f.fileKeys.find((s) => String(s.userId) === uid);
        if (!stored || uid === currentUserId || managesRoom) return true;
        const currentKeyIds = links.has(uid)
          ? [uid]
          : roomUserKeys.filter((r) => String(r.userId) === uid).map((r) => r.id);
        const mayReplace = !currentKeyIds.some(
          (id) => id.toLowerCase() === String(stored.publicKeyId).toLowerCase(),
        );
        if (!mayReplace) refusedUserIds.push(uid);
        return mayReplace;
      });
      const listed = new Set(accepted.map((k) => String(k.userId)));
      if (storeFails.has(fileId)) return refusal(500, ITEM_FAILED_MESSAGE);
      if (accepted.length > 0) {
        f.fileKeys = [
          ...f.fileKeys.filter((k) => !listed.has(String(k.userId))),
          ...accepted,
        ];
        listed.forEach((uid) => createdOn.delete(`${fileId}:${uid}`));
      }
      const alreadyWrittenUserIds: string[] = [];
      const recoveryEntry = recoveryEntries[recoveryEntries.length - 1];
      if (recoveryEntry) {
        if (f.fileKeys.some(forRecoveryKey)) {
          alreadyWrittenUserIds.push(String(recoveryEntry.userId));
        } else {
          f.fileKeys = [...f.fileKeys, recoveryEntry];
          createdOn.set(`${fileId}:${recoveryEntry.userId}`, new Date().toISOString());
        }
      }
      return {
        ok: true,
        value: { skippedUserIds, alreadyWrittenUserIds, refusedUserIds },
      };
    },
    readOwn: (fileId) => {
      const f = files.get(fileId);
      if (!f) return refusal(403, FILE_NOT_FOUND_MESSAGE);
      return {
        ok: true,
        value: f.fileKeys
          .filter((k) => String(k.userId) === currentUserId)
          .map((k) => ({
            userId: k.userId,
            publicKeyId: k.publicKeyId,
            privateKeyEnc: k.privateKeyEnc,
            tenantId: MOCK_TENANT_ID,
            fileId,
            createOn: keyCreatedOn(fileId, k.userId),
          })),
      };
    },
  };
  roomsByPort.set(port, [
    access,
    ...(roomsByPort.get(port) ?? []).filter((room) => room.roomId !== roomId),
  ]);

  return [
    /**
     * Mirrors FoldersController.GetFolderByFolderId (HttpGet "{folderId}"): a
     * FolderContentDto of the room or of a folder in it.
     * FileStorageService.GetFolderItemsAsync stamps the room's type
     * (CustomRoom, 19) as `parentRoomType` on the folder and on every entry
     * in it only under the Rooms section (RootFolderType VirtualRooms), so an
     * archived room's answer carries none. `pathParts` are its breadcrumbs,
     * each `{ id, title, roomType, folderType }`; MapToRoomType gives the
     * section (Rooms or Archive) no room type, so that part has none.
     */
    http.get(`${apiBase}/files/:folderId(\\d+)`, ({ params, request }) => {
      const folderId = Number(params.folderId);
      const subfolder = folders.find((f) => f.id === folderId);
      if (folderId !== roomId && !subfolder) {
        return undefined;
      }
      requests.push({ method: "GET", url: new URL(request.url).pathname });

      const listed = Array.from(files.values()).filter(
        (f) => (f.folderId ?? roomId) === folderId,
      );
      const listedFolders = subfolder
        ? []
        : folders.map((f) =>
            buildSubfolderDto(f, roomId, archived, isPrivate),
          );
      const section = sectionOf(archived);
      const current = subfolder
        ? buildSubfolderDto(subfolder, roomId, archived, isPrivate)
        : { ...roomDto(), ...(!archived && { parentRoomType: 19 }) };
      return okResponse({
        files: listed.map((f) =>
          buildFileDto(f, roomId, ownerId, port, archived, isPrivate),
        ),
        folders: listedFolders,
        current,
        pathParts: [
          { id: section.id, title: section.title, folderType: section.folderType },
          { id: roomId, title: roomTitle, roomType: 5, folderType: 19 },
          ...(subfolder
            ? [{ id: subfolder.id, title: subfolder.title, folderType: 1 }]
            : []),
        ],
        startIndex: 0,
        count: listed.length + listedFolders.length,
        total: listed.length + listedFolders.length,
        new: 0,
      });
    }),

    /**
     * Mirrors FoldersController.GetFolderInfo (HttpGet "folder/{folderId}"):
     * the FolderDto of the room or of a folder in it. DetermineParentRoomType
     * finds no room above a room, so the room carries no `parentRoomType`.
     */
    http.get(
      `${apiBase}/files/folder/:folderId(\\d+)`,
      ({ params, request }) => {
        const folderId = Number(params.folderId);
        const subfolder = folders.find((f) => f.id === folderId);
        if (folderId !== roomId && !subfolder) return undefined;
        requests.push({ method: "GET", url: new URL(request.url).pathname });
        return okResponse(
          subfolder
            ? buildSubfolderDto(subfolder, roomId, archived, isPrivate)
            : roomDto(),
        );
      },
    ),

    /**
     * Mirrors FoldersController.GetFolderPath (HttpGet "folder/{folderId}/path"):
     * the breadcrumbs of the folder as FileEntryBaseDto entries, from the
     * section root down to the folder itself, each built by FolderDtoHelper.
     */
    http.get(
      `${apiBase}/files/folder/:folderId(\\d+)/path`,
      ({ params, request }) => {
        const folderId = Number(params.folderId);
        const subfolder = folders.find((f) => f.id === folderId);
        if (folderId !== roomId && !subfolder) return undefined;
        requests.push({ method: "GET", url: new URL(request.url).pathname });
        const section = sectionOf(archived);
        return okResponse([
          {
            id: section.id,
            title: section.title,
            parentId: 0,
            rootFolderId: section.id,
            rootFolderType: section.folderType,
            fileEntryType: 1,
          },
          roomDto(),
          ...(subfolder
            ? [buildSubfolderDto(subfolder, roomId, archived, isPrivate)]
            : []),
        ]);
      },
    ),

    /**
     * Mirrors UploadController.CheckUploadAsync
     * (HttpPost "{folderId}/upload/check"): the submitted titles that already
     * belong to a file in the folder, without repetitions, matched by title
     * ignoring case. An encrypted file is left out, since an upload cannot
     * take it over; a body without `filesTitle` is a 400.
     */
    http.post(
      `${apiBase}/files/:folderId(\\d+)/upload/check`,
      async ({ params, request }) => {
        const folderId = Number(params.folderId);
        if (!holdsFolder(folderId)) return undefined;
        const body = (await request.json()) as { filesTitle?: string[] };
        requests.push({
          method: "POST",
          url: new URL(request.url).pathname,
          body,
        });
        if (!body.filesTitle) {
          return errorResponse(400, "filesTitle is required");
        }
        const taken = new Set(
          Array.from(files.values())
            .filter((f) => !f.encrypted && (f.folderId ?? roomId) === folderId)
            .map((f) => f.serverTitle.toLowerCase()),
        );
        return okResponse(
          Array.from(
            new Set(
              body.filesTitle.filter((title) =>
                taken.has(title.toLowerCase()),
              ),
            ),
          ),
        );
      },
    ),

    /**
     * Mirrors FilesController.CreateFile (HttpPost "{folderId}/file") ->
     * FileStorageService.CreateNewFileAsync, for the room and its `folders`.
     * The file it builds is never marked encrypted, so in a private room
     * FileDao.SaveFileAsync refuses it in DemandEncryptedInPrivateRoomAsync
     * with a SecurityException (403, "Access denied"), as CanCreateAsync
     * refuses the folder of an archived room, and no file is stored. An
     * ordinary room stores a plain file and answers its FileDto; the title is
     * kept as sent (the extension rules and the template content are not
     * modelled).
     */
    http.post(
      `${apiBase}/files/:folderId(\\d+)/file`,
      async ({ params, request }) => {
        const folderId = Number(params.folderId);
        if (!holdsFolder(folderId)) return undefined;
        const body = (await request.json()) as { title: string };
        requests.push({
          method: "POST",
          url: new URL(request.url).pathname,
          body,
        });
        if (isPrivate || archived) {
          return errorResponse(403, "Access denied");
        }
        const record: EncryptedFileRecord = {
          id: nextFileId++,
          title: body.title,
          serverTitle: body.title,
          size: 0,
          encrypted: false,
          fileKeys: [],
          folderId,
        };
        files.set(record.id, record);
        return okResponse(
          buildFileDto(record, folderId, ownerId, port, archived, isPrivate),
        );
      },
    ),

    /**
     * Mirrors FilesController.GetEncryptionInfoAsync
     * (HttpGet "{fileId}/access"): `userKeys` are the caller's own key pairs
     * (left out when the caller has none) and `fileKeys` only the caller's
     * entries (FileDao.GetFileKeys(fileId, CurrentAccount.ID)), as
     * FileKeysDto. A missing file is an InvalidOperationException, so 403.
     */
    http.get(
      `${apiBase}/files/:fileId(\\d+)/access`,
      ({ params, request }) => {
        const fileId = Number(params.fileId);
        if (!files.has(fileId) && withOtherRooms) return undefined;
        requests.push({
          method: "GET",
          url: new URL(request.url).pathname,
        });
        const own = access.readOwn(fileId);
        if (!own.ok) return errorResponse(own.status, own.message);
        return okResponse({
          ...(opts.callerKeys ? { userKeys: opts.callerKeys } : {}),
          fileKeys: own.value,
        });
      },
    ),

    /**
     * Mirrors FilesController.DeleteOwnEncryptionInfo (HttpDelete
     * "{fileId:int}/access/own" -> FileStorageService.DeleteOwnFileKeyAsync,
     * ../server at 3406977ff9), in the server's order: 403 on SaaS, 404 for a
     * missing file, 403 for a caller who cannot read the file
     * (`setUnreadableUsers`), 400 for a file stored in the clear or outside a
     * private room, 403 for an archived room. Then, as
     * RecoveryKeyManager.DeleteOwnFileKeyAsync: 204 when the caller has no
     * entry; 409 without an error type, and the entry stays, when nobody else
     * could issue it again: no entry of the active recovery key, and none of
     * another user for a key pair they have now (`roomUserKeys`), a former
     * recovery key and a link counting for nobody; otherwise every entry of
     * the caller is removed, nobody else's, and 204 is answered.
     */
    http.delete(
      `${apiBase}/files/:fileId(\\d+)/access/own`,
      ({ params, request }) => {
        const fileId = Number(params.fileId);
        if (!files.has(fileId) && withOtherRooms) return undefined;
        requests.push({ method: "DELETE", url: new URL(request.url).pathname });
        if (isSaas) return errorResponse(403, ACCESS_DENIED_MESSAGE);
        const f = files.get(fileId);
        if (!f) return errorResponse(404, FILE_NOT_FOUND_MESSAGE);
        if (unreadableUsers.has(currentUserId)) return errorResponse(403, ACCESS_DENIED_MESSAGE);
        if (!isPrivate || !f.encrypted || outsidePrivateRoom.has(fileId)) {
          return errorResponse(400, "This action is only available in a private room");
        }
        if (archived) return errorResponse(403, ACCESS_DENIED_MESSAGE);
        const others = f.fileKeys.filter((k) => String(k.userId) !== currentUserId);
        if (others.length === f.fileKeys.length) return new Response(null, { status: 204 });
        const activeId = recoveryKey?.state === "active" ? recoveryKey.id.toLowerCase() : null;
        const canBeIssuedAgain = others.some(
          (k) =>
            String(k.userId).toLowerCase() === activeId ||
            roomUserKeys.some((r) => String(r.userId) === String(k.userId) && r.id === k.publicKeyId),
        );
        if (!canBeIssuedAgain) {
          return errorResponse(409, "Nobody else could issue this file key again");
        }
        f.fileKeys = others;
        return new Response(null, { status: 204 });
      },
    ),

    /**
     * Mirrors FilesController.SetEncryptionInfoAsync ->
     * FileStorageService.SetEncryptionInfoAsync -> FileDao.SetFileKey
     * (HttpPut "{fileId}/access"). The body binds to
     * `[FromBody] IEnumerable<AccessRequestKeyDto>`, so it is a bare array;
     * the mock answers anything else with 400. The service checks each listed
     * user's read access on a fresh read of the file, stores the entries of
     * those who can read in one SetFileKey, which deletes their rows and
     * inserts the new ones so every other user's row stays, and answers the
     * others as `FileKeysWrittenDto.skippedUserIds`; the mock takes the users
     * who cannot read from `setUnreadableUsers`. A working link that covers
     * the file is a recipient too, under its id
     * (FileStorageService.GetCoveringLinksAsync); a link that does not cover
     * it is skipped as a user who cannot read is. A missing file is an
     * InvalidOperationException, so 403, and so is a room that is not private,
     * with the text of ErrorMessage_SecurityException. The caller's own read
     * check is not modelled here; the create right is (`setCallerMayCreate`,
     * a SecurityException, 403 "Access denied"). A recipient named twice,
     * the recovery key included, answers 400 for the whole call before
     * anything is checked further (../server at 6874dfdb7f). An entry over
     * another recipient's stored entry is stored only as FileKeyReplaceRule
     * allows (../server at 4c4aff677c): for the caller's own entry, for a
     * caller who manages the room (`setRoomAccessManagers`; until set, the
     * owner and every user in `roomUserKeys`), or when the stored entry names
     * a key id the recipient no longer holds (the ids of `roomUserKeys`, a
     * link's own id); otherwise the recipient is answered in
     * `refusedUserIds` and the other entries are stored. An entry of another
     * recipient stored meanwhile by another write, a first one or one for a
     * new pair, stays on the server too, also for a caller who manages the
     * room, and its recipient is refused (../server at cf4a1735f7); the mock
     * does not model it.
     *
     * An entry for the active recovery key (`setRecoveryKey`) is decided
     * apart (../server at 40671cb406): every such entry must be canonical
     * base64 of 102 bytes with version byte 3 and the caller's id at bytes 38
     * to 53 (RecoveryKeyManager.IsWrapOf), or the whole request answers 400
     * before anything is stored, and so does one whose `publicKeyId` is not
     * the id of the key (../server at 91b6a28590); the last one is then
     * inserted only when the file has none (FileDao.AddFileKeyIfAbsentAsync),
     * and otherwise its id is answered in `alreadyWrittenUserIds`. The id of
     * a key that is not active is a recipient who cannot read the file, so
     * skipped, and so is the id of a key replaced since (`setRecoveryKey` to
     * another): the wrap is stored under the lock of the replacement only
     * while its key is the active one (RecoveryKeyManager
     * .StoreWrapIfCurrentAsync, ../server at 095a38daae). A failure of the
     * storage, in the checks or the write (`setStoreFailure`), answers 500;
     * the server sends the text of its exception there, the mock the text of
     * the batch item. A lock of the key that cannot be taken answers 503 with
     * Retry-After on the server; the mock does not model it.
     */
    http.put(
      `${apiBase}/files/:fileId(\\d+)/access`,
      async ({ params, request }) => {
        const fileId = Number(params.fileId);
        if (!files.has(fileId) && withOtherRooms) return undefined;
        const body = (await request.json()) as unknown;
        requests.push({
          method: "PUT",
          url: new URL(request.url).pathname,
          body,
        });
        if (!Array.isArray(body)) {
          return errorResponse(400, "The keys must be sent as an array");
        }
        // An empty entry (../server at 686d23adbd).
        if (body.some((k) => k == null)) return errorResponse(400, BATCH_REFUSAL("Keys"));
        const written = access.write(fileId, body as EncryptedFileKey[]);
        return written.ok
          ? okResponse(written.value)
          : errorResponse(written.status, written.message);
      },
    ),

    /**
     * Mirrors FilesControllerCommon.SetEncryptionInfoBatch (HttpPut
     * "access", ../server at fd6d3371a8): 403 "Access denied" on SaaS
     * (DemandStandalone, a SecurityException); 400 for the whole call when the
     * body is no list, has more than 200 items or more than 10,000 entries of
     * `keys` in all of them (../server at 18af3ba734), an empty item, an item
     * with an empty entry in `keys` (../server at 686d23adbd), a file named
     * twice or a file id that is no integer; an item without `fileId` names
     * file 0 and is refused as a missing file; an item with more than 500
     * entries (BatchItemKeysLimit) is refused with 400 in its `error`; then
     * each file goes through the write for one file, in the room that holds
     * it, and a refused file answers in `error` of its item, with both lists
     * empty, the status code and text the write for one file answers
     * (ApiRefusal.Of: "Access denied" for a missing right), and a failure of
     * the storage with 500 and ItemFailedMessage, without failing the
     * others.
     */
    http.put(`${apiBase}/files/access`, async ({ request }) => {
      const body = (await request.json().catch(() => undefined)) as unknown;
      requests.push({ method: "PUT", url: new URL(request.url).pathname, body });
      if (isSaasPort(port)) return errorResponse(403, ACCESS_DENIED_MESSAGE);
      const items = Array.isArray(body)
        ? (body as Array<{ fileId?: unknown; keys?: unknown } | null>)
        : null;
      // An item without `fileId` binds to file 0, which no portal holds.
      const fileIdOf = (item: { fileId?: unknown }) =>
        item.fileId === undefined ? 0 : item.fileId;
      const fileIds = items?.map((item) => item && fileIdOf(item));
      if (
        !items ||
        items.length > BATCH_LIMIT ||
        items.some(
          (item) =>
            !item ||
            !Number.isInteger(fileIdOf(item)) ||
            !(item.keys == null || Array.isArray(item.keys)) ||
            item.keys?.some((k) => k == null),
        ) ||
        new Set(fileIds).size !== items.length ||
        items.reduce((sum, item) => sum + ((item?.keys as unknown[] | null)?.length ?? 0), 0) >
          BATCH_KEYS_LIMIT
      ) {
        return errorResponse(400, BATCH_REFUSAL("inDto"));
      }
      return okResponse(
        items.map((item) => {
          const fileId = fileIdOf(item!) as number;
          const keys = (item!.keys ?? []) as EncryptedFileKey[];
          const written =
            keys.length > BATCH_ITEM_KEYS_LIMIT
              ? refusal(400, BATCH_REFUSAL("keys"))
              : (roomOfFile(port, fileId) ?? access).write(fileId, keys);
          return written.ok
            ? { fileId, ...written.value }
            : {
                fileId,
                skippedUserIds: [],
                alreadyWrittenUserIds: [],
                refusedUserIds: [],
                error: { statusCode: written.status, message: written.message },
              };
        }),
      );
    }),

    /**
     * Mirrors FilesControllerCommon.GetOwnEncryptionInfoBatch (HttpPost
     * "access/own", ../server at fd6d3371a8 and 248ae7edea): 403 "Access denied" on SaaS; 400 when
     * `fileIds` is missing, holds an id that is no integer or more than 200
     * ids once repeats are counted once; then one item per id, first
     * occurrence first, with the caller's own entries in `fileKeys` and the
     * address of the content the information about the file gives in
     * `viewUrl`, or the refusal of that file in `error` and neither of them.
     */
    http.post(`${apiBase}/files/access/own`, async ({ request }) => {
      const body = (await request.json().catch(() => undefined)) as
        | { fileIds?: unknown }
        | undefined;
      requests.push({ method: "POST", url: new URL(request.url).pathname, body });
      if (isSaasPort(port)) return errorResponse(403, ACCESS_DENIED_MESSAGE);
      const requested = body?.fileIds;
      if (
        !Array.isArray(requested) ||
        requested.some((id) => !Number.isInteger(id))
      ) {
        return errorResponse(400, BATCH_REFUSAL("FileIds"));
      }
      const fileIds = Array.from(new Set(requested as number[]));
      if (fileIds.length > BATCH_LIMIT) {
        return errorResponse(400, BATCH_REFUSAL("FileIds"));
      }
      return okResponse(
        fileIds.map((fileId) => {
          const own = (roomOfFile(port, fileId) ?? access).readOwn(fileId);
          return own.ok
            ? { fileId, fileKeys: own.value, viewUrl: contentUrlOf(fileId, port) }
            : { fileId, error: { statusCode: own.status, message: own.message } };
        }),
      );
    }),

    /**
     * Mirrors SecurityController.GetEncryptionAccess ->
     * EncryptionKeyPairDtoHelper.GetKeyPairAsync(fileId)
     * (HttpGet "file/{fileId}/publickeys"): the keys of the users holding a
     * share record of their own on the file or a folder above it up to the
     * room (FileSharing.GetSharedInfoAsync over SecurityDao.GetSharesAsync).
     * GetPrivateRoomRecipientsAsync then adds the room's owner, who holds no
     * share record of their own, and drops the file's creator when the
     * creator holds no share of the room: here the members and the owner are
     * `roomUserKeys`, and a creator outside them is not listed.
     * 404 for a missing file, 415 for a file outside a private room
     * (NotSupportedException); SanitizeAccessKeys drops entries without a
     * public key and keeps the private half only on the caller's entries.
     * Since bd89a24dcd a file of an archived private room is accepted like
     * one of an active room.
     */
    http.get(
      `${apiBase}/files/file/:fileId(\\d+)/publickeys`,
      ({ params, request }) => {
        const fileId = Number(params.fileId);
        const f = files.get(fileId);
        if (!f && withOtherRooms) return undefined;
        requests.push({
          method: "GET",
          url: new URL(request.url).pathname,
        });
        if (!f) return errorResponse(404, `file ${fileId} not found`);
        if (outsidePrivateRoom.has(fileId)) {
          return errorResponse(415, "Unsupported Media Type");
        }
        return okResponse(
          roomUserKeys
            .filter((k) => !!k.publicKey?.trim())
            .map((k) => {
              if (String(k.userId) === currentUserId) return { ...k };
              const { privateKeyEnc: _privateKeyEnc, ...rest } = k;
              return rest;
            }),
        );
      },
    ),

    /**
     * Mirrors PrivacyRoomControllerCommon.GetRoomRecoveryKeyMissingFiles ->
     * EncryptionKeyPairDtoHelper.GetRecoveryKeyMissingFilesAsync (HttpGet
     * "{roomId:int}/recoveryKey/missing", ../server at 657f81d38e): `afterFileId`
     * from 0 and `count` from 1 to 1000 (1000 when left out), else 400 from the
     * model validation; then 403 on SaaS, 404 for an unknown room, 403 when the
     * caller cannot read it, 400 for a room that is not private or a folder
     * inside it, 403 without the right to add content (a viewer, an archived
     * room), 200 with an empty page without an active recovery key; else the
     * encrypted files of the room holding an entry of the caller and none of
     * the key, ascending after `afterFileId`, at most `count`, and `hasMore`.
     * The mock keeps no tree: every file of the room is at some depth of it,
     * and every file is its current version.
     */
    http.get(
      `${apiBase}/privacyroom/:roomId(\\d+)/recoveryKey/missing`,
      ({ params, request }) => {
        const askedId = Number(params.roomId);
        const known = askedId === roomId || holdsFolder(askedId);
        if (!known && withOtherRooms) return undefined;
        const url = new URL(request.url);
        requests.push({ method: "GET", url: url.pathname + url.search });
        const after = rangedQuery(url, "afterFileId", "AfterFileId", 0, 2147483647, 0);
        const count = rangedQuery(url, "count", "Count", 1, 1000, 1000);
        const invalid: Record<string, string[]> = {};
        if ("error" in after) invalid.afterFileId = [after.error];
        if ("error" in count) invalid.count = [count.error];
        if (Object.keys(invalid).length > 0) return validationProblem(invalid);
        if (isSaas) return errorResponse(403, ACCESS_DENIED_MESSAGE);
        if (!known) return errorResponse(404, FILE_NOT_FOUND_MESSAGE);
        const readers = [ownerId, ...roomUserKeys.map((k) => String(k.userId))];
        if (readers.indexOf(currentUserId) === -1) {
          return errorResponse(403, ACCESS_DENIED_MESSAGE);
        }
        if (!isPrivate || askedId !== roomId) {
          return errorResponse(400, "This action is only available in an encrypted room");
        }
        if (archived || !callerMayCreate) {
          return errorResponse(403, ACCESS_DENIED_MESSAGE);
        }
        const keyId =
          recoveryKey?.state === "active" ? recoveryKey.id.toLowerCase() : null;
        const holds = (f: EncryptedFileRecord, userId: string) =>
          f.fileKeys.some((k) => String(k.userId).toLowerCase() === userId);
        const fileIds =
          keyId === null
            ? []
            : Array.from(files.values())
                .filter(
                  (f) =>
                    f.encrypted &&
                    f.id > (after as { value: number }).value &&
                    holds(f, currentUserId.toLowerCase()) &&
                    !holds(f, keyId),
                )
                .map((f) => f.id)
                .sort((a, b) => a - b);
        const size = (count as { value: number }).value;
        return okResponse({
          fileIds: fileIds.slice(0, size),
          hasMore: fileIds.length > size,
        });
      },
    ),

    /**
     * Mirrors PrivacyRoomControllerCommon.GetRoomMissingFileKeys ->
     * EncryptionKeyPairDtoHelper.GetMissingFileKeysAsync (HttpGet
     * "{roomId:int}/access/missing", `userIds` repeated once per user): one
     * RoomMissingFileKeysDto per named user, or per direct member and the
     * creator when none is named, who lacks a key on an encrypted file of the
     * room, with those file ids. An entry of a member written for a key pair
     * the member no longer holds (its `publicKeyId` is none of the member's
     * ids in `roomUserKeys`) counts as missing
     * (GetFilesWithoutCurrentKeyAsync with CurrentKeyIds, ../server at
     * 1a58540efe). shortcut: a member with no pair listed is counted by any
     * entry, as the server counts a user whose key set cannot be read; the
     * server counts every file missing for a user with no key set, model that
     * when a test needs it. The entries of links are counted as before; a user with every key is absent and a file
     * stored in the clear is never reported. A working link is checked with
     * the members when nobody is named, and can be named: its entry carries
     * `isLink` and only the files the link covers. 403 when the caller cannot read
     * the room, 400 for a room that is not private, 403 when the caller may
     * not change its access or the room is archived, 400 for a malformed id;
     * another room's id is left to that room's instance, so an unknown room
     * (404 on the server) is unhandled here. The mock has no roles or portal
     * directory: the managers come from `setRoomAccessManagers` (without it
     * the owner and the users with a key in the room pass), and every
     * well-formed id counts as a portal user.
     */
    http.get(
      `${apiBase}/privacyroom/:roomId(\\d+)/access/missing`,
      ({ params, request }) => {
        if (Number(params.roomId) !== roomId) return undefined;
        const url = new URL(request.url);
        requests.push({ method: "GET", url: url.pathname + url.search });
        const members = new Set([
          ownerId,
          ...roomUserKeys.map((k) => String(k.userId)),
        ]);
        if (!members.has(currentUserId) && !accessManagers?.has(currentUserId)) {
          return errorResponse(403, "Access denied");
        }
        if (!isPrivate) {
          return errorResponse(400, "This action is only available in a private room");
        }
        const mayManage = accessManagers
          ? accessManagers.has(currentUserId)
          : members.has(currentUserId);
        if (archived || !mayManage) {
          return errorResponse(403, "Access denied");
        }
        const guidRe =
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        const named = url.searchParams.getAll("userIds");
        if (named.some((userId) => !guidRe.test(userId))) {
          return errorResponse(400, "The value is not valid");
        }
        const subjects =
          named.length > 0
            ? named
            : [...Array.from(members), ...Array.from(links.keys())];
        const encrypted = Array.from(files.values()).filter((f) => f.encrypted);
        const answer: { userId: string; fileIds: number[]; isLink?: true }[] =
          [];
        for (const userId of Array.from(new Set(subjects.map(String)))) {
          const covered = links.get(userId);
          const pairs = roomUserKeys
            .filter((k) => String(k.userId).toLowerCase() === userId.toLowerCase())
            .map((k) => String(k.id));
          const fileIds = encrypted
            .filter(
              (f) =>
                (!covered || covered.indexOf(f.id) !== -1) &&
                !f.fileKeys.some(
                  (k) =>
                    String(k.userId).toLowerCase() === userId.toLowerCase() &&
                    (covered ||
                      pairs.length === 0 ||
                      !k.publicKeyId ||
                      pairs.indexOf(String(k.publicKeyId)) !== -1),
                ),
            )
            .map((f) => f.id);
          if (fileIds.length > 0) {
            answer.push(
              covered ? { userId, fileIds, isLink: true } : { userId, fileIds },
            );
          }
        }
        return okResponse(answer);
      },
    ),

    /**
     * Mirrors SecurityController.ChangeFileOwner (HttpPost "owner") ->
     * FileStorageService.ChangeOwnerAsync with demandFileKeys, for this room
     * named in `folderIds` with the new owner in `userId`: 400 without a
     * user; 403 when the new owner holds no encryption keys
     * (ThrowIfKeysAreNotSetAsync; here a user outside `roomUserKeys` other
     * than the owner); 409 "The new owner holds no key for some encrypted
     * files of the room" when an encrypted file holds no entry for them
     * (GetEncryptedFilesWithoutKeyAsync, not asked for the room's creator);
     * otherwise the room with its new creator, and a repeat for the owner
     * is answered untouched. Another room's id is left to that room's
     * instance, and a room that is not private skips the key checks. The
     * mock has no portal directory: the account checks of the new owner are
     * not mirrored, and the callers who may change the owner are the ones
     * `setOwnerChangers` names, anybody else getting 403.
     */
    http.post(`${apiBase}/files/owner`, async ({ request }) => {
      const body = (await request.clone().json()) as {
        userId?: string;
        folderIds?: (number | string)[];
      };
      if (!body.folderIds?.some((folderId) => Number(folderId) === roomId)) {
        return undefined;
      }
      const url = new URL(request.url);
      requests.push({ method: "POST", url: url.pathname });
      const userId = String(body.userId ?? "");
      if (!userId) {
        return errorResponse(400, "The request body has no userId");
      }
      const sameUser = (other: string) =>
        other.toLowerCase() === userId.toLowerCase();
      if (ownerChangers && !ownerChangers.has(currentUserId)) {
        return errorResponse(403, "Access denied");
      }
      if (isPrivate) {
        const hasKeys =
          sameUser(ownerId) ||
          roomUserKeys.some(
            (k) => sameUser(String(k.userId)) && !!k.publicKey?.trim(),
          );
        if (!hasKeys) {
          return errorResponse(403, "The user does not have an encryption key");
        }
        const lacksEntry =
          !sameUser(ownerId) &&
          Array.from(files.values()).some(
            (f) =>
              f.encrypted && !f.fileKeys.some((k) => sameUser(String(k.userId))),
          );
        if (lacksEntry) {
          return errorResponse(
            409,
            "The new owner holds no key for some encrypted files of the room",
          );
        }
      }
      ownerId = userId;
      return okResponse([{ ...roomDto(), createdBy: userDto(ownerId) }]);
    }),

    /**
     * Mirrors FilesController.GetFileInfo (HttpGet "file/{fileId}") ->
     * FilesControllerHelper.GetFileInfoAsync -> FileDtoHelper.GetAsync: the
     * file as the room listing reports it (SetAssignedMetadataTemplatesAsync
     * adds nothing for a tenant without metadata templates). An unknown file
     * is 404 (NotFoundIfNull).
     */
    http.get(`${apiBase}/files/file/:fileId(\\d+)`, ({ params, request }) => {
      const fileId = Number(params.fileId);
      const f = files.get(fileId);
      if (!f && withOtherRooms) return undefined;
      requests.push({ method: "GET", url: new URL(request.url).pathname });
      if (!f) return errorResponse(404, "File not found");
      return okResponse(
        buildFileDto(f, roomId, ownerId, port, archived, isPrivate),
      );
    }),

    /**
     * Mirrors EditorController.OpenEditFile (HttpGet "file/{fileId}/openedit")
     * -> DocumentServiceHelper.GetParamsAsync -> ConfigurationConverter.Convert
     * for a desktop opening by the signed-in user: the document (the stored,
     * opaque title; the address of the content, here the mock download route;
     * the revision key; the caller's permissions; the reference data with the
     * file key and the instance id only, since RoomId is set for a virtual
     * data room alone), the editor configuration (mode "edit" unless the
     * caller asks `view` or the room is archived; the callback address while
     * the session may write; encryptionKeys when the file lies in a private
     * room; mentionShare
     * false, the AI tools disabled and no favorite for an encrypted file), the signature token and
     * the file as FileDtoHelper reports it. A missing file is 404.
     */
    http.get(
      `${apiBase}/files/file/:fileId(\\d+)/openedit`,
      ({ params, request }) => {
        const fileId = Number(params.fileId);
        const f = files.get(fileId);
        if (!f && withOtherRooms) return undefined;
        const url = new URL(request.url);
        requests.push({ method: "GET", url: url.pathname });
        if (!f) return errorResponse(404, `file ${fileId} not found`);

        const origin = port ? `${BASE_URL}:${port}` : BASE_URL;
        const dotIdx = f.serverTitle.lastIndexOf(".");
        const fileExt =
          dotIdx > 0 ? f.serverTitle.slice(dotIdx + 1).toLowerCase() : "";
        const documentType =
          DOCUMENT_TYPE_BY_EXTENSION[
            fileExt as keyof typeof DOCUMENT_TYPE_BY_EXTENSION
          ] ?? "";
        const isPdf = fileExt === "pdf";
        const canEdit = !archived;
        const tryEdit = url.searchParams.get("view") !== "true";
        const modeWrite = canEdit && tryEdit;
        const key = `${MOCK_TENANT_ID}_${fileId}_1`;
        const folderId = f.folderId ?? roomId;
        const gobackUrl = archived
          ? `${origin}/rooms/archived/filter?folder=${folderId}`
          : `${origin}/rooms/shared/${folderId}/filter?folder=${folderId}`;

        return okResponse({
          document: {
            fileType: fileExt,
            info: {
              ...(!f.encrypted && { favorite: false }),
              folder: `${sectionOf(archived).title} \\ ${roomTitle}`,
              owner: "Test User",
              type: 0,
              uploaded: "01/01/2026 12:00 PM",
            },
            isLinkedForMe: false,
            key,
            permissions: {
              comment: canEdit,
              chat: true,
              download: true,
              edit: canEdit,
              fillForms: canEdit,
              modifyFilter: canEdit,
              protect: true,
              print: true,
              review: canEdit,
              copy: true,
            },
            referenceData: {
              fileKey: String(fileId),
              instanceId: String(MOCK_TENANT_ID),
              canEditRoom: false,
            },
            title: f.serverTitle,
            url: `${origin}/${API_PREFIX}/files/file/${fileId}/download`,
            isForm: false,
          },
          documentType,
          editorConfig: {
            ...(modeWrite && {
              callbackUrl: `${origin}/filehandler.ashx?action=track&fileid=${fileId}&auth=mock-auth-key`,
            }),
            createUrl: `${origin}/filehandler.ashx?action=create&doctype=${documentType}&title=New+document`,
            customization: {
              about: true,
              forcesave: false,
              goback: { url: gobackUrl },
              logo: {
                image: `${origin}/logo/editor.png`,
                imageDark: `${origin}/logo/editor-dark.png`,
                imageLight: `${origin}/logo/editor-light.png`,
                url: origin,
                visible: true,
              },
              mentionShare: !f.encrypted,
              ...(!modeWrite && { review: { reviewDisplay: "markup" } }),
              ...(isPdf && {
                submitForm: { visible: false, resultMessage: "" },
              }),
              anonymous: { request: true },
              // CustomizationConfig.GetAIConfigAsync: off for an encrypted file.
              ai: { disabled: !!f.encrypted },
            },
            ...(isPrivate &&
              opts.callerKeys && {
                encryptionKeys: opts.callerKeys.map((k) => ({ ...k })),
              }),
            lang: "en-US",
            mode: modeWrite ? "edit" : "view",
            modeWrite,
            plugins: { pluginsData: [] },
            templates: [],
            user: {
              id: currentUserId,
              name: "Test User",
              image: `${origin}/storage/userphotos/${currentUserId}_medium.png`,
              roles: null,
            },
          },
          editorType: 0,
          editorUrl: `${origin}/ds-vpath/web-apps/apps/api/documents/api.js?shardkey=${key}`,
          token: `mock-editor-token-${fileId}`,
          type: "desktop",
          file: buildFileDto(f, roomId, ownerId, port, archived),
          startFillingMode: 0,
        });
      },
    ),

    /**
     * Mock-only: serves the encrypted blob for download. Real server routes
     * download via FileHandler.ashx with a signed token; tests use this stub.
     */
    http.get(
      `${apiBase}/files/file/:fileId(\\d+)/download`,
      ({ params, request }) => {
        const fileId = Number(params.fileId);
        const f = files.get(fileId);
        if (!f && withOtherRooms) return undefined;
        requests.push({
          method: "GET",
          url: new URL(request.url).pathname,
        });
        if (!f) return errorResponse(404, `file ${fileId} not found`);

        const body = f.bytes ?? new Uint8Array();
        const headers: Record<string, string> = {
          "Content-Type": "application/octet-stream",
          "Content-Length": String(body.byteLength),
        };
        if (f.encryptedNameHeader) {
          headers["X-Encrypted-Name"] = f.encryptedNameHeader;
        }
        return new Response(body.slice().buffer, { headers });
      },
    ),

    /**
     * Mirrors UploadController.CreateUploadSessionInFolder
     * (HttpPost "{folderId}/session") -> ChunkedUploadSessionHelper
     * .ToResponseObjectAsync(session, appendBreadCrumbs: true): a
     * ChunkedUploadSessionDto whose `path` is the breadcrumb chain of folder
     * ids, from the Rooms section down to the target folder.
     * FileUploader.VerifyChunkedUploadAsync first refuses a file larger than
     * the folder's maximum upload size, the room's free space included, with
     * FileSizeComment.GetFileSizeException: a TenantQuotaException, which
     * UnhandledExceptionMiddleware answers with 402 and the exception type.
     * FileUploader.InitiateUploadAsync then refuses a session into a private
     * room or one of its `folders` (a folder the mock does not hold stands
     * for one outside the room) that is not marked encrypted with a
     * SecurityException (403, "Access denied" from CustomExceptionHandler),
     * and one whose name fails EncryptedFileNameRegex with an
     * ArgumentException for `fileName` (400, its message); an ordinary room
     * takes any session.
     */
    http.post(
      `${apiBase}/files/:folderId(\\d+)/session`,
      async ({ params, request }) => {
        const folderId = Number(params.folderId);
        if (withOtherRooms && !holdsFolder(folderId)) return undefined;
        const body = (await request.json()) as {
          fileName: string;
          fileSize: number;
          encrypted: boolean;
        };
        requests.push({
          method: "POST",
          url: new URL(request.url).pathname,
          body,
        });

        if (freeSpace !== null && body.fileSize > freeSpace) {
          return errorResponse(
            402,
            `The maximum file size is exceeded (${filesSizeToString(freeSpace)}).`,
            "ASC.Core.Tenants.TenantQuotaException",
          );
        }
        const intoPrivateRoom = isPrivate && holdsFolder(folderId);
        if (intoPrivateRoom && !body.encrypted) {
          return errorResponse(403, "Access denied");
        }
        if (intoPrivateRoom && !ENCRYPTED_FILE_NAME.test(body.fileName)) {
          return errorResponse(400, "Bad request. (Parameter 'fileName')");
        }

        const sessionId = `mock-session-${nextSessionId++}`;
        const created = new Date();
        const session: UploadSessionRecord = {
          id: sessionId,
          userId: currentUserId,
          folderId,
          fileName: body.fileName,
          fileSize: body.fileSize,
          encrypted: !!body.encrypted,
          chunks: [],
          completed: false,
          created: created.toISOString(),
          expired: new Date(
            created.getTime() + SESSION_SLIDING_EXPIRATION_MS,
          ).toISOString(),
        };
        sessions.set(sessionId, session);
        const path =
          folderId === roomId
            ? [ROOMS_SECTION_ID, roomId]
            : [ROOMS_SECTION_ID, roomId, folderId];
        return okResponse(sessionDto(session, path));
      },
    ),

    /**
     * Mirrors UploadController.UploadAsyncSession
     * (HttpPost "{folderId}/session/{sessionId}/upload"): stores one numbered
     * part and answers the ChunkedUploadSessionDto (path = [folderId]). It
     * never assembles the file; that happens on finalize.
     */
    http.post(
      `${apiBase}/files/:folderId(\\d+)/session/:sessionId/upload`,
      async ({ params, request }) => {
        const session = sessions.get(String(params.sessionId));
        if (!session && withOtherRooms) return undefined;
        if (!session || session.completed) {
          return errorResponse(404, "session not found");
        }

        const chunkBytes = await readChunk(request);
        session.chunks.push(chunkBytes);
        requests.push({
          method: "POST",
          url: new URL(request.url).pathname,
          body: { chunkBytes: chunkBytes.byteLength },
        });

        return okResponse(sessionDto(session, [session.folderId]));
      },
    ),

    /**
     * Mirrors UploadController.UploadSession
     * (HttpPost "{folderId}/session/{sessionId}"): stores one part in order;
     * once every byte arrived the server finalises the session and answers
     * 201 with an UploadSessionResponseDto carrying `uploaded: true` and the
     * stored FileDto, otherwise 200 with `uploaded: false` and the DTO of the
     * file not stored yet (id 0, version 1).
     */
    http.post(
      `${apiBase}/files/:folderId(\\d+)/session/:sessionId`,
      async ({ params, request }) => {
        const session = sessions.get(String(params.sessionId));
        if (!session && withOtherRooms) return undefined;
        if (!session || session.completed) {
          return errorResponse(404, "session not found");
        }

        const chunkBytes = await readChunk(request);
        session.chunks.push(chunkBytes);
        requests.push({
          method: "POST",
          url: new URL(request.url).pathname,
          body: { chunkBytes: chunkBytes.byteLength },
        });

        if (sessionBytes(session) < session.fileSize) {
          const pending: EncryptedFileRecord = {
            id: 0,
            title: session.fileName,
            serverTitle: session.fileName,
            size: session.fileSize,
            encrypted: session.encrypted,
            fileKeys: [],
          };
          return okResponse({
            id: 0,
            folderId: session.folderId,
            version: 1,
            title: session.fileName,
            uploaded: false,
            file: buildFileDto(
              pending,
              session.folderId,
              ownerId,
              port,
              archived,
            ),
          });
        }
        return okResponse(completeSession(session), 201);
      },
    ),

    /**
     * Mirrors UploadController.FinalizeSession
     * (HttpPut "{folderId}/session/{sessionId}/finalize"): assembles the
     * numbered parts and answers 201 with an UploadSessionResponseDto. A
     * session that is unknown or already finalised answers 404.
     */
    http.put(
      `${apiBase}/files/:folderId(\\d+)/session/:sessionId/finalize`,
      async ({ params, request }) => {
        const session = sessions.get(String(params.sessionId));
        if (!session && withOtherRooms) return undefined;
        requests.push({
          method: "PUT",
          url: new URL(request.url).pathname,
          body: {},
        });
        if (!session || session.completed) {
          return errorResponse(404, "session not found");
        }
        return okResponse(completeSession(session), 201);
      },
    ),

    /**
     * Mirrors UploadController.AbortUploadSession
     * (HttpDelete "{folderId}/session/{sessionId}") ->
     * FileUploader.AbortUploadAsync(uploadId, folderId): discards the session
     * and the parts it received. ChunkedUploadSessionHolder.GetSessionAsync
     * throws ItemNotFoundException, so 404, for a session that is unknown,
     * finalised or already aborted (expiry is not modelled); a session opened
     * against another folder than the path names is an ItemNotFoundException
     * as well and stays open; a session another account opened is then a
     * SecurityException, so 403. The action returns nothing, so the envelope
     * has no `response`.
     */
    http.delete(
      `${apiBase}/files/:folderId(\\d+)/session/:sessionId`,
      ({ params, request }) => {
        const sessionId = String(params.sessionId);
        const session = sessions.get(sessionId);
        if (!session && withOtherRooms) return undefined;
        requests.push({
          method: "DELETE",
          url: new URL(request.url).pathname,
        });
        if (!session || session.completed) {
          return errorResponse(404, "session not found");
        }
        if (session.folderId !== Number(params.folderId)) {
          return errorResponse(404, "The required file was not found");
        }
        if (session.userId !== currentUserId) {
          return errorResponse(403, "Access denied");
        }
        sessions.delete(sessionId);
        return new Response(JSON.stringify({ status: 0, statusCode: 200 }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    ),

    /**
     * Mirrors OperationController.DeleteBatchItems.
     * @see server/products/ASC.Files/Server/Api/OperationController.cs (HttpPut "fileops/delete")
     *
     * Removes the listed files from the mock and answers with one operation
     * that is already finished (FileOperationType.Delete = 2,
     * DistributedTaskStatus.Completed = 2), so the client does not poll
     * `fileops` for progress. FileOperationDtoHelper never lists `files` or
     * `folders` for a delete.
     */
    http.put(`${apiBase}/files/fileops/delete`, async ({ request }) => {
      const body = (await request.clone().json()) as {
        fileIds?: (number | string)[];
        folderIds?: (number | string)[];
        immediately?: boolean;
      };
      if (
        withOtherRooms &&
        (body.fileIds ?? []).length > 0 &&
        (body.fileIds ?? []).every((id) => !files.has(Number(id)))
      ) {
        return undefined;
      }
      requests.push({
        method: "PUT",
        url: new URL(request.url).pathname,
        body,
      });
      const fileIds = (body.fileIds ?? []).map(Number);
      for (const id of fileIds) files.delete(id);
      return okResponse([
        {
          id: `mock-delete-${requests.length}`,
          Operation: 2,
          progress: 100,
          error: "",
          processed: String(fileIds.length),
          finished: true,
          status: 2,
        },
      ]);
    }),

    /**
     * Mirrors FilesController.DeleteFile (HttpDelete "file/{fileId}"), which
     * publishes the same delete operation for the one file; answered like
     * fileops/delete above.
     */
    http.delete(
      `${apiBase}/files/file/:fileId(\\d+)`,
      async ({ params, request }) => {
        const fileId = Number(params.fileId);
        if (!files.has(fileId) && withOtherRooms) return undefined;
        const body = await request.json().catch(() => ({}));
        requests.push({
          method: "DELETE",
          url: new URL(request.url).pathname,
          body,
        });
        files.delete(fileId);
        return okResponse([
          {
            id: `mock-delete-${requests.length}`,
            Operation: 2,
            progress: 100,
            error: "",
            processed: "1",
            finished: true,
            status: 2,
          },
        ]);
      },
    ),

    /**
     * Mirrors OperationController.CheckMoveOrCopyBatchItems (HttpGet
     * "fileops/move") -> FileStorageService.MoveOrCopyFilesCheckAsync: the
     * listed files whose title the destination folder already holds, as
     * FileEntryBaseDto entries. An encrypted file is never listed (the check
     * skips Encrypted files), and only project folders are compared, which a
     * room does not hold.
     */
    http.get(`${apiBase}/files/fileops/move`, ({ request }) => {
      const query = new URL(request.url).searchParams;
      const destFolderId = Number(query.get("destFolderId"));
      if (!holdsFolder(destFolderId)) {
        return withOtherRooms ? undefined : errorResponse(404, "folder not found");
      }
      requests.push({ method: "GET", url: new URL(request.url).pathname });
      const inDest = Array.from(files.values()).filter(
        (f) => (f.folderId ?? roomId) === destFolderId,
      );
      const clashing = query
        .getAll("fileIds")
        .map((id) => files.get(Number(id)))
        .filter(
          (f): f is EncryptedFileRecord =>
            !!f &&
            !f.encrypted &&
            inDest.some((d) => d.serverTitle === f.serverTitle),
        );
      return okResponse(
        clashing.map((f) => buildFileDto(f, roomId, ownerId, port, archived)),
      );
    }),

    /**
     * Mirrors OperationController.MoveBatchItems (HttpPut "fileops/move"):
     * queues the move and answers the move operations, here one already
     * finished (FileOperationType.Move = 0, DistributedTaskStatus.Completed
     * = 2) listing the moved files and folders. Within one private room
     * the server's CompliesPrivateRoomRulesAsync lets a move pass; the mock
     * moves files between the room and its folders. CopyPermissionsCheck
     * judges a folder by the private rooms around it (since bd89a24dcd):
     * a subfolder of this room stays in it and a folder from outside does
     * not enter it, either refused with 403 "Access denied" (the
     * SecurityException of CopyPermissionsCheck, as ResponseWrapper words it); a subfolder moved within the room passes, the
     * mock listing it without nesting its folders.
     *
     * The archived room itself moved to the Rooms section is restored: the
     * room branch of FileMoveCopyOperation.MoveOrCopyFoldersAsync checks
     * CanMoveAsync on the room, which the Archive branch of
     * FileSecurity.FilterEntryAsync grants the room's full-access users, and
     * moves it (MessageAction.RoomUnarchived). The finished operation lists
     * the room in `folders`; the server lists the Rooms section there too.
     */
    http.put(`${apiBase}/files/fileops/move`, async ({ request }) => {
      const body = (await request.clone().json()) as {
        destFolderId?: number | string;
        fileIds?: (number | string)[];
        folderIds?: (number | string)[];
      };
      const destFolderId = Number(body.destFolderId);
      const fileIds = (body.fileIds ?? []).map(Number);
      const folderIds = (body.folderIds ?? []).map(Number);
      if (
        archived &&
        destFolderId === ROOMS_SECTION_ID &&
        folderIds.length === 1 &&
        folderIds[0] === roomId &&
        fileIds.length === 0
      ) {
        requests.push({
          method: "PUT",
          url: new URL(request.url).pathname,
          body,
        });
        archived = false;
        const operation = {
          id: `mock-move-${requests.length}`,
          Operation: 0,
          progress: 100,
          error: "",
          processed: "1",
          finished: true,
          status: 2,
          files: [],
          folders: [roomDto()],
        };
        operations.push(operation);
        return okResponse([operation]);
      }
      const subfolderIds = folderIds.filter(
        (id) => id !== roomId && holdsFolder(id),
      );
      const foreignFolderIds = folderIds.filter((id) => !holdsFolder(id));
      if (
        (subfolderIds.length > 0 && !holdsFolder(destFolderId)) ||
        (foreignFolderIds.length > 0 && holdsFolder(destFolderId))
      ) {
        requests.push({
          method: "PUT",
          url: new URL(request.url).pathname,
          body,
        });
        return errorResponse(
          403,
          "Access denied",
        );
      }
      if (!holdsFolder(destFolderId) || fileIds.some((id) => !files.has(id))) {
        return withOtherRooms
          ? undefined
          : errorResponse(403, "Access denied");
      }
      requests.push({
        method: "PUT",
        url: new URL(request.url).pathname,
        body,
      });
      const moved = fileIds.map((id) => {
        const record = files.get(id) as EncryptedFileRecord;
        record.folderId = destFolderId === roomId ? undefined : destFolderId;
        return record;
      });
      const movedFolders = subfolderIds.map((id) =>
        buildSubfolderDto(
          folders.find((f) => f.id === id) as EncryptedFolderSeed,
          roomId,
          archived,
          isPrivate,
        ),
      );
      const operation = {
        id: `mock-move-${requests.length}`,
        Operation: 0,
        progress: 100,
        error: "",
        processed: String(moved.length + movedFolders.length),
        finished: true,
        status: 2,
        files: moved.map((f) =>
          buildFileDto(f, roomId, ownerId, port, archived, isPrivate),
        ),
        folders: movedFolders,
      };
      operations.push(operation);
      return okResponse([operation]);
    }),

    /**
     * Mirrors OperationController.GetOperationStatuses (HttpGet "fileops"):
     * the caller's operations, only the one named by `id` when it is given.
     */
    http.get(`${apiBase}/files/fileops`, ({ request }) => {
      const id = new URL(request.url).searchParams.get("id");
      const found = operations.filter((o) => !id || o.id === id);
      if (found.length === 0 && withOtherRooms) return undefined;
      return okResponse(found);
    }),
  ];
};
