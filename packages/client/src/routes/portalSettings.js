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

import React from "react";
import { Navigate, useLocation } from "react-router";
import { inject, observer } from "mobx-react";

import Error404 from "@docspace/shared/components/errors/Error404";
import componentLoader from "@docspace/shared/utils/component-loader";
import { getFromSessionStorage } from "@docspace/shared/utils/getFromSessionStorage";
import { generalRoutes } from "./general";

import ProtectedAppRoute from "../components/ProtectedAppRoute";
import { ViewComponent } from "../pages/PortalSettings/View";
import { OrganizationKeyRoute } from "../pages/PortalSettings/categories/security/organization-key/OrganizationKeyRoute";
import { Section } from "SRC_DIR/helpers/plugins/enums";
import { getPluginSectionRoute } from "SRC_DIR/helpers/plugins/navigation";

// Keeps the navigation state across the redirect (the profile menu asks for
// the section list on a phone with it).
const IndexRedirect = () => {
  const location = useLocation();
  return <Navigate to="customization/general" replace state={location.state} />;
};

const DevToolsRedirect = () => {
  const location = useLocation();
  const newPath = location.pathname.replace(
    /^\/portal-settings\/developer-tools/,
    "/developer-tools",
  );
  return <Navigate to={newPath} replace />;
};

const PaymentsRedirect = inject(({ settingsStore }) => ({
  standalone: settingsStore.standalone,
}))(
  observer(({ standalone }) => {
    const location = useLocation();

    if (standalone) return <ViewComponent />;

    let newPath = location.pathname.replace(
      /^\/portal-settings\/payments/,
      "/billing",
    );
    newPath = newPath.replace(/^\/billing\/portal-payments/, "/billing/tariff-plan");
    newPath = newPath.replace(/^\/billing\/services/, "/billing/addons");

    return <Navigate to={`${newPath}${location.search}`} replace />;
  }),
);

const ProtectedAISettingsRoute = inject(({ settingsStore }) => ({
  aiServicesEnabled: settingsStore.aiServicesEnabled,
  standalone: settingsStore.standalone,
}))(
  observer(({ aiServicesEnabled, standalone, hideOnStandalone, children }) => {
    if (!aiServicesEnabled) return <Navigate to="/portal-settings" replace />;

    if (hideOnStandalone && standalone)
      return <Navigate to="/portal-settings/ai-settings/ai-models" replace />;

    return children;
  }),
);

// Apps can be switched off only on a standalone installation; in SaaS every
// app is always on, so the Apps section does not exist there.
const ProtectedAppsSettingsRoute = inject(({ appsStore }) => ({
  canManageApps: appsStore.canManageApps,
}))(
  observer(({ canManageApps, children }) => {
    return canManageApps ? children : <Navigate to="/portal-settings" replace />;
  }),
);

const PortalSettingsRoutes = {
  path: "portal-settings/",
  lazy: () => componentLoader(() => import("SRC_DIR/pages/PortalSettings")),
  errorElement: <Error404 />,
  children: [
    {
      index: true,
      element: <IndexRedirect />,
    },
    {
      path: "customization",
      element: <Navigate to="/portal-settings/customization/general" replace />,
    },
    {
      path: "customization/general",
      element: <ViewComponent />,
    },
    {
      path: "customization/branding",
      element: <ViewComponent />,
    },
    {
      path: "customization/appearance",
      element: <ViewComponent />,
    },
    {
      path: "customization/default-templates",
      element: <ViewComponent />,
    },
    {
      path: "customization/metadata-templates",
      element: <ViewComponent />,
    },
    {
      path: "customization/p/:key",
      element: <ViewComponent />,
    },
    {
      path: "customization/branding/brand-name",
      async lazy() {
        const { BrandName } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/common/Branding/brandName"),
        );

        return { Component: BrandName };
      },
    },
    {
      path: "customization/branding/white-label",
      async lazy() {
        const { WhiteLabel } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/common/Branding/whitelabel"),
        );

        return { Component: WhiteLabel };
      },
    },
    {
      path: "customization/branding/company-info",
      async lazy() {
        const { CompanyInfoSettings } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/common/Branding/companyInfoSettings"),
        );

        return { Component: CompanyInfoSettings };
      },
    },
    {
      path: "customization/branding/additional-resources",
      async lazy() {
        const { AdditionalResources } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/common/Branding/additionalResources"),
        );

        return { Component: AdditionalResources };
      },
    },
    {
      path: "customization/general/language-and-time-zone",
      async lazy() {
        const { LanguageAndTimeZoneSettings } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/common/Customization/language-and-time-zone"),
        );

        return { Component: LanguageAndTimeZoneSettings };
      },
    },
    {
      path: "customization/general/welcome-page-settings",
      async lazy() {
        const { WelcomePageSettings } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/common/Customization/welcome-page-settings"),
        );

        return { Component: WelcomePageSettings };
      },
    },
    {
      path: "customization/general/dns-settings",
      async lazy() {
        const { DNSSettings } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/common/Customization/dns-settings"),
        );

        return { Component: DNSSettings };
      },
    },
    {
      path: "customization/general/portal-renaming",
      async lazy() {
        const { PortalRenaming } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/common/Customization/portal-renaming"),
        );

        return { Component: PortalRenaming };
      },
    },
    {
      path: "customization/general/configure-deep-link",
      async lazy() {
        const { ConfigureDeepLink } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/common/Customization/configure-deep-link"),
        );

        return { Component: ConfigureDeepLink };
      },
    },
    {
      path: "customization/general/ad-management",
      async lazy() {
        const { AdManagement } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/common/Customization/ad-management"),
        );

        return { Component: AdManagement };
      },
    },
    {
      path: "customization/general/ai-services-management",
      async lazy() {
        const { AiServicesManagement } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/common/Customization/ai-services-management"),
        );

        return { Component: AiServicesManagement };
      },
    },
    {
      path: "security",
      element: <Navigate to="/portal-settings/security/access-portal" replace />,
    },
    {
      path: "security/access-portal",
      element: <ViewComponent />,
    },
    {
      path: "security/login-history",
      element: <ViewComponent />,
    },
    {
      path: "security/audit-trail",
      element: <ViewComponent />,
    },
    {
      path: "security/organization-key",
      element: <OrganizationKeyRoute />,
    },
    {
      path: "security/p/:key",
      element: <ViewComponent />,
    },
    {
      path: "security/access-portal/tfa",
      async lazy() {
        const { TfaSection } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/security/access-portal/tfa"),
        );

        return { Component: TfaSection };
      },
    },
    {
      path: "security/access-portal/password",
      async lazy() {
        const { PasswordStrengthSection } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/security/access-portal/passwordStrength"),
        );

        return { Component: PasswordStrengthSection };
      },
    },
    {
      path: "security/access-portal/trusted-mail",
      async lazy() {
        const { TrustedMailSection } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/security/access-portal/trustedMail"),
        );

        return { Component: TrustedMailSection };
      },
    },
    {
      path: "security/access-portal/access-control",
      async lazy() {
        const { AccessControlSection } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/security/access-portal/accessControl"),
        );

        return { Component: AccessControlSection };
      },
    },
    {
      path: "security/access-portal/access-dev-tools",
      async lazy() {
        const { DevToolsAccessSection } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/security/access-portal/devToolsAccess"),
        );

        return { Component: DevToolsAccessSection };
      },
    },
    {
      path: "security/access-portal/invitation-settings",
      async lazy() {
        const { InvitationSettingsSection } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/security/access-portal/invitationSettings"),
        );

        return { Component: InvitationSettingsSection };
      },
    },
    {
      path: "security/access-portal/ip",
      async lazy() {
        const { IpSecuritySection } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/security/access-portal/ipSecurity"),
        );

        return { Component: IpSecuritySection };
      },
    },
    {
      path: "security/access-portal/brute-force-protection",
      async lazy() {
        const { BruteForceProtectionSection } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/security/access-portal/bruteForceProtection"),
        );

        return { Component: BruteForceProtectionSection };
      },
    },
    {
      path: "security/access-portal/admin-message",
      async lazy() {
        const { AdminMessageSection } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/security/access-portal/adminMessage"),
        );

        return { Component: AdminMessageSection };
      },
    },
    {
      path: "security/access-portal/lifetime",
      async lazy() {
        const { SessionLifetimeSection } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/security/access-portal/sessionLifetime"),
        );

        return { Component: SessionLifetimeSection };
      },
    },
    {
      path: "ai-settings",
      element: (
        <ProtectedAISettingsRoute>
          <Navigate to="/portal-settings/ai-settings/ai-models" replace />
        </ProtectedAISettingsRoute>
      ),
    },
    {
      path: "ai-settings/ai-models",
      element: (
        <ProtectedAISettingsRoute>
          <ViewComponent />
        </ProtectedAISettingsRoute>
      ),
    },
    {
      path: "ai-settings/byok",
      element: (
        <ProtectedAISettingsRoute hideOnStandalone>
          <ViewComponent />
        </ProtectedAISettingsRoute>
      ),
    },
    {
      path: "ai-settings/model-assignment",
      element: (
        <ProtectedAISettingsRoute>
          <ViewComponent />
        </ProtectedAISettingsRoute>
      ),
    },
    {
      path: "ai-settings/mcp-servers",
      element: (
        <ProtectedAISettingsRoute>
          <ViewComponent />
        </ProtectedAISettingsRoute>
      ),
    },
    {
      path: "ai-settings/web-search",
      element: (
        <ProtectedAISettingsRoute>
          <ViewComponent />
        </ProtectedAISettingsRoute>
      ),
    },
    {
      path: "ai-settings/knowledge",
      element: (
        <ProtectedAISettingsRoute>
          <ViewComponent />
        </ProtectedAISettingsRoute>
      ),
    },
    {
      path: "ai-settings/limits",
      element: (
        <ProtectedAISettingsRoute hideOnStandalone>
          <ViewComponent />
        </ProtectedAISettingsRoute>
      ),
    },
    {
      path: "ai-settings/document-agent",
      element: (
        <ProtectedAISettingsRoute>
          <ViewComponent />
        </ProtectedAISettingsRoute>
      ),
    },
    {
      path: "ai-settings/p/:key",
      element: (
        <ProtectedAISettingsRoute>
          <ViewComponent />
        </ProtectedAISettingsRoute>
      ),
    },
    {
      path: "apps",
      element: (
        <ProtectedAppsSettingsRoute>
          <ViewComponent />
        </ProtectedAppsSettingsRoute>
      ),
    },
    {
      path: "integration",
      element: <Navigate to="/portal-settings/integration/third-party-services" replace />,
    },
    {
      path: "integration/ldap",
      element: <ViewComponent />,
    },
    {
      path: "integration/third-party-services",
      element: <ViewComponent />,
    },
    {
      path: "integration/sso",
      element: <ViewComponent />,
    },
    {
      path: "integration/portal-integration",
      element: <ViewComponent />,
    },
    {
      path: "integration/document-service",
      element: <ViewComponent />,
    },
    {
      path: "integration/plugins",
      element: <ViewComponent />,
    },
    {
      path: "integration/smtp-settings",
      element: <ViewComponent />,
    },
    {
      path: "integration/p/:key",
      element: <ViewComponent />,
    },
    {
      path: "integration/ldap/settings",
      async lazy() {
        const { SettingsContainerSection } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/integration/LDAP/sub-components/SettingsContainer"),
        );

        return { Component: SettingsContainerSection };
      },
    },
    {
      path: "integration/ldap/sync-data",
      async lazy() {
        const { SyncContainerSection } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/integration/LDAP/sub-components/SyncContainer"),
        );

        return { Component: SyncContainerSection };
      },
    },
    {
      path: "integration/sso/settings",
      async lazy() {
        const { SPSettingsSection } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/integration/SingleSignOn/SPSettings"),
        );

        return { Component: SPSettingsSection };
      },
    },
    {
      path: "integration/sso/metadata",
      async lazy() {
        const { ProviderMetadataSection } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/integration/SingleSignOn/ProviderMetadata"),
        );

        return { Component: ProviderMetadataSection };
      },
    },
    {
      path: getPluginSectionRoute(Section.Settings),
      async lazy() {
        const { Component } = await componentLoader(
          () => import("SRC_DIR/components/PluginSection"),
        );
        return {
          Component,
        };
      },
    },
    {
      path: "payments/*",
      element: <PaymentsRedirect />,
    },
    {
      path: "management/disk-space",
      element: <ViewComponent />,
    },
    {
      path: "management/disk-space/quota-per-room",
      async lazy() {
        const { QuotaPerRoomComponentSection } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/storage-management/sub-components/QuotaPerRoom"),
        );

        return {
          Component: () => (
            <ProtectedAppRoute appId="ai-rooms">
              <QuotaPerRoomComponentSection />
            </ProtectedAppRoute>
          ),
        };
      },
    },
    {
      path: "management/disk-space/quota-per-user",
      async lazy() {
        const { QuotaPerUserComponentSection } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/storage-management/sub-components/QuotaPerUser"),
        );

        return { Component: QuotaPerUserComponentSection };
      },
    },
    {
      path: "management/disk-space/quota-per-ai-chat",
      async lazy() {
        const { QuotaPerAIChatComponentSection } = await componentLoader(
          () =>
            import("SRC_DIR/pages/PortalSettings/categories/storage-management/sub-components/QuotaPerAIChat"),
        );

        // A bookmark cannot open the quota of a section AI switched off.
        return {
          Component: () => (
            <ProtectedAISettingsRoute>
              <QuotaPerAIChatComponentSection />
            </ProtectedAISettingsRoute>
          ),
        };
      },
    },
    {
      path: "data-import",
      element: <ViewComponent />,
    },
    {
      path: "backup",
      element: <Navigate to="/portal-settings/backup/data-backup" replace />,
    },
    {
      path: "backup/data-backup",
      element: <ViewComponent />,
    },
    {
      path: "backup/auto-backup",
      element: <ViewComponent />,
    },
    {
      path: "backup/p/:key",
      element: <ViewComponent />,
    },
    {
      path: "delete-data",
      element: <Navigate to="/portal-settings/delete-data/deletion" replace />,
    },
    {
      path: "delete-data/deletion",
      element: <ViewComponent />,
    },
    {
      path: "delete-data/deactivation",
      element: <ViewComponent />,
    },
    {
      path: "restore",
      element: <Navigate to="/portal-settings/restore/restore-backup" replace />,
    },
    {
      path: "restore/restore-backup",
      element: <ViewComponent />,
    },
    {
      path: "bonus",
      element: <ViewComponent />,
    },
    {
      path: "developer-tools",
      element: <Navigate to="/developer-tools/overview" replace />,
    },
    {
      path: "developer-tools/*",
      element: <DevToolsRedirect />,
    },
    ...generalRoutes,
  ],
};

export default PortalSettingsRoutes;

