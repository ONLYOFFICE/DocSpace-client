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

import { PageType } from "@docspace/shared/enums";

import SettingsReactSvgUrl from "PUBLIC_DIR/images/settings.react.svg?url";

export const IMPORT_HEADER_CONST = "ImportHeader";
/**
 * Array for generation current settings tree.
 */

export const settingsTree = [
  {
    id: "portal-settings_catalog-customization",
    key: "0",
    type: PageType.customization,
    link: "customization",
    tKey: "Customization",
    isHeader: true,
    children: [
      {
        id: "portal-settings_catalog-general",
        key: "0-0",
        icon: "",
        link: "general",
        tKey: "Common:SettingsGeneral",
        isCategory: true,
        children: [
          {
            id: "portal-settings_catalog-language-and-time-zone",
            key: "0-0-0",
            icon: "",
            link: "language-and-time-zone",
            tKey: "StudioTimeLanguageSettings",
          },
          {
            id: "portal-settings_catalog-welcome-page-settings",
            key: "0-0-1",
            icon: "",
            link: "welcome-page-settings",
            tKey: "CustomTitlesWelcome",
          },
          {
            id: "portal-settings_catalog-dns-settings",
            key: "0-0-2",
            icon: "",
            link: "dns-settings",
            tKey: "DNSSettings",
          },
          {
            id: "portal-settings_catalog-portal-renaming",
            key: "0-0-3",
            icon: "",
            link: "portal-renaming",
            tKey: "PortalRenaming",
          },
          {
            id: "portal-settings_catalog-configure-deep-link",
            key: "0-0-4",
            icon: "",
            link: "configure-deep-link",
            tKey: "Common:ConfigureFileOpening",
          },
          {
            id: "portal-settings_catalog-ad-management",
            key: "0-0-5",
            icon: "",
            link: "ad-management",
            tKey: "AdManagement",
          },
          {
            id: "portal-settings_catalog-ai-services-management",
            key: "0-0-6",
            icon: "",
            link: "ai-services-management",
            tKey: "AiServicesManagement",
          },
        ],
      },
      {
        id: "portal-settings_catalog-branding",
        key: "0-1",
        icon: "",
        link: "branding",
        tKey: "Common:Branding",
        isCategory: true,
        children: [
          {
            id: "portal-settings_catalog-brand-name",
            key: "0-1-0",
            icon: "",
            link: "brand-name",
            tKey: "Common:BrandName",
          },
          {
            id: "portal-settings_catalog-white-label",
            key: "0-1-1",
            icon: "",
            link: "white-label",
            tKey: "Common:WhiteLabel",
          },
          {
            id: "portal-settings_catalog-company-info-settings",
            key: "0-1-2",
            icon: "",
            link: "company-info",
            tKey: "Common:CompanyInfoSettings",
          },
          {
            id: "portal-settings_catalog-additional-resources",
            key: "0-1-3",
            icon: "",
            link: "additional-resources",
            tKey: "Common:AdditionalResources",
          },
        ],
      },
      {
        id: "portal-settings_catalog-appearance",
        key: "0-2",
        icon: "",
        link: "appearance",
        tKey: "Appearance",
        isCategory: true,
        children: [
          {
            id: "portal-settings_catalog-appearance_subLink",
            key: "0-2-0",
            icon: "",
            link: "appearance",
            tKey: "Appearance",
          },
        ],
      },
      {
        id: "portal-settings_catalog-default-templates",
        key: "0-3",
        icon: "",
        link: "default-templates",
        tKey: "DocumentTemplates",
        isCategory: true,
        children: [
          {
            id: "portal-settings_catalog-default-templates_subLink",
            key: "0-3-0",
            icon: "",
            link: "default-templates",
            tKey: "DocumentTemplates",
          },
        ],
      },
      {
        id: "portal-settings_catalog-metadata-templates",
        key: "0-4",
        icon: "",
        link: "metadata-templates",
        tKey: "MetadataTemplates",
        isCategory: true,
        children: [
          {
            id: "portal-settings_catalog-metadata-templates_subLink",
            key: "0-4-0",
            icon: "",
            link: "metadata-templates",
            tKey: "MetadataTemplates",
          },
        ],
      },
    ],
  },
  {
    id: "portal-settings_catalog-security",
    key: "1",
    type: PageType.security,
    link: "security",
    tKey: "ManagementCategorySecurity",
    isHeader: true,
    children: [
      {
        id: "portal-settings_catalog-access-portal",
        key: "1-0",
        icon: "",
        link: "access-portal",
        tKey: "PortalAccess",
        isCategory: true,
        children: [
          {
            id: "portal-settings_catalog-password",
            key: "1-0-0",
            icon: "",
            link: "password",
            tKey: "SettingPasswordTittle",
          },
          {
            id: "portal-settings_catalog-two-factor-auth",
            key: "1-0-1",
            icon: "",
            link: "tfa",
            tKey: "TwoFactorAuth",
          },
          {
            id: "portal-settings_catalog-trusted-mail",
            key: "1-0-2",
            icon: "",
            link: "trusted-mail",
            tKey: "TrustedMail",
          },
          {
            id: "portal-settings_catalog-access-dev-tools",
            key: "1-0-3",
            icon: "",
            link: "access-dev-tools",
            tKey: "DeveloperToolsAccess",
          },
          {
            id: "portal-settings_catalog-ip-security",
            key: "1-0-4",
            icon: "",
            link: "ip",
            tKey: "IPSecurity",
          },
          {
            id: "portal-settings_catalog-invitation-settings",
            key: "1-0-5",
            icon: "",
            link: "invitation-settings",
            tKey: "InvitationSettings",
          },
          {
            id: "portal-settings_catalog-brute-force-protection",
            key: "1-0-6",
            icon: "",
            link: "brute-force-protection",
            tKey: "BruteForceProtection",
          },
          {
            id: "portal-settings_catalog-admin-message",
            key: "1-0-7",
            icon: "",
            link: "admin-message",
            tKey: "AdminsMessage",
          },
          {
            id: "portal-settings_catalog-session-life-time",
            key: "1-0-8",
            icon: "",
            link: "lifetime",
            tKey: "SessionLifetime",
          },
          {
            id: "portal-settings_catalog-access-control",
            key: "1-0-9",
            icon: "",
            link: "access-control",
            tKey: "AccessControl",
          },
        ],
      },
      {
        id: "portal-settings_catalog-access-rights",
        key: "1-1",
        icon: "",
        link: "access-rights",
        tKey: "Common:AccessRights",
        isCategory: true,
        children: [
          {
            key: "1-1-0",
            icon: "",
            link: "admins",
            tKey: "Admins",
          },
        ],
      },
      {
        id: "portal-settings_catalog-login-history",
        key: "1-2",
        icon: "",
        link: "login-history",
        tKey: "LoginHistoryTitle",
        isCategory: true,
      },
      {
        id: "portal-settings_catalog-audit-trail",
        key: "1-3",
        icon: "",
        link: "audit-trail",
        tKey: "AuditTrailNav",
        isCategory: true,
      },
      {
        id: "portal-settings_catalog-organization-key",
        key: "1-4",
        icon: "",
        link: "organization-key",
        tKey: "Common:OrganizationKeyTab",
        isCategory: true,
      },
    ],
  },
  {
    id: "portal-settings_catalog-backup",
    key: "2",
    type: PageType.backup,
    link: "backup",
    tKey: "Common:Backup",
    isHeader: true,
    children: [
      {
        id: "portal-settings_catalog-data-backup",
        key: "2-0",
        icon: "",
        link: "data-backup",
        tKey: "Common:Backup",
        isCategory: true,
      },
      {
        id: "portal-settings_catalog-auto-backup",
        key: "2-1",
        icon: "",
        link: "auto-backup",
        tKey: "Common:AutoBackup",
        isCategory: true,
      },
    ],
  },
  {
    id: "portal-settings_catalog-restore",
    key: "3",
    type: PageType.restore,
    link: "restore",
    tKey: "Common:RestoreBackup",
    isHeader: true,
    children: [
      {
        key: "3-0",
        icon: "",
        link: "restore-backup",
        tKey: "Common:RestoreBackup",
        isCategory: true,
      },
    ],
  },
  {
    id: "portal-settings_catalog-integration",
    key: "4",
    type: PageType.integration,
    link: "integration",
    tKey: "ManagementCategoryIntegration",
    isHeader: true,
    children: [
      {
        id: "portal-settings_catalog-ldap",
        key: "4-0",
        icon: "",
        link: "ldap",
        tKey: "LdapSettings",
        isCategory: true,
        children: [
          {
            id: "portal-settings_catalog-ldap-settings",
            key: "4-0-0",
            icon: "",
            link: "settings",
            tKey: "Ldap:LdapSettings",
          },
          {
            id: "portal-settings_catalog-ldap-sync-data",
            key: "4-0-1",
            icon: "",
            link: "sync-data",
            tKey: "Ldap:LdapSyncTitle",
          },
        ],
      },
      {
        id: "portal-settings_catalog-third-party-services",
        key: "4-1",
        icon: "",
        link: "third-party-services",
        tKey: "ThirdPartyAuthorization",
        isCategory: true,
      },
      {
        id: "portal-settings_catalog-sso",
        key: "4-2",
        icon: "",
        link: "sso",
        tKey: "SingleSignOn",
        isCategory: true,
        children: [
          {
            id: "portal-settings_catalog-sso-settings",
            key: "4-2-0",
            icon: "",
            link: "settings",
            tKey: "SingleSignOn:ServiceProviderSettings",
          },
          {
            id: "portal-settings_catalog-sso-metadata",
            key: "4-2-1",
            icon: "",
            link: "metadata",
            tKey: "SingleSignOn:SpMetadata",
          },
        ],
      },
      {
        id: "portal-settings_catalog-plugins",
        key: "4-3",
        icon: "",
        link: "plugins",
        tKey: "Common:Plugins",
        isCategory: true,
      },
      {
        id: "portal-settings_catalog-document-service",
        key: "4-4",
        icon: "",
        link: "document-service",
        tKey: "DocumentService",
        isCategory: true,
      },
      {
        id: "portal-settings_catalog-smtp-settings",
        key: "4-5",
        icon: "",
        link: "smtp-settings",
        tKey: "SMTPSettings",
        isCategory: true,
      },
      {
        id: "portal-settings_catalog-ai-settings",
        key: "4-6",
        icon: "",
        link: "ai-settings",
        tKey: "AISettings",
        isCategory: true,
      },
    ],
  },
  {
    id: "portal-settings_catalog-data-import",
    key: "5",
    type: PageType.dataImport,
    link: "data-import",
    tKey: "DataImport",
    isHeader: true,
    children: [
      {
        id: "portal-settings_catalog-data-import-child",
        key: "5-0",
        link: "",
        tKey: IMPORT_HEADER_CONST,
      },
    ],
  },
  {
    id: "portal-settings_catalog-portal-storageManagement",
    key: "6",
    type: PageType.storageManagement,
    link: "management",
    tKey: "StorageManagement",
    isHeader: true,
    children: [
      {
        id: "portal-settings_catalog-storageManagement",
        key: "6-0",
        icon: "",
        link: "disk-space",
        tKey: "StorageManagement",
        isCategory: true,
        children: [
          {
            id: "portal-settings_catalog-storageManagement_quota-per-room",
            key: "6-0-1",
            icon: "",
            link: "quota-per-room",
            tKey: "QuotaPerRoom",
          },
          {
            id: "portal-settings_catalog-storageManagement_quota-per-user",
            key: "6-0-2",
            icon: "",
            link: "quota-per-user",
            tKey: "QuotaPerUser",
          },
          {
            id: "portal-settings_catalog-storageManagement_quota-per-ai-chat",
            key: "6-0-3",
            icon: "",
            link: "quota-per-ai-chat",
            tKey: "QuotaPerAIChat",
          },
        ],
      },
    ],
  },
  {
    id: "portal-settings_catalog-ai-settings",
    key: "7",
    link: "ai-settings",
    tKey: "AISettings",
    type: PageType.aiSettings,
    isHeader: true,
    children: [
      {
        id: "portal-settings_catalog-ai-settings-ai-models",
        key: "7-0",
        link: "ai-models",
        tKey: "AISettings",
        isCategory: true,
      },
      {
        id: "portal-settings_catalog-ai-settings-model-assignment",
        key: "7-1",
        link: "model-assignment",
        tKey: "AISettings",
        isCategory: true,
      },
      {
        id: "portal-settings_catalog-ai-settings-mcp-servers",
        key: "7-2",
        link: "mcp-servers",
        tKey: "AISettings",
        isCategory: true,
      },
      {
        id: "portal-settings_catalog-ai-settings-web-search",
        key: "7-3",
        link: "web-search",
        tKey: "AISettings",
        isCategory: true,
      },
      {
        id: "portal-settings_catalog-ai-settings-knowledge",
        key: "7-4",
        link: "knowledge",
        tKey: "Common:Knowledge",
        isCategory: true,
      },
      {
        id: "portal-settings_catalog-ai-settings-limits",
        key: "7-5",
        link: "limits",
        tKey: "Common:AILimits",
        isCategory: true,
      },
      {
        id: "portal-settings_catalog-ai-settings-document-agent",
        key: "7-6",
        link: "document-agent",
        tKey: "Common:DocumentAgent",
        isCategory: true,
      },
      {
        id: "portal-settings_catalog-ai-settings-byok",
        key: "7-7",
        link: "byok",
        tKey: "Common:AIByok",
        isCategory: true,
      },
    ],
  },
  {
    id: "portal-settings_catalog-apps",
    key: "8",
    type: PageType.apps,
    link: "apps",
    tKey: "Common:AppsSectionTitle",
    isHeader: true,
    children: [
      {
        id: "portal-settings_catalog-apps-list",
        key: "8-0",
        link: "",
        tKey: "Common:AppsSectionTitle",
        isCategory: true,
      },
    ],
  },
  {
    id: "portal-settings_catalog-delete",
    key: "9",
    type: PageType.portalDeletion,
    link: "delete-data",
    tKey: "PortalDeletion",
    isHeader: true,
    children: [
      {
        key: "9-0",
        icon: "",
        link: "deletion",
        tKey: "PortalDeletion",
        isCategory: true,
      },
      {
        key: "9-1",
        icon: "",
        link: "deactivation",
        tKey: "PortalDeactivation",
        isCategory: true,
      },
    ],
  },
  {
    id: "portal-settings_catalog-payments",
    key: "10",
    type: PageType.payments,
    link: "payments",
    alternativeUrl: "/billing/overview",
    tKey: "Common:PaymentsTitle",
    isHeader: true,
    children: [
      {
        id: "portal-settings_catalog-portal-payments",
        key: "10-0",
        icon: "",
        link: "portal-payments",
        tKey: "Common:PaymentsTitle",
        isCategory: true,
      },
      {
        id: "portal-settings_catalog-payment-method",
        key: "10-1",
        icon: "",
        link: "payment-method",
        tKey: "Common:PaymentMethod",
        isCategory: true,
      },
      {
        id: "portal-settings_catalog-wallet",
        key: "10-2",
        icon: "",
        link: "wallet",
        tKey: "Common:Wallet",
        isCategory: true,
      },
      {
        id: "portal-settings_catalog-services",
        key: "10-3",
        icon: "",
        link: "services",
        tKey: "Services",
        isCategory: true,
        children: [
          {
            id: "portal-settings_catalog-services-ai-services",
            key: "10-3-0",
            icon: "",
            link: "ai-services",
            tKey: "Common:AIFeatures",
          },
          {
            id: "portal-settings_catalog-services-backup",
            key: "10-3-1",
            icon: "",
            link: "backup",
            tKey: "Common:AdditionalBackup",
          },
          {
            id: "portal-settings_catalog-services-disk-storage",
            key: "10-3-2",
            icon: "",
            link: "disk-storage",
            tKey: "Common:AdditionalDiskStorage",
          },
          {
            id: "portal-settings_catalog-services-ai-search",
            key: "10-3-3",
            icon: "",
            link: "ai-search",
            tKey: "Common:AISearch",
          },
          {
            id: "portal-settings_catalog-services-docs-connect",
            key: "10-3-4",
            icon: "",
            link: "docs-connect",
            tKey: "DocsConnect:DocsConnect",
          },
        ],
      },
    ],
  },
  {
    id: "portal-settings_catalog-bonus",
    key: "11",
    type: PageType.bonus,
    link: "bonus",
    tKey: "Common:Upgrade",
    isHeader: true,
    children: [
      {
        id: "portal-settings_catalog-portal-bonus",
        key: "11-0",
        icon: "",
        link: "",
        tKey: "Common:UpgradePageTitle",
        isCategory: true,
      },
    ],
  },
];

/**
* Array for generation full settings tree, old structure.
param title is unused
param link also used as translation key
*/
export const settingsTreeFull = [
  {
    title: "Common",
    key: "0",
    icon: SettingsReactSvgUrl,
    link: "common",
    children: [
      {
        title: "Customization",
        key: "0-0",
        icon: "",
        link: "customization",
      },
      {
        title: "Modules & tools",
        key: "0-1",
        icon: "",
        link: "modules-and-tools",
      },
      {
        title: "White label",
        key: "0-2",
        icon: "",
        link: "white-label",
      },
    ],
  },
  {
    title: "Security",
    key: "1",
    icon: SettingsReactSvgUrl,
    link: "security",
    children: [
      {
        title: "Portal Access",
        key: "1-0",
        icon: "",
        link: "portal-access",
      },
      {
        title: "Access Rights",
        key: "1-1",
        icon: "",
        link: "access-rights",
      },
      {
        title: "Login History",
        key: "1-2",
        icon: "",
        link: "login-history",
      },
      {
        title: "Audit Trail",
        key: "1-3",
        icon: "",
        link: "audit-trail",
      },
    ],
  },
  {
    title: "Data Management",
    key: "2",
    icon: SettingsReactSvgUrl,
    link: "data-management",
    children: [
      {
        title: "Migration",
        key: "2-0",
        icon: "",
        link: "migration",
      },
      {
        title: "Backup",
        key: "2-1",
        icon: "",
        link: "backup",
      },
      {
        title: "Portal Deactivation/Deletion",
        key: "2-2",
        icon: "",
        link: "portal-deactivation-deletion",
      },
    ],
  },
  {
    title: "Integration",
    key: "3",
    icon: SettingsReactSvgUrl,
    link: "integration",
    children: [
      {
        title: "Third-Party Services",
        key: "3-0",
        icon: "",
        link: "third-party-services",
      },

      {
        title: "SMTP Settings",
        key: "3-1",
        icon: "",
        link: "smtp-settings",
      },
      {
        title: "AI Settings",
        key: "3-2",
        icon: "",
        link: "ai-settings",
      },
    ],
  },
  {
    title: "Statistics",
    key: "4",
    icon: SettingsReactSvgUrl,
    link: "statistics",
  },
];
