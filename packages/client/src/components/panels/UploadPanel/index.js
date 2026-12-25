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

import ClearReactSvgUrl from "PUBLIC_DIR/images/icons/17/clear.react.svg?url";

import { OPERATIONS_NAME } from "@docspace/shared/constants";
import React from "react";
import { withTranslation } from "react-i18next";
import { inject, observer } from "mobx-react";

import {
  ModalDialog,
  ModalDialogType,
  DialogAsideSkeleton,
} from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { LoadingButton } from "@onlyoffice/apps-ui-kit/components/loading-button";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";

import styles from "./UploadPanel.module.scss";
import FileList from "./FileList";
import ErrorGroups from "./ErrorGroups";
import ErrorGroupFiles from "./ErrorGroupFiles";
import ErrorGroupFooter from "./ErrorGroupFooter";
import UploadErrorsToast from "./UploadErrorsToast";
import withLoader from "../../../HOCs/withLoader";

const TOAST_TIMEOUT = 60000;

const GROUP_TITLES = {
  password: (t) => t("Common:PasswordRequired"),
  storage: (t) => t("NotEnoughStorage"),
  failed: (t) => t("UploadFailed"),
  size: (t) => t("FileTooLarge"),
};

class UploadPanelComponent extends React.Component {
  errorsToastId = null;

  componentDidMount() {
    const { setNeedErrorChecking } = this.props;

    setNeedErrorChecking(true, OPERATIONS_NAME.upload);
  }

  componentDidUpdate(prevProps) {
    const { uploadErrorsCount, uploadPanelView, setUploadPanelView } =
      this.props;

    if (uploadErrorsCount === 0 && uploadPanelView !== "list")
      setUploadPanelView("list");
    else if (
      !["list", "errors"].includes(uploadPanelView) &&
      !this.getCurrentGroup()
    )
      setUploadPanelView("errors");

    if (uploadErrorsCount === 0 || uploadPanelView !== "list")
      this.closeErrorsToast();
    else if (uploadErrorsCount > prevProps.uploadErrorsCount)
      this.showErrorsToast();
  }

  componentWillUnmount() {
    this.closeErrorsToast();
  }

  showErrorsToast = () => {
    const { uploadDataStore } = this.props;

    if (this.errorsToastId && toastr.isActive(this.errorsToastId)) return;

    this.errorsToastId = toastr.error(
      <UploadErrorsToast uploadDataStore={uploadDataStore} />,
      null,
      TOAST_TIMEOUT,
      true,
    );
  };

  closeErrorsToast = () => {
    if (!this.errorsToastId) return;

    toastr.dismiss(this.errorsToastId);
    this.errorsToastId = null;
  };

  onBackClick = () => {
    const { setUploadPanelView } = this.props;
    setUploadPanelView("errors");
  };

  getCurrentGroup = () => {
    const { uploadErrorGroups, uploadPanelView } = this.props;

    return uploadErrorGroups.find(({ group }) => group === uploadPanelView);
  };

  getTitle = () => {
    const {
      t,
      isUploadFinished,
      uploadErrorsCount,
      uploadPanelView,
      isUploadingAndConversion,
      isUploading,
    } = this.props;

    if (uploadErrorsCount > 0) {
      if (uploadPanelView !== "list") {
        const currentGroup = this.getCurrentGroup();

        return currentGroup
          ? GROUP_TITLES[currentGroup.group](t)
          : t("Uploads");
      }

      if (isUploadFinished) return t("Uploaded");
    }

    if (isUploadFinished) return t("Uploads");

    if (isUploading) return t("Common:Uploading");

    return isUploadingAndConversion
      ? t("UploadingAndConversion")
      : t("Files:Conversion");
  };

  renderBody = () => {
    const { uploadErrorsCount, uploadPanelView } = this.props;

    if (uploadErrorsCount === 0 || uploadPanelView === "list")
      return <FileList />;

    const currentGroup = this.getCurrentGroup();

    return currentGroup ? (
      <ErrorGroupFiles key={currentGroup.group} {...currentGroup} />
    ) : (
      <ErrorGroups />
    );
  };

  onClose = () => {
    const { uploadPanelVisible, setUploadPanelVisible, setNeedErrorChecking } =
      this.props;

    setUploadPanelVisible(!uploadPanelVisible);
    setNeedErrorChecking(false, OPERATIONS_NAME.upload);
  };

  clearUploadPanel = () => {
    const { clearUploadData, clearPrimaryProgressData } = this.props;
    clearUploadData();
    clearPrimaryProgressData(OPERATIONS_NAME.upload);
    this.onClose();
  };

  onCancelUpload = () => {
    const { cancelUpload } = this.props;
    cancelUpload();
  };

  getHeaderContent = () => {
    const { hideHeaderButton, uploadPercent, uploaded, isUploadFinished } =
      this.props;

    if (hideHeaderButton || this.getCurrentGroup()) return {};

    if (isUploadFinished) {
      return {
        headerIcons: [
          {
            key: "upload-panel",
            url: ClearReactSvgUrl,
            onClick: this.clearUploadPanel,
          },
        ],
      };
    }

    if (!uploaded) {
      return {
        headerComponent: (
          <LoadingButton
            percent={uploadPercent}
            onClick={this.onCancelUpload}
            isDefaultMode
          />
        ),
      };
    }

    return {};
  };

  render() {
    const { uploadPanelVisible, uploadErrorsCount, uploadPanelView } =
      this.props;

    const visible = uploadPanelVisible;
    const currentGroup =
      uploadErrorsCount > 0 ? this.getCurrentGroup() : undefined;
    const isBackButton =
      uploadErrorsCount > 0 &&
      (uploadPanelView === "list" || !!currentGroup);

    return (
      <ModalDialog
        visible={visible}
        onClose={this.onClose}
        displayType={ModalDialogType.aside}
        isBackButton={isBackButton}
        onBackClick={isBackButton ? this.onBackClick : undefined}
        {...this.getHeaderContent()}
      >
        <ModalDialog.Header>{this.getTitle()}</ModalDialog.Header>
        <ModalDialog.Body>
          <div className={styles.uploadBody}>{this.renderBody()}</div>
        </ModalDialog.Body>
        {currentGroup ? (
          <ModalDialog.Footer>
            <ErrorGroupFooter {...currentGroup} />
          </ModalDialog.Footer>
        ) : null}
      </ModalDialog>
    );
  }
}

const UploadPanel = withTranslation(["UploadPanel", "Files", "Common"])(
  withLoader(UploadPanelComponent)(<DialogAsideSkeleton isPanel />),
);

export default inject(({ settingsStore, uploadDataStore }) => {
  const {
    uploaded,
    isUploadFinished,
    clearUploadData,
    cancelUpload,
    cancelConversion,
    uploadPanelVisible,
    setUploadPanelVisible,
    files,
    primaryProgressDataStore,
    isUploading,
    isUploadingAndConversion,
    uploadedFilesHistory,
    uploadErrorGroups,
    uploadErrorsCount,
    uploadPanelView,
    setUploadPanelView,
  } = uploadDataStore;

  const {
    clearPrimaryProgressData,
    setNeedErrorChecking,
    primaryOperationsArray,
  } = primaryProgressDataStore;

  const uploadPercent = primaryOperationsArray.find(
    (operation) => operation.operation === OPERATIONS_NAME.upload,
  )?.percent;

  const filesWithConvert = uploadedFilesHistory.filter(
    (file) => file.action === "convert",
  );
  const hideHeaderButton =
    filesWithConvert.length > 0 &&
    filesWithConvert.every((file) => file.inConversion && !file.needPassword);

  return {
    uploadPanelVisible,
    uploaded,
    isUploadFinished,

    setUploadPanelVisible,
    clearUploadData,
    cancelUpload,
    cancelConversion,
    uploadDataFiles: files,
    clearPrimaryProgressData,
    isUploading,
    isUploadingAndConversion,

    theme: settingsStore.theme,
    setNeedErrorChecking,
    hideHeaderButton,
    uploadPercent,

    uploadDataStore,
    uploadErrorGroups,
    uploadErrorsCount,
    uploadPanelView,
    setUploadPanelView,
  };
})(observer(UploadPanel));

