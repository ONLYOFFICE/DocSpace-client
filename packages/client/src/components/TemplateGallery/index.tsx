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

import { observer } from "mobx-react";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import classNames from "classnames";
import { Portal } from "@onlyoffice/apps-ui-kit/components/portal";
import { Backdrop } from "@onlyoffice/apps-ui-kit/components/backdrop";
import { IconButton } from "@onlyoffice/apps-ui-kit/components/icon-button";
import { Loader, LoaderTypes } from "@onlyoffice/apps-ui-kit/components/loader";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { useEventListener } from "@onlyoffice/apps-ui-kit/hooks/useEventListener";
import CrossReactSvgUrl from "PUBLIC_DIR/images/icons/17/cross.react.svg?url";

import { useStores } from "SRC_DIR/store/useStore";

import ErrorView from "./ErrorView";
import { useMobileDetection } from "./hooks/useMobileDetection";
import { useCatalogFrame } from "./hooks/useCatalogFrame";
import { getCatalogOrigin, getCatalogUrl } from "./utils/catalogMessage";
import type { TCatalogTemplate } from "./utils/catalogMessage";
import styles from "./TemplateGallery.module.scss";

const useTemplateGalleryScrollLocks = (templateGalleryVisible: boolean) => {
  useEffect(() => {
    if (!templateGalleryVisible) return;

    const originalBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const sectionScroll =
      document.querySelector<HTMLElement>(".section-scroll");
    const originalSectionOverflow = sectionScroll?.style.overflow;
    if (sectionScroll) {
      sectionScroll.style.overflow = "hidden";
    }

    const mobileScroll = document.querySelector<HTMLElement>(
      "#customScrollBar > .scroll-wrapper > .scroller",
    );
    const originalMobileOverflow = mobileScroll?.style.overflow;
    if (mobileScroll) {
      mobileScroll.style.overflow = "hidden";
    }

    return () => {
      document.body.style.overflow = originalBodyOverflow;
      if (sectionScroll) {
        sectionScroll.style.overflow = originalSectionOverflow || "";
      }
      if (mobileScroll) {
        mobileScroll.style.overflow = originalMobileOverflow || "";
      }
    };
  }, [templateGalleryVisible]);
};

const TemplateGallery = () => {
  const { oformsStore, contextOptionsStore } = useStores();
  const {
    templateGalleryVisible,
    setTemplateGalleryVisible,
    gallerySelected,
    setGallerySelected,
    isFormsOnlyGallery,
    catalogDomain,
  } = oformsStore;
  const { onCreateTemplate } = contextOptionsStore;

  const { t, i18n } = useTranslation(["Common", "FormGallery"]);
  const isMobileView = useMobileDetection();
  const frameRef = useRef<HTMLIFrameElement>(null);

  const origin = getCatalogOrigin(catalogDomain);

  const src = useMemo(
    () =>
      origin
        ? getCatalogUrl(catalogDomain, i18n.language, isFormsOnlyGallery)
        : "",
    [origin, catalogDomain, i18n.language, isFormsOnlyGallery],
  );

  const onPick = useCallback(
    (template: TCatalogTemplate) => {
      if (isFormsOnlyGallery && template.ext !== "pdf") {
        toastr.error(t("FormGallery:OnlyPdfFormTemplates"));
        return;
      }

      setGallerySelected(template);
      onCreateTemplate();
    },
    [isFormsOnlyGallery, setGallerySelected, onCreateTemplate, t],
  );

  const status = useCatalogFrame({ origin, frameRef, onPick });

  useTemplateGalleryScrollLocks(templateGalleryVisible);

  const onCloseClick = useCallback(() => {
    setGallerySelected(null);
    setTemplateGalleryVisible(false);
  }, [setGallerySelected, setTemplateGalleryVisible]);

  useEventListener("keydown", (e: KeyboardEvent) => {
    if (e.key !== "Escape" || gallerySelected) return;

    onCloseClick();
  });

  const header = (
    <div className={styles.header}>
      <div className={styles.headerText}>{t("Common:TemplateGallery")}</div>
      <IconButton
        size={17}
        className={styles.closeButton}
        iconName={CrossReactSvgUrl}
        onClick={onCloseClick}
        isClickable
        isStroke
        dataTestId="template_gallery_close_button"
      />
    </div>
  );

  const renderContent = () => {
    if (status === "unavailable" || status === "networkError") {
      return (
        <ErrorView
          onCloseClick={onCloseClick}
          descriptionText={
            status === "networkError"
              ? t("FormGallery:ErrorViewDescriptionNetworkError")
              : t("FormGallery:ErrorViewDescription")
          }
        />
      );
    }

    const isReady = status === "ready";

    return (
      <div className={styles.body}>
        {isReady ? null : (
          <div className={styles.loader}>
            <Loader
              className={styles.loaderRombs}
              type={LoaderTypes.rombs}
              size="40px"
            />
          </div>
        )}
        {status === "checking" ? null : (
          <iframe
            ref={frameRef}
            src={src}
            title={t("Common:TemplateGallery")}
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-downloads"
            className={classNames(styles.frame, { [styles.pending]: !isReady })}
            data-testid="template_gallery_frame"
          />
        )}
      </div>
    );
  };

  const templateGalleryNode = (
    <>
      <Backdrop
        visible
        withBackground
        zIndex={isMobileView ? 203 : 309}
        onClick={onCloseClick}
      />
      <div className={isMobileView ? styles.containerMobile : styles.container}>
        <div
          className={
            isMobileView ? styles.templateGalleryMobile : styles.templateGallery
          }
        >
          {header}
          {renderContent()}
        </div>
      </div>
    </>
  );

  return (
    <Portal visible={templateGalleryVisible} element={templateGalleryNode} />
  );
};

export default observer(TemplateGallery);
