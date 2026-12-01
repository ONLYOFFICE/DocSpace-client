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

import SkillIcon, { getAiRoomIconKind } from "SRC_DIR/components/SkillIcon";
import React, { useState, useMemo } from "react";
import { withTranslation } from "react-i18next";
import { inject, observer } from "mobx-react";

import { RoomsType, RoomsTypePrivate } from "@docspace/shared/enums";
import { globalColors } from "@onlyoffice/apps-ui-kit/providers/theme/themes";
import { isMobile, mobile } from "@docspace/shared/utils";

import styles from "../CreateEditRoomDialog.module.scss";

import RoomType from "@docspace/shared/components/room-type";
import { RoomIcon } from "@onlyoffice/apps-ui-kit/components/room-icon";
import SetRoomParamsLoader from "@docspace/shared/skeletons/create-edit-room/SetRoomParams";

import { removeEmojiCharacters } from "@docspace/shared/utils";
import ItemIcon from "../../../ItemIcon";
import withLoader from "../../../../HOCs/withLoader";
import AvatarEditorDialog from "../../AvatarEditorDialog";

import VirtualDataRoomBlock from "./VirtualDataRoomBlock";
import FormRoomBlock from "./FormRoomBlock";

import TagInput from "../../../TagInput";
import RoomQuota from "../../../RoomQuota";
import InputParam from "SRC_DIR/components/CreateEditDialogParams/InputParam";
import ChangeRoomOwner from "../../../ChangeRoomOwner";
import RoomTypeDropdown from "./RoomTypeDropdown";
import PermanentSettings from "./PermanentSettings";
import { getDisplayedRoomType } from "./displayedRoomType";
import ThirdPartyStorage from "./ThirdPartyStorage";
import TemplateAccess from "./TemplateAccess/TemplateAccess";

const SetRoomParams = ({
  t,
  roomParams,
  setRoomParams,
  setIsOauthWindowOpen,
  setRoomType,
  tagHandler,
  setIsScrollLocked,
  isEdit,
  isDisabled,
  isValidTitle,
  setIsValidTitle,
  isWrongTitle,
  setIsWrongTitle,
  onKeyDown,
  enableThirdParty,
  isDefaultQuotaSetForRoomType,
  folderFormValidation,
  isTemplateSelected,
  disabledChangeRoomType,
  maxImageUploadSize,
  onOwnerChange,
  selection,
  getLogoCoverModel,
  getInfoPanelItemIcon,
  uploadFile,
  clearUploadedFile,
  avatarEditorDialogVisible,
  setAvatarEditorDialogVisible,
  roomLogoCoverDialogVisible,
  currentColorScheme,
  privateRoomsHelpUrl,
  setRoomCoverDialogProps,
  roomCoverDialogProps,
  cover,
  covers,
  setCover,
  isTemplate,
  onOpenAccessSettings,
  createdBy,
  inviteItems,
  setLifetimeDialogVisible,
  hideConfirmRoomLifetime,
  templateIsAvailable,
  fromTemplate,
  infoPanelSelection,
  isRoomAdmin,
  externalDbEnabled,
}) => {
  const [previewIcon, setPreviewIcon] = useState(roomParams.previewIcon);
  const [createNewFolderIsChecked, setCreateNewFolderIsChecked] =
    useState(true);
  const [horizontalOrientation, setHorizontalOrientation] = useState(false);
  const [disableImageRescaling, setDisableImageRescaling] = useState(isEdit);

  const [previewTitle, setPreviewTitle] = useState(
    roomParams.title || selection?.title || infoPanelSelection?.title || "",
  );
  const [createRoomTitle, setCreateRoomTitleTitle] = useState(roomParams.title);

  const originalIconRef = React.useRef({
    icon: roomParams.icon,
    previewIcon: roomParams.previewIcon,
    iconWasUpdated: roomParams.iconWasUpdated,
  });

  const [forceHideRoomTypeDropdown, setForceHideRoomTypeDropdown] =
    useState(false);

  const isVDRRoom =
    roomParams.type === RoomsType.VirtualDataRoom && !isTemplate;

  const isPublicRoom = roomParams.type === RoomsType.PublicRoom && !isTemplate;

  const isFormRoom = roomParams.type === RoomsType.FormRoom && !isTemplate;

  const filesCount = selection
    ? selection.filesCount + selection.foldersCount
    : 0;

  const showLifetimeDialog = !hideConfirmRoomLifetime && filesCount > 0;

  const hasDatabaseConnection = externalDbEnabled;
  const showFormRoomBlock = isFormRoom;

  const checkWidth = () => {
    if (!isMobile()) {
      setHorizontalOrientation(true);
    } else {
      setHorizontalOrientation(false);
    }
  };

  React.useEffect(() => {
    checkWidth();
    window.addEventListener("resize", checkWidth);
    return () => window.removeEventListener("resize", checkWidth);
  }, []);

  React.useEffect(() => {
    if (roomParams.previewIcon !== previewIcon) {
      setRoomParams({
        ...roomParams,
        previewIcon,
      });
    }
  }, [previewIcon, roomParams.previewIcon]);

  const getCoverLogo = () => {
    if (cover) {
      setPreviewIcon(null);
    }

    if (cover && cover.cover) {
      const currentCoverData = covers.filter(
        (item) => item.id === cover.cover,
      )[0].data;
      return { ...cover, data: currentCoverData };
    }
    return null;
  };

  const currentCover = React.useMemo(getCoverLogo, [cover]);

  React.useEffect(() => {
    setRoomCoverDialogProps({
      ...roomCoverDialogProps,
      title: previewTitle,
    });
  }, []);

  const randomColor = React.useMemo(
    () =>
      globalColors.logoColors[
        Math.floor(Math.random() * globalColors.logoColors.length)
      ].replace("#", ""),
    [],
  );

  const currentIcon = useMemo(() => {
    if (roomParams?.logo?.large || roomParams?.logo?.cover) {
      return roomParams?.logo;
    }

    if (selection) {
      return selection.logo?.large || selection.logo?.cover
        ? selection.logo
        : getInfoPanelItemIcon(selection, 96);
    }

    if (infoPanelSelection) {
      return infoPanelSelection.logo?.large || infoPanelSelection.logo?.cover
        ? infoPanelSelection.logo
        : getInfoPanelItemIcon(infoPanelSelection, 96);
    }
  }, [selection, infoPanelSelection, getInfoPanelItemIcon]);

  const onChangeIcon = (icon) => {
    if (!icon.uploadedFile !== disableImageRescaling)
      setDisableImageRescaling(!icon.uploadedFile);

    setRoomParams({ ...roomParams, icon, iconWasUpdated: true });
  };

  const onChangeFile = async (e) => {
    originalIconRef.current = {
      icon: roomParams.icon,
      previewIcon: roomParams.previewIcon,
      iconWasUpdated: roomParams.iconWasUpdated,
    };

    const uploadedFile = await uploadFile(t, e);

    setRoomParams({
      ...roomParams,
      icon: { ...roomParams.icon, uploadedFile },
      iconWasUpdated: true,
    });

    onChangeIcon({ ...roomParams.icon, uploadedFile });
  };

  const onCloseAvatarEditor = () => {
    setPreviewIcon(originalIconRef.current.previewIcon);
    setAvatarEditorDialogVisible(false);

    clearUploadedFile?.();

    setRoomParams({
      ...roomParams,
      icon: originalIconRef.current.icon,
      previewIcon: originalIconRef.current.previewIcon,
      iconWasUpdated: originalIconRef.current.iconWasUpdated,
    });
  };

  const onChangeName = (e) => {
    setIsValidTitle(true);
    let newValue = e.target.value;

    newValue = removeEmojiCharacters(newValue);

    if (newValue.match(folderFormValidation)) {
      setIsWrongTitle(true);
    } else {
      setIsWrongTitle(false);
    }

    if (isEdit) {
      setPreviewTitle(newValue);
    } else {
      setCreateRoomTitleTitle(newValue);
    }

    setRoomCoverDialogProps({
      ...roomCoverDialogProps,
      title: newValue,
    });

    setRoomParams({
      ...roomParams,
      title: newValue,
    });

    if (!cover && !previewIcon && !isEdit && !isTemplate && !fromTemplate) {
      setCover(`#${randomColor}`, "");
    }
  };

  const onSaveAvatar = (image, preview) => {
    setAvatarEditorDialogVisible(false);
    setCover();
    if (preview) setPreviewIcon(preview);
  };

  const onDeleteAvatar = () => {
    if (previewIcon) setPreviewIcon(null);
    else setCover(`#${randomColor}`, "");

    setRoomParams({
      ...roomParams,
      icon: {
        uploadedFile: null,
        tmpFile: "",
        x: 0.5,
        y: 0.5,
        zoom: 1,
      },
      iconWasUpdated: false,
    });
  };

  const onChangeStorageLocation = (storageLocation) =>
    setRoomParams({ ...roomParams, storageLocation });

  const onCreateFolderChange = () => {
    setCreateNewFolderIsChecked(!createNewFolderIsChecked);
    setRoomParams({
      ...roomParams,
      ...{ createAsNewFolder: !createNewFolderIsChecked },
    });
  };

  const hasImage =
    isEdit || isTemplate || fromTemplate
      ? !!(
          roomParams.iconWasUpdated ||
          (roomParams.icon.uploadedFile &&
            (selection?.logo?.original || infoPanelSelection?.logo?.original))
        )
      : false;

  const model = getLogoCoverModel(t, hasImage);

  const isEditRoomModel = model.map((item) =>
    item.key === "create_edit_room_delete"
      ? { ...item, onClick: onDeleteAvatar }
      : item,
  );

  const isEmptyIcon =
    createRoomTitle || cover?.color
      ? false
      : avatarEditorDialogVisible
        ? true
        : previewIcon
          ? false
          : !createRoomTitle;

  const showDefault =
    cover && cover.cover
      ? false
      : (!previewIcon &&
          !roomParams?.logo?.cover &&
          !roomParams?.logo?.large &&
          !selection?.logo?.cover &&
          !selection?.logo?.large &&
          !infoPanelSelection?.logo?.cover &&
          !infoPanelSelection?.logo?.large) ||
        cover?.color;

  // A skill set and a knowledge base are always drawn with their own icons:
  // the dialog shows the icon and offers no logo to upload and no cover to
  // pick.
  const aiRoomIconKind = getAiRoomIconKind({
    isRoom: true,
    roomType: roomParams.type,
  });

  const element =
    aiRoomIconKind ? (
      <SkillIcon
        kind={aiRoomIconKind}
        size={isMobile() && !horizontalOrientation ? 96 : 64}
        className="room-params-icon"
        dataTestId="create_edit_room_icon"
      />
    ) : isEdit || isTemplate || fromTemplate ? (
      <ItemIcon
        id={selection?.id}
        fileExst={selection?.fileExst}
        isRoom
        title={previewTitle}
        className="room-params-icon"
        logo={
          currentCover
            ? { cover: currentCover }
            : avatarEditorDialogVisible
              ? currentIcon
              : previewIcon || currentIcon
        }
        showDefault={showDefault}
        color={
          cover
            ? cover.color
            : (roomParams?.logo?.color ?? selection?.color) ||
              infoPanelSelection.logo?.color
        }
        size={isMobile() && !horizontalOrientation ? "96px" : "64px"}
        radius={isMobile() && !horizontalOrientation ? "18px" : "12px"}
        withEditing
        model={isEditRoomModel}
        onChangeFile={onChangeFile}
        dataTestId="create_edit_room_icon"
      />
    ) : (
      <RoomIcon
        id={selection?.id}
        title={createRoomTitle}
        showDefault={
          cover && cover.cover
            ? false
            : !previewIcon || avatarEditorDialogVisible
        }
        size={isMobile() && !horizontalOrientation ? "96px" : "64px"}
        radius={isMobile() && !horizontalOrientation ? "18px" : "12px"}
        imgClassName="react-svg-icon"
        model={model}
        className="room-params-icon"
        isEmptyIcon={
          !currentCover || roomLogoCoverDialogVisible ? isEmptyIcon : null
        }
        color={cover ? cover.color : randomColor}
        logo={
          currentCover
            ? { cover: currentCover }
            : !avatarEditorDialogVisible && previewIcon
        }
        withEditing={
          (previewIcon && !avatarEditorDialogVisible) ||
          createRoomTitle ||
          (currentCover && !roomLogoCoverDialogVisible) ||
          cover?.color
        }
        onChangeFile={onChangeFile}
        currentColorScheme={currentColorScheme}
        dataTestId="create_edit_room_icon"
      />
    );

  const tagsTitle = isTemplateSelected || isTemplate ? t("Files:RoomTagsLabel") : "";

  const inputTitle =
    isTemplateSelected || isTemplate
      ? `${t("Files:TemplateName")}:`
      : `${t("Common:Label")}:`;

  return (
    <div
      className={`${styles.setRoomParams}${disableImageRescaling ? ` ${styles.disableImageRescaling}` : ""}`}
    >
      {isEdit || disabledChangeRoomType || isTemplateSelected || isTemplate ? (
        <RoomType
          t={t}
          roomType={getDisplayedRoomType(roomParams)}
          type="displayItem"
          isTemplateRoom={selection?.isTemplate || isTemplateSelected}
          helpUrl={
            getDisplayedRoomType(roomParams) === RoomsTypePrivate
              ? privateRoomsHelpUrl
              : undefined
          }
        />
      ) : (
        <RoomTypeDropdown
          t={t}
          currentRoomType={roomParams.type}
          setRoomType={setRoomType}
          setIsScrollLocked={setIsScrollLocked}
          isDisabled={isDisabled}
          forceHideDropdown={forceHideRoomTypeDropdown}
        />
      )}
      {isEdit ? (
        <PermanentSettings
          t={t}
          title={roomParams.title}
          isThirdparty={roomParams.isThirdparty}
          storageLocation={roomParams.storageLocation}
          isDisabled={isDisabled}
        />
      ) : null}

      <div className="logo-name-container">
        {element}
        <InputParam
          id="shared_room-name"
          title={inputTitle}
          placeholder={t("Common:EnterName")}
          value={roomParams.title}
          onChange={onChangeName}
          isDisabled={isDisabled}
          isValidTitle={isValidTitle}
          isWrongTitle={isWrongTitle}
          onFocus={() => setForceHideRoomTypeDropdown(true)}
          onBlur={() => setForceHideRoomTypeDropdown(false)}
          errorMessage={
            isWrongTitle
              ? t("Common:ContainsSpecCharacter")
              : t("Common:RequiredField")
          }
          onKeyDown={onKeyDown}
          isAutoFocussed
          dataTestId="create_edit_room_input"
        />
      </div>

      <TagInput
        t={t}
        title={tagsTitle}
        tagHandler={tagHandler}
        setIsScrollLocked={setIsScrollLocked}
        isDisabled={isDisabled}
        onFocus={() => setForceHideRoomTypeDropdown(true)}
        onBlur={() => setForceHideRoomTypeDropdown(false)}
        dataTestId="create_edit_room_tags_input"
        tooltipLabel={
          isTemplateSelected || isTemplate ? t("Files:RoomTagsTooltip") : ""
        }
        isMobile={isMobile}
      />

      {isTemplate ? (
        <TemplateAccess
          roomOwner={createdBy ?? roomParams.roomOwner}
          inviteItems={inviteItems}
          onOpenAccessSettings={onOpenAccessSettings}
          isAvailable={templateIsAvailable}
        />
      ) : null}

      {isEdit && !isTemplate ? (
        <ChangeRoomOwner
          canChangeOwner={roomParams.canChangeRoomOwner}
          roomOwner={roomParams.roomOwner}
          onOwnerChange={onOwnerChange}
        />
      ) : null}

      {showFormRoomBlock ? (
        <FormRoomBlock
          t={t}
          roomParams={roomParams}
          isDisabled={isDisabled}
          isRoomAdmin={isRoomAdmin}
          setRoomParams={setRoomParams}
          hasDatabaseConnection={hasDatabaseConnection}
        />
      ) : null}

      {isVDRRoom ? (
        <VirtualDataRoomBlock
          t={t}
          showLifetimeDialog={showLifetimeDialog}
          roomParams={roomParams}
          setRoomParams={setRoomParams}
          isEdit={isEdit}
          setLifetimeDialogVisible={setLifetimeDialogVisible}
        />
      ) : null}

      {/* A room of the AI section follows the AI Chat quota setting. */}
      {isDefaultQuotaSetForRoomType(roomParams.type) &&
      !roomParams.storageLocation.providerKey ? (
        <RoomQuota
          setRoomParams={setRoomParams}
          roomParams={roomParams}
          isEdit={isEdit}
          isLoading={isDisabled}
          isTemplate={isTemplate || fromTemplate}
          isFormSpace={roomParams.type === RoomsType.FormRoom}
        />
      ) : null}

      {!isEdit && enableThirdParty && isPublicRoom && !fromTemplate ? (
        <ThirdPartyStorage
          t={t}
          roomTitle={roomParams.title}
          storageLocation={roomParams.storageLocation}
          onChangeStorageLocation={onChangeStorageLocation}
          setIsScrollLocked={setIsScrollLocked}
          setIsOauthWindowOpen={setIsOauthWindowOpen}
          isDisabled={isDisabled}
          createNewFolderIsChecked={createNewFolderIsChecked}
          onCreateFolderChange={onCreateFolderChange}
        />
      ) : null}

      <div>
        {avatarEditorDialogVisible ? (
          <AvatarEditorDialog
            t={t}
            isDisabled={isDisabled}
            image={roomParams.icon}
            setPreview={setPreviewIcon}
            onChangeImage={onChangeIcon}
            onClose={onCloseAvatarEditor}
            onSave={onSaveAvatar}
            onChangeFile={onChangeFile}
            classNameWrapperImageCropper="icon-editor"
            disableImageRescaling={disableImageRescaling}
            visible={roomParams.icon.uploadedFile}
            maxImageSize={maxImageUploadSize}
            dataTestId="create_edit_room_avatar_editor"
          />
        ) : null}
      </div>
    </div>
  );
};

export default inject(
  (
    {
      settingsStore,
      dialogsStore,
      currentQuotaStore,
      filesStore,
      infoPanelStore,
      avatarEditorDialogStore,
      filesSettingsStore,
      authStore,
    },
    { templateItem },
  ) => {
    const { isDefaultQuotaSetForRoomType } = currentQuotaStore;
    const {
      folderFormValidation,
      maxImageUploadSize,
      currentColorScheme,
      externalDbEnabled,
      privateRoomsHelpUrl,
    } = settingsStore;

    const isRoomAdmin = authStore.isRoomAdmin;

    const { bufferSelection } = filesStore;
    const { getInfoPanelItemIcon, infoPanelSelection } = infoPanelStore;

    const {
      uploadFile,
      clearUploadedFile,
      avatarEditorDialogVisible,
      setAvatarEditorDialogVisible,
      image,
    } = avatarEditorDialogStore;

    const {
      setChangeRoomOwnerIsVisible,
      roomLogoCoverDialogVisible,
      getLogoCoverModel,
      setCoverSelection,
      setRoomCoverDialogProps,
      roomCoverDialogProps,
      cover,
      covers,
      setCover,
      setLifetimeDialogVisible,
    } = dialogsStore;

    const { hideConfirmRoomLifetime } = filesSettingsStore;

    const selection =
      bufferSelection != null
        ? bufferSelection
        : infoPanelSelection?.isTemplate
          ? infoPanelSelection
          : templateItem;

    setCoverSelection(selection);

    return {
      isDefaultQuotaSetForRoomType,
      folderFormValidation,
      setChangeRoomOwnerIsVisible,
      maxImageUploadSize,
      bufferSelection,
      getLogoCoverModel,
      selection,
      getInfoPanelItemIcon,
      setCoverSelection,
      uploadFile,
      clearUploadedFile,
      avatarEditorDialogVisible,
      setAvatarEditorDialogVisible,
      setRoomCoverDialogProps,
      roomCoverDialogProps,
      roomLogoCoverDialogVisible,
      currentColorScheme,
      privateRoomsHelpUrl,
      image,
      cover,
      covers,
      setCover,
      setLifetimeDialogVisible,
      hideConfirmRoomLifetime,
      infoPanelSelection,
      isRoomAdmin,
      externalDbEnabled,
    };
  },
)(
  observer(
    withTranslation([
      "CreateEditRoomDialog",
      "Translations",
      "Common",
    ])(withLoader(SetRoomParams)(<SetRoomParamsLoader />)),
  ),
);
