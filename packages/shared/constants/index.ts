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

import ShareAppleReactSvg from "PUBLIC_DIR/images/share.apple.react.svg";
import ShareGoogleReactSvg from "PUBLIC_DIR/images/share.google.react.svg";
import ShareFacebookReactSvg from "PUBLIC_DIR/images/share.facebook.react.svg";
import ShareTwitterReactSvg from "PUBLIC_DIR/images/share.twitter.svg";
import ShareLinkedinReactSvg from "PUBLIC_DIR/images/share.linkedin.react.svg";
import ShareMicrosoftReactSvg from "PUBLIC_DIR/images/share.microsoft.react.svg";
import ShareZoomReactSvg from "PUBLIC_DIR/images/share.zoom.react.svg";
import ShareWeixinReactSvg from "PUBLIC_DIR/images/share.weixin.react.svg";
import ShareNextCloudReactSvg from "PUBLIC_DIR/images/share.nextcloud.react.svg";
import { globalColors } from "@onlyoffice/apps-ui-kit/providers/theme/themes";
import { FileFillingFormStatus } from "../enums";

export { LOADER_STYLE } from "@onlyoffice/apps-ui-kit/constants";

export const TOAST_FOLDER_PUBLIC_KEY = "toast_folder_public_key";
export const FILE_SIZE = "file_size";
export const USERS = "users";
/** The plan feature counting the AI section rooms (projects, knowledge bases, skill sets). */
export const AI_AGENT = "aiagent";
export const USERS_IN_ROOM = "usersInRoom";
export const PDF_FORM_DIALOG_KEY = "pdf_form_dialog";
export const CREATED_FORM_KEY = "created_form_key";
export const PUBLIC_STORAGE_KEY = "public-auth";
export const INFO_PANEL_LOADER_EVENT = "info-panel-loader-event";

export const OPEN_BACKUP_CODES_DIALOG = "openBackupCodesDialog";

export const COUNT_FOR_SHOWING_BAR = 2;
export const PERCENTAGE_FOR_SHOWING_BAR = 90;

export const TIMEZONE = "timezone";

export const MOBILE_FOOTER_HEIGHT = "64px";
export const ASIDE_PADDING_AFTER_LAST_ITEM = "12px";

export const COOKIE_EXPIRATION_YEAR = 31536000000;
export const ARTICLE_PINNED_KEY = "asc_article_pinned_key";
export const LIVE_CHAT_LOCAL_STORAGE_KEY = "live_chat_state";
export const PLUGIN_THEME_STORAGE_KEY = "pluginTheme";
export const MAX_FILE_COMMENT_LENGTH = 255;
export const LINKS_LIMIT_COUNT = 5;
export const LOADER_TIMEOUT = 300;

export const ROOMS_PROVIDER_TYPE_NAME = Object.freeze({
  1: "Box",
  2: "DropBox",
  3: "Google Drive",
  4: "kDrive",
  5: "OneDrive",
  6: "SharePoint",
  7: "WebDav",
  8: "Yandex",
});

// extends FolderType keys
export const FOLDER_NAMES = Object.freeze({
  0: "default",
  1: "common",
  2: "bunch",
  3: "trash",
  5: "personal",
  6: "share",
  8: "projects",
  10: "favorites",
  11: "recent",
  12: "templates",
  13: "privacy",
  14: "shared",
  20: "archive",
  31: "ai-agents",
  41: "ai-rooms",
});

export const PROVIDERS_DATA = Object.freeze({
  appleid: {
    label: "apple",
    icon: ShareAppleReactSvg,
    iconOptions: undefined,
  },
  google: {
    label: "google",
    icon: ShareGoogleReactSvg,
    iconOptions: undefined,
  },
  facebook: {
    label: "facebook",
    icon: ShareFacebookReactSvg,
    iconOptions: undefined,
  },
  twitter: {
    label: "twitter",
    icon: ShareTwitterReactSvg,
    iconOptions: undefined,
  },
  linkedin: {
    label: "linkedin",
    icon: ShareLinkedinReactSvg,
    iconOptions: undefined,
  },
  microsoft: {
    label: "microsoft",
    icon: ShareMicrosoftReactSvg,
    iconOptions: undefined,
  },
  zoom: {
    label: "zoom",
    icon: ShareZoomReactSvg,
    iconOptions: undefined,
  },
  weixin: {
    label: "weixin",
    icon: ShareWeixinReactSvg,
    iconOptions: undefined,
  },
  nextcloud: {
    label: "nextcloud",
    icon: ShareNextCloudReactSvg,
    iconOptions: undefined,
  },
});

export const PASSWORD_LIMIT_SPECIAL_CHARACTERS = "!@#$%^&*";

export const EDITOR_ID = "portal_editor";

export const FILLING_STATUS_ID = "fillingStatusDialog" as const;

export const MEDIA_VIEW_URL = "/media/view/";
export const PUBLIC_MEDIA_VIEW_URL = "/rooms/share/media/view";

export const DEFAULT_FONT_FAMILY = "Open Sans, sans-serif, Arial";

export const ONE_MEGABYTE = 1024 * 1024;
export const COMPRESSION_RATIO = 2;
export const NO_COMPRESSION_RATIO = 1;

export const HTML_EXST = [".htm", ".mht", ".html", ".mhtml"];

export const EBOOK_EXST = [".fb2", ".pb2", ".ibk", ".prc", ".epub", ".djvu"];

const SDK_VERSION = "2.2.0";

export const SDK_SCRIPT_URL =
  typeof window !== "undefined"
    ? `${window.location.origin}/static/scripts/sdk/${SDK_VERSION}/api.js`
    : "";

export const ALLOWED_PASSWORD_CHARACTERS =
  "a-z, A-Z, 0-9, !\"#%&'()*+,-./:;<=>?@[]^_`{|}";

export const ALLOWED_MCP_CHARACTERS = "A-Z, a-z, 0-9, _, -.";

export const ThirdPartyServicesUrlName = Object.freeze({
  GoogleDrive: "google",
  Box: "box",
  Dropbox: "dropbox",
  OneDrive: "skydrive",
  Nextcloud: "nextcloud",
  kDrive: "kdrive",
  ownCloud: "owncloud",
  WebDav: "webdav",
});
export const GENERAL_LINK_HEADER_KEY = "general-link_header";

export const FOLDER_FORM_VALIDATION = /[*+:"<>?|\\\/]/gim;

export const FILLING_FORM_STATUS_COLORS = Object.freeze({
  [FileFillingFormStatus.None]: globalColors.mainRed,
  [FileFillingFormStatus.Draft]: globalColors.mainRed,
  [FileFillingFormStatus.YourTurn]: globalColors.lightBlueMain,
  [FileFillingFormStatus.InProgress]: globalColors.gray,
  [FileFillingFormStatus.Completed]: globalColors.mainGreen,
  [FileFillingFormStatus.Stopped]: globalColors.mainRed,
});

export const OPERATIONS_NAME = Object.freeze({
  trash: "trash",
  deletePermanently: "deletePermanently",
  download: "download",
  duplicate: "duplicate",
  exportIndex: "exportIndex",
  markAsRead: "markAsRead",
  copy: "copy",
  move: "move",
  convert: "convert",
  other: "other",
  upload: "upload",
  deleteVersionFile: "deleteVersionFile",
  backup: "backup",
  roomReencryption: "roomReencryption",
  syncDatabase: "syncDatabase",
  createKnowledgeBase: "createKnowledgeBase",
});

export const thumbnailStatuses = {
  WAITING: 0,
  CREATED: 1,
  ERROR: 2,
  NOT_REQUIRED: 3,
};

export const THIRD_PARTY_SERVICES_URL =
  "/portal-settings/integration/third-party-services?service=";

// any unicode letters are allowed, characters are prohibited
export const BRAND_NAME_REGEX =
  /^[^\s-]([^<>\/\\|:*?"'`~!@#$%^&()+={}[\];,.])*[^\s-]$/;

/**
 * Enum for type of confirm link.
 * @readonly
 */
export const CategoryType = Object.freeze({
  Personal: 0,
  Shared: 1,
  SharedRoom: 2,
  Archive: 3,
  ArchivedRoom: 4,
  Favorite: 5,
  Recent: 6,
  Trash: 7,
  Settings: 8,
  Accounts: 9,
  PublicRoom: 10,
  Chat: 11,
  SharedWithMe: 12,
  Groups: 13,
  Guests: 14,
  AIAgents: 15,
  Forms: 17,
  Form: 18,
  PrivateRooms: 19,
  PrivateRoom: 20,
  /** The "AI rooms" section list (`FolderType.AiHub` root). */
  AiHub: 21,
  /** An Instructions room, a Knowledge room or an AI project, opened in the "AI rooms" section. */
  AiHubRoom: 22,
  PrivateArchive: 23,
});

export const SHARED_MEMBERS_COUNT = 100;
export const SHARED_WITH_ME_PATH = "shared-with-me";

export const EMPTY_ARRAY = Object.freeze([]) as [];
export const EMPTY_OBJECT = Object.freeze({});
export const FUNCTION_EMPTY = (): void => {};

export const TEMPLATE_GALLERY_FORMATS = [".docx", ".xlsx", ".pptx", ".pdf"];

// Entity quota sentinels, mirroring TenantEntityQuotaSettings on the backend.
export const NO_QUOTA = -1;
export const UNSET_QUOTA = -2;

export * from "@onlyoffice/apps-ui-kit/constants";
