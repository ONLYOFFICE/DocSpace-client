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

import PlusPreviewSvgUrl from "PUBLIC_DIR/images/plus.preview.svg?url";
import { useState, useEffect, useLayoutEffect } from "react";
import { RectangleSkeleton } from "@docspace/shared/skeletons";
import { ContextMenuButton } from "@onlyoffice/apps-ui-kit/components/context-menu-button";

import ButtonPlusIcon from "PUBLIC_DIR/images/actions.button.plus.react.svg";

import classnames from "classnames";

import { isMobile, isTablet } from "@docspace/shared/utils";
import { globalColors } from "@onlyoffice/apps-ui-kit/providers/theme/themes";
import { useInterfaceDirection } from "@onlyoffice/apps-ui-kit/context/InterfaceDirectionContext";
import { paintPreviewVars } from "SRC_DIR/helpers/plugins/theme";
import previewStyles from "./StyledPreview.module.scss";

const buildPreviewVars = (themePreview, colorPreview, isViewTablet) => {
  const isLight = themePreview === "Light";

  return {
    "--preview-color": colorPreview,
    "--preview-menu-bg": isLight
      ? globalColors.grayLight
      : globalColors.darkGrayLight,
    "--preview-menu-width": isViewTablet ? "61px" : "251px",
    "--preview-menu-padding": isViewTablet ? "15px 0 0" : "21px 0 17px",
    "--preview-line-bg": isLight
      ? globalColors.grayLightMid
      : globalColors.grayDarkStrong,
    "--preview-notice-stroke": isLight ? "none" : globalColors.darkGrayLight,
    "--preview-section-bg": isLight ? globalColors.white : globalColors.black,
    "--preview-section-width": isViewTablet ? "100%" : "56%",
    "--preview-section-flex-tablet-display": isViewTablet ? "flex" : "initial",
    "--preview-section-flex-tablet-justify": isViewTablet
      ? "space-between"
      : "initial",
    "--preview-section-tile-padding-inline": isViewTablet ? "20px 0" : "20px",
    "--preview-loaders-theme-bg": isLight
      ? globalColors.white
      : globalColors.grayDark,
    "--preview-select-bg": isLight ? globalColors.white : globalColors.black,
    "--preview-border-color": isLight
      ? globalColors.grayStrong
      : globalColors.grayDarkStrong,
    "--preview-tile-width": isViewTablet ? "64%" : "auto",
    "--preview-background": isLight
      ? globalColors.white
      : globalColors.darkGrayLight,
    "--preview-only-tile-name-width": isViewTablet ? "66%" : "auto",
    "--preview-color-loaders-fill": isLight ? colorPreview : globalColors.white,
    "--preview-pin-fill": isLight ? colorPreview : globalColors.white,
    "--preview-tile-text-bg": isLight
      ? globalColors.grayStrong
      : globalColors.grayDark,
    "--preview-mobile-border": isLight
      ? `1px solid ${globalColors.grayStrong}`
      : `1px solid ${globalColors.grayDarkStrong}`,
  };
};

const Preview = (props) => {
  const {
    previewAccent,
    themePreview,
    withBorder = true,
    withTileActions = true,
    floatingButtonClass,
    colorCheckImg,
    palette,
  } = props;
  const { isRTL } = useInterfaceDirection();
  const [colorPreview, setColorPreview] = useState(previewAccent);
  const [isViewTablet, setIsViewTablet] = useState(false);
  const [isSmallWindow, setIsSmallWindow] = useState(false);

  const onCheckView = () => {
    const tablet = isTablet();
    setIsViewTablet(tablet);

    if (isMobile()) {
      setIsSmallWindow(true);
    } else {
      setIsSmallWindow(false);
    }
  };

  useEffect(() => {
    setColorPreview(previewAccent);
  }, [previewAccent]);

  useLayoutEffect(() => {
    onCheckView();
    window.addEventListener("resize", onCheckView);

    return () => {
      window.removeEventListener("resize", onCheckView);
    };
  }, []);

  return isSmallWindow || isMobile() ? (
    <div
      className={previewStyles.styledMobilePreview}
      style={paintPreviewVars(
        (accent) => buildPreviewVars(themePreview, accent),
        themePreview,
        colorPreview,
        palette,
      )}
    >
      <div className="preview_mobile-header">
        <RectangleSkeleton
          animate={false}
          width="20"
          height="20"
          className="loaders-theme"
        />
        <RectangleSkeleton
          animate={false}
          height="24"
          className="loaders-theme"
        />
        <RectangleSkeleton
          animate={false}
          width="32"
          height="32"
          borderRadius="50"
          className="loaders-theme-avatar"
        />
      </div>
      <div className="preview_mobile-navigation">
        <div className="header">
          <RectangleSkeleton
            animate={false}
            height="24"
            className="loaders-theme"
          />
        </div>
      </div>
      <div className="section-search background border-color">
        <RectangleSkeleton
          animate={false}
          width="48"
          height="12"
          className="loaders-theme loader-search"
        />
      </div>

      <div className="tile background border-color">
        <div className="tile-name">
          <div className="tile-container">
            <div className="tile-icon">
              <RectangleSkeleton
                animate={false}
                width="32"
                height="32"
                className="loaders-tile-theme"
              />
            </div>

            <RectangleSkeleton
              animate={false}
              width="48"
              height="10"
              borderRadius="3"
              className="loaders-tile-text-theme"
            />
          </div>

          {withTileActions ? (
            <div className="action-button">
              <RectangleSkeleton
                animate={false}
                width="16"
                height="16"
                borderRadius="50"
                className="section-badge color-badge"
              />
              <svg
                className="pin"
                width="12"
                height="16"
                viewBox="0 0 12 16"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path d="M9.5783 -0.000242493L2.41936 -0.000241966C2.1608 -0.000374392 1.95098 0.209442 1.95111 0.468004L1.95111 0.498338C1.95105 0.937244 2.12199 1.35006 2.43234 1.66041C2.63229 1.86036 2.87496 2.00143 3.13948 2.07719L2.60851 7.27556C2.06569 7.30602 1.55963 7.53167 1.17212 7.91918C0.754536 8.33676 0.524586 8.8919 0.524652 9.48234L0.524652 9.52725C0.524586 9.78587 0.73427 9.99556 0.992898 9.99549L4.99937 9.99549L4.9993 13.5101C5.0005 13.5949 5.17017 15.0259 5.19137 15.2188C5.21258 15.4118 5.36324 15.5487 5.36417 15.5624C5.38013 15.8082 5.75521 15.9992 6.00178 15.9998C6.13093 16 6.41664 15.9478 6.50187 15.8625C6.57956 15.7848 6.63029 15.6798 6.63818 15.5624C6.6389 15.5521 6.79437 15.3697 6.81097 15.2188C6.82757 15.068 7.00165 13.595 7.00284 13.5036V9.99562L11.0049 9.99562C11.1342 9.99569 11.2513 9.94324 11.336 9.85853C11.4207 9.77382 11.4733 9.65666 11.4731 9.52738V9.48247C11.4732 8.89203 11.2432 8.33683 10.8257 7.91931C10.4382 7.5318 9.93203 7.30622 9.38928 7.27569L8.85831 2.07733C9.12283 2.00156 9.3655 1.86049 9.56545 1.66054C9.87587 1.35012 10.0468 0.937442 10.0467 0.49847L10.0467 0.468136C10.0466 0.209376 9.83692 -0.000308579 9.5783 -0.000242493Z" />
              </svg>
              <ContextMenuButton
                getData={() => {}}
                directionX="right"
                className="menu-button"
                isDisabled
              />
            </div>
          ) : null}
        </div>
        <div className="tile-tag border-color">
          <RectangleSkeleton
            animate={false}
            width="63"
            height="24"
            className="loaders-tile-theme"
          />
        </div>
      </div>
      <div
        className={classnames(
          previewStyles.styledFloatingButton,
          floatingButtonClass ? `${floatingButtonClass} floating-button` : "floating-button",
        )}
        style={{ "--preview-color": colorPreview }}
      >
        <div
          className={previewStyles.iconBox}
          style={{ "--check-img-color": colorCheckImg }}
        >
          <ButtonPlusIcon />
        </div>
      </div>
    </div>
  ) : (
    <div
      className={classnames(previewStyles.styledComponent, {
        [previewStyles.withBorder]: withBorder,
        [previewStyles.rtl]: isRTL,
      })}
      style={paintPreviewVars(
        (accent) => buildPreviewVars(themePreview, accent, isViewTablet),
        themePreview,
        colorPreview,
        palette,
      )}
    >
      <div className="menu border-color">
        {!isViewTablet ? (
          <>
            <div className="header">
              <RectangleSkeleton
                animate={false}
                width="211"
                height="24"
                className="loaders-theme"
              />
            </div>

            <div className="main-button-container">
              <RectangleSkeleton
                animate={false}
                height="32"
                className="main-button-preview"
              />
            </div>

            <div className="menu-section">
              <div className="title-section">
                <RectangleSkeleton
                  animate={false}
                  width="37"
                  height="12"
                  className="loaders-theme"
                />
              </div>

              <div className="flex">
                <div className="padding-right">
                  <RectangleSkeleton
                    animate={false}
                    width="16"
                    height="16"
                    className="loaders-theme"
                  />
                </div>

                <RectangleSkeleton
                  animate={false}
                  width="48"
                  height="8"
                  className="loaders-theme"
                />
              </div>
              <div className="flex select">
                <div className="padding-right">
                  <RectangleSkeleton
                    animate={false}
                    width="16"
                    height="16"
                    className="color-loaders"
                  />
                </div>

                <RectangleSkeleton
                  animate={false}
                  width="48"
                  height="8"
                  className="color-loaders"
                />
                <RectangleSkeleton
                  animate={false}
                  width="22"
                  height="16"
                  borderRadius="8"
                  className="menu-badge color-badge"
                />
              </div>
              <div className="flex">
                <div className="padding-right">
                  <RectangleSkeleton
                    animate={false}
                    width="16"
                    height="16"
                    className="loaders-theme"
                  />
                </div>
                <RectangleSkeleton
                  animate={false}
                  width="48"
                  height="8"
                  className="loaders-theme"
                />
              </div>
            </div>

            <div className="menu-section">
              <div className="title-section">
                <RectangleSkeleton
                  animate={false}
                  width="37"
                  height="12"
                  className="loaders-theme"
                />
              </div>

              <div className="flex">
                <div className="padding-right">
                  <RectangleSkeleton
                    animate={false}
                    width="16"
                    height="16"
                    className="loaders-theme"
                  />
                </div>

                <RectangleSkeleton
                  animate={false}
                  width="48"
                  height="8"
                  className="loaders-theme"
                />
              </div>
            </div>
          </>
        ) : (
          <>
            <RectangleSkeleton
              animate={false}
              width="28"
              height="28"
              className="tablet-header"
            />
            <div className="line" />
            <RectangleSkeleton
              animate={false}
              width="20"
              height="20"
              className="tablet-category"
            />
            <svg
              className="tablet-category-notice color-loaders"
              width="30"
              height="30"
              viewBox="0 0 30 30"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <rect
                x="4"
                y="6"
                width="20"
                height="20"
                rx="2"
                fill={globalColors.secondBlue}
              />
              <circle
                cx="24"
                cy="6"
                r="5"
                fill={globalColors.secondBlue}
                stroke={globalColors.grayLight}
              />
            </svg>
            <RectangleSkeleton
              animate={false}
              width="20"
              height="20"
              className="tablet-category bottom"
            />
            <div className="line" />
            <RectangleSkeleton
              animate={false}
              width="20"
              height="20"
              className="tablet-category"
            />
            <RectangleSkeleton
              animate={false}
              className="tablet-category tablet-half"
            />
          </>
        )}
      </div>

      <div className="section border-color">
        <div className="section-header">
          <div className="section-header-loader">
            <RectangleSkeleton
              animate={false}
              width="60"
              height="16"
              className="loaders-theme"
            />
          </div>

          <img src={PlusPreviewSvgUrl} alt="Plus" />
        </div>
        <div className="section-search background border-color">
          <div className="section-search-loader">
            <RectangleSkeleton
              animate={false}
              width="48"
              height="12"
              className="loaders-theme loader-search"
            />
          </div>
        </div>
        <div className="section-tile">
          <div className="section-flex-tablet">
            <div className="tile background border-color">
              <div className="tile-name">
                <div className="tile-container">
                  <div className="tile-icon">
                    <RectangleSkeleton
                      animate={false}
                      width="32"
                      height="32"
                      className="loaders-theme"
                    />
                  </div>

                  <div className="tile-title">
                    <RectangleSkeleton
                      animate={false}
                      width="48"
                      height="10"
                      className="loaders-theme"
                    />
                  </div>
                </div>

                {withTileActions ? (
                  <div className="action-button">
                    <RectangleSkeleton
                      animate={false}
                      width="16"
                      height="16"
                      borderRadius="50"
                      className="section-badge color-badge"
                    />
                    <svg
                      className="pin"
                      width="12"
                      height="16"
                      viewBox="0 0 12 16"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path d="M9.5783 -0.000242493L2.41936 -0.000241966C2.1608 -0.000374392 1.95098 0.209442 1.95111 0.468004L1.95111 0.498338C1.95105 0.937244 2.12199 1.35006 2.43234 1.66041C2.63229 1.86036 2.87496 2.00143 3.13948 2.07719L2.60851 7.27556C2.06569 7.30602 1.55963 7.53167 1.17212 7.91918C0.754536 8.33676 0.524586 8.8919 0.524652 9.48234L0.524652 9.52725C0.524586 9.78587 0.73427 9.99556 0.992898 9.99549L4.99937 9.99549L4.9993 13.5101C5.0005 13.5949 5.17017 15.0259 5.19137 15.2188C5.21258 15.4118 5.36324 15.5487 5.36417 15.5624C5.38013 15.8082 5.75521 15.9992 6.00178 15.9998C6.13093 16 6.41664 15.9478 6.50187 15.8625C6.57956 15.7848 6.63029 15.6798 6.63818 15.5624C6.6389 15.5521 6.79437 15.3697 6.81097 15.2188C6.82757 15.068 7.00165 13.595 7.00284 13.5036V9.99562L11.0049 9.99562C11.1342 9.99569 11.2513 9.94324 11.336 9.85853C11.4207 9.77382 11.4733 9.65666 11.4731 9.52738V9.48247C11.4732 8.89203 11.2432 8.33683 10.8257 7.91931C10.4382 7.5318 9.93203 7.30622 9.38928 7.27569L8.85831 2.07733C9.12283 2.00156 9.3655 1.86049 9.56545 1.66054C9.87587 1.35012 10.0468 0.937442 10.0467 0.49847L10.0467 0.468136C10.0466 0.209376 9.83692 -0.000308579 9.5783 -0.000242493Z" />
                    </svg>
                    <ContextMenuButton
                      getData={() => {}}
                      directionX="right"
                      className="menu-button"
                      isDisabled
                    />
                  </div>
                ) : null}
              </div>
              <div className="tile-tag border-color">
                <RectangleSkeleton
                  animate={false}
                  width="63"
                  height="24"
                  className="loaders-theme"
                />
              </div>
            </div>

            {isViewTablet ? (
              <div className="tile background border-color tile-half">
                <div className="tile-name">
                  <div className="tile-container">
                    <div className="tile-icon">
                      <RectangleSkeleton
                        animate={false}
                        width="32"
                        height="32"
                        className="loaders-theme"
                      />
                    </div>

                    <div className="tile-title">
                      <RectangleSkeleton
                        animate={false}
                        width="48"
                        height="10"
                        className="loaders-theme"
                      />
                    </div>
                  </div>
                </div>
                <div className="tile-tag border-color">
                  <RectangleSkeleton
                    animate={false}
                    width="63"
                    height="24"
                    className="loaders-theme"
                  />
                </div>
              </div>
            ) : null}
          </div>

          <div className="section-flex-tablet">
            <div className="tile-name only-tile-name background border-color">
              <div className="tile-container">
                <div className="tile-icon">
                  <RectangleSkeleton
                    animate={false}
                    width="32"
                    height="32"
                    className="loaders-theme"
                  />
                </div>

                <div className="tile-title">
                  <RectangleSkeleton
                    animate={false}
                    width="48"
                    height="10"
                    className="loaders-theme"
                  />
                </div>
              </div>

              <div className="action-button">
                {!isViewTablet ? (
                  <svg
                    className="pin"
                    width="12"
                    height="16"
                    viewBox="0 0 12 16"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path d="M9.5783 -0.000242493L2.41936 -0.000241966C2.1608 -0.000374392 1.95098 0.209442 1.95111 0.468004L1.95111 0.498338C1.95105 0.937244 2.12199 1.35006 2.43234 1.66041C2.63229 1.86036 2.87496 2.00143 3.13948 2.07719L2.60851 7.27556C2.06569 7.30602 1.55963 7.53167 1.17212 7.91918C0.754536 8.33676 0.524586 8.8919 0.524652 9.48234L0.524652 9.52725C0.524586 9.78587 0.73427 9.99556 0.992898 9.99549L4.99937 9.99549L4.9993 13.5101C5.0005 13.5949 5.17017 15.0259 5.19137 15.2188C5.21258 15.4118 5.36324 15.5487 5.36417 15.5624C5.38013 15.8082 5.75521 15.9992 6.00178 15.9998C6.13093 16 6.41664 15.9478 6.50187 15.8625C6.57956 15.7848 6.63029 15.6798 6.63818 15.5624C6.6389 15.5521 6.79437 15.3697 6.81097 15.2188C6.82757 15.068 7.00165 13.595 7.00284 13.5036V9.99562L11.0049 9.99562C11.1342 9.99569 11.2513 9.94324 11.336 9.85853C11.4207 9.77382 11.4733 9.65666 11.4731 9.52738V9.48247C11.4732 8.89203 11.2432 8.33683 10.8257 7.91931C10.4382 7.5318 9.93203 7.30622 9.38928 7.27569L8.85831 2.07733C9.12283 2.00156 9.3655 1.86049 9.56545 1.66054C9.87587 1.35012 10.0468 0.937442 10.0467 0.49847L10.0467 0.468136C10.0466 0.209376 9.83692 -0.000308579 9.5783 -0.000242493Z" />
                  </svg>
                ) : null}
                <ContextMenuButton
                  getData={() => {}}
                  directionX="right"
                  className="menu-button"
                  isDisabled
                />
              </div>
            </div>

            {isViewTablet ? (
              <div className="tile-name only-tile-name background border-color tablet-tile-name">
                <div className="tile-container">
                  <div className="tile-icon">
                    <RectangleSkeleton
                      animate={false}
                      width="32"
                      height="32"
                      className="loaders-theme"
                    />
                  </div>

                  <div className="tile-title">
                    <RectangleSkeleton
                      animate={false}
                      width="48"
                      height="10"
                      className="loaders-theme"
                    />
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {isViewTablet ? (
          <div
            className={classnames(previewStyles.styledFloatingButton, floatingButtonClass)}
            style={{ "--preview-color": colorPreview }}
          >
            <div
              className={previewStyles.iconBox}
              style={{ "--check-img-color": colorCheckImg }}
            >
              <ButtonPlusIcon />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default Preview;
