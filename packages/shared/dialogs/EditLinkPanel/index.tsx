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

import { useTranslation } from "react-i18next";
import React, {
  useState,
  useEffect,
  useMemo,
  useRef,
  FC,
  useCallback,
  useImperativeHandle,
  useDeferredValue,
} from "react";

import { Portal } from "@onlyoffice/apps-ui-kit/components/portal";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";

import FillFormsReactSvgUrl from "PUBLIC_DIR/images/form.fill.rect.svg?url";

import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { useEventListener } from "@onlyoffice/apps-ui-kit/hooks/useEventListener";
import {
  ModalDialog,
  ModalDialogType,
} from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import {
  getLinkAccessRightOptions,
  getRoomLinkAccessOptions,
  getAccessTypeOptions,
  copyShareLink,
} from "../../components/share/Share.helpers";

import {
  isFile,
  isFolder,
  isFolderOrRoom,
  isRoom,
} from "../../utils/typeGuards";
import { parseToDateTime } from "@onlyoffice/apps-ui-kit/utils/date";

import { ShareLinkService } from "../../services/share-link.service";
import {
  createPrivateItemLink,
  PrivateLinkNotSavedError,
  isPrivateLinkReady,
  editPrivateItemLink,
  getPrivateLinkNeed,
} from "../../services/private-room/private-links";
import type { TFileLink } from "../../api/files/types";
import type { TError } from "../../utils/axiosClient";
import type { TOption } from "@onlyoffice/apps-ui-kit/components/combobox";

import UnsavedChangesDialog from "../unsaved-changes-dialog";

import {
  DeviceType,
  FolderType,
  RoomsType,
  ShareAccessRights,
} from "../../enums";
import styles from "./EditLinkPanel.module.scss";

import LinkBlock from "./LinkBlock";
import ToggleBlock from "./ToggleBlock";
import PasswordAccessBlock from "./PasswordAccessBlock";
import LimitTimeBlock from "./LimitTimeBlock";
import { RoleLinkBlock } from "./RoleLinkBlock";
import { AccessSelectorBlock } from "./AccessSelectorBlock";

import type {
  AccessOptionType,
  EditLinkPanelProps,
  ShareOptionType,
  EditLinkPanelRef,
} from "./EditLinkPanel.types";
import { useUnsavedChanges } from "../../hooks/useUnsavedChanges";

const EditLinkPanel: FC<EditLinkPanelProps> = ({
  ref,
  link,
  item,
  language,

  visible,
  setIsVisible,

  setExternalLink,
  setLinkParams,

  currentDeviceType,
  passwordSettings,
  getPortalPasswordSettings,
  updateLink,
  searchParams,
  setSearchParams,
  withBackButton = false,
  isExternalShareRestricted = false,
  privateLinkUserId,
}) => {
  const { t } = useTranslation("Common");

  // A link of a private item: it reads only, its download cannot be
  // forbidden, and its password never leaves the browser, so the password of
  // a link that exists is neither shown nor changed here.
  // Spec: private-rooms/room-membership, "External link of a private item keeps the link model of the portal"
  const isPrivateLink = privateLinkUserId !== undefined;
  const isNewPrivateLink = isPrivateLink && !link?.sharedTo?.id;
  // A link to a folder or a room always carries a password.
  const isPasswordRequired = isNewPrivateLink && !isFile(item);

  const accessLink = link?.access;
  const isLocked = !!link?.sharedTo?.password;
  const password = link?.sharedTo?.password ?? "";
  const date = link?.sharedTo?.expirationDate ?? null;
  const isDenyDownload = link?.sharedTo?.denyDownload ?? false;
  const isPrimaryLink = link?.sharedTo?.primary ?? false;

  const { isPublic, isFormRoom } = useMemo(() => {
    if (!isRoom(item))
      return {
        isPublic: false,
        isFormRoom: false,
      };

    return {
      isPublic: item.roomType === RoomsType.PublicRoom,
      isFormRoom: item.roomType === RoomsType.FormRoom,
    };
  }, [item]);

  const accessOptions = useMemo(() => {
    if (isFolderOrRoom(item))
      return getRoomLinkAccessOptions(
        t,
        accessLink,
        item.availableShareRights,
        isPrimaryLink,
      );

    return getLinkAccessRightOptions(
      t,
      accessLink,
      item.availableShareRights,
      isPrimaryLink,
    );
  }, [t, item, accessLink, isPrimaryLink]);

  const linkAccessOptions = useMemo(() => {
    const options = getAccessTypeOptions(t, false);
    if (!isExternalShareRestricted) return options;
    return options.map((opt) =>
      !opt.internal
        ? {
            ...opt,
            disabled: true,
            tooltip: t("Common:ExternalLinksDisabledByAdmin"),
          }
        : opt,
    );
  }, [t, isExternalShareRestricted]);
  const [unsavedChangesDialogVisible, setUnsavedChangesDialog] =
    useState(false);

  const [selectedLinkAccess, setSelectedLinkAccess] = useState(() => {
    return (
      linkAccessOptions.find(
        (option) => option.internal === link?.sharedTo.internal,
      ) ?? linkAccessOptions[0]
    );
  });

  const [linkTitle, setLinkTitle] = useState(link?.sharedTo.title ?? "");

  const deferredLinkTitle = useDeferredValue(linkTitle);

  const [selectedAccessOption, setSelectedAccessOption] = useState(() => {
    if (isFormRoom) {
      return {
        key: "form-filling",
        label: "",
        access: ShareAccessRights.FormFilling,
        icon: FillFormsReactSvgUrl,
      };
    }

    // Always the link's own access: getLinkAccessRightOptions appends it as a
    // disabled option when it is not available any more, so the panel never
    // replaces the access with an unrelated one behind the user's back.
    return accessOptions.selectedOption;
  });

  const [isLoading, setIsLoading] = useState(false);
  // A ref, not the state: two Enter presses of one render both read the state as it was.
  const isSaving = useRef(false);
  // The files of a folder or a room wrapped for a new link so far.
  const [wrapProgress, setWrapProgress] = useState<{
    processed: number;
    total: number;
  } | null>(null);
  const [passwordValue, setPasswordValue] = useState(password);
  const [expirationDate, setExpirationDate] = useState(date);

  const [isExpired, setIsExpired] = useState(() =>
    expirationDate
      ? new Date(expirationDate).getTime() <= new Date().getTime()
      : false,
  );

  const [isPasswordValid, setIsPasswordValid] = useState(true);
  const [isPasswordErrorShow, setIsPasswordErrorShow] = useState(false);

  const [isSameDate, setIsSameDate] = useState(false);

  const [passwordAccessIsChecked, setPasswordAccessIsChecked] = useState(
    isLocked || isPasswordRequired,
  );

  const [denyDownload, setDenyDownload] = useState(isDenyDownload);

  const initData = useMemo(() => {
    return {
      passwordValue: password,
      passwordAccessIsChecked: isLocked,
      denyDownload: isDenyDownload,
      accessLink: accessLink ?? ShareAccessRights.ReadOnly,
      internal: link?.sharedTo?.internal ?? false,
      linkTitle: link?.sharedTo?.title ?? "",
    };
  }, [password, isLocked, isDenyDownload, accessLink, link]);

  const currentDate = useMemo(() => {
    return {
      passwordValue,
      passwordAccessIsChecked,
      denyDownload,
      accessLink: selectedAccessOption.access,
      internal: selectedLinkAccess.internal,
      linkTitle: deferredLinkTitle.trim(),
    };
  }, [
    passwordValue,
    passwordAccessIsChecked,
    denyDownload,
    selectedAccessOption.access,
    selectedLinkAccess.internal,
    deferredLinkTitle.trim(),
  ]);

  const hasChanges = useUnsavedChanges(initData, currentDate) || !isSameDate;

  const onPasswordAccessChange = () => {
    if (isPasswordRequired) return;
    setPasswordAccessIsChecked(!passwordAccessIsChecked);
  };

  const onDenyDownloadChange = () => setDenyDownload(!denyDownload);

  const onClose = useCallback(() => {
    setIsVisible(false);
  }, [setIsVisible]);

  const onClosePanel = (e?: React.MouseEvent) => {
    const checkChanges = !e;

    if (checkChanges && hasChanges) {
      setUnsavedChangesDialog(true);
      return;
    }

    onClose();
  };

  const handleSelectLinkAccess = (option: TOption) => {
    setSelectedLinkAccess(option as ShareOptionType);
  };

  const validateInputs = useCallback(() => {
    const errors = [];

    if (
      passwordAccessIsChecked &&
      (!passwordValue.trim() || !isPasswordValid)
    ) {
      errors.push("password");
    }

    if (
      expirationDate &&
      new Date(expirationDate).getTime() <= new Date().getTime()
    ) {
      errors.push("expiration");
    }

    // Spec: private-rooms/room-membership, "A link without a password is limited to one file to view"
    if (
      isPrivateLink &&
      !(isNewPrivateLink ? passwordAccessIsChecked : link?.sharedTo?.passwordRequired) &&
      getPrivateLinkNeed(item, { expirationDate }) === "end-date" &&
      !errors.includes("expiration")
    ) {
      errors.push("end-date");
    }

    return errors;
  }, [
    passwordAccessIsChecked,
    passwordValue,
    isPasswordValid,
    expirationDate,
    isPrivateLink,
    isNewPrivateLink,
    link,
    item,
  ]);

  const handleValidationErrors = (errors: string[]) => {
    if (errors.includes("password")) {
      setIsPasswordValid(false);
      setIsPasswordErrorShow(true);
    }
    if (errors.includes("expiration")) {
      setIsExpired(true);
    }
    if (errors.includes("end-date")) {
      toastr.warning(t("Common:PrivateLinkNeedsEndDate"));
    }
  };

  const buildUpdatedLink = useCallback(() => {
    const externalLink = link ?? { access: 2, sharedTo: {} };

    const updatedLink: TFileLink = {
      ...externalLink,
      access: selectedAccessOption.access,
      sharedTo: {
        ...externalLink.sharedTo,
        password: passwordAccessIsChecked ? passwordValue : undefined,
        denyDownload,
        internal: selectedLinkAccess.internal,
        ...(!isSameDate && { expirationDate }),
        title: deferredLinkTitle,
      },
    };

    return updatedLink;
  }, [
    link,
    selectedAccessOption.access,
    passwordAccessIsChecked,
    passwordValue,
    denyDownload,
    selectedLinkAccess.internal,
    isSameDate,
    expirationDate,
    deferredLinkTitle,
  ]);

  const executeApiCall = useCallback(
    async (updatedLink: TFileLink) => {
      if (isNewPrivateLink) {
        const made = await createPrivateItemLink(item, privateLinkUserId!, {
          password: updatedLink.sharedTo.password,
          title: updatedLink.sharedTo.title || undefined,
          expirationDate: updatedLink.sharedTo.expirationDate ?? null,
          internal: updatedLink.sharedTo.internal,
          primary: updatedLink.sharedTo.primary,
          onProgress: (processed, total) =>
            setWrapProgress(total > 1 ? { processed, total } : null),
        }).finally(() => setWrapProgress(null));

        // The unlock was dismissed: the panel stays, with what was entered.
        if (!made) return null;

        updateLink?.(made.link);
        // Spec: private-rooms/room-membership, "A link to a folder or a room is ready when every file has its key"
        if (isPrivateLinkReady(made.link)) {
          copyShareLink(
            item,
            {
              ...made.link,
              sharedTo: { ...made.link.sharedTo, shareLink: made.address },
            },
            t,
          );
        } else {
          toastr.warning(t("Common:PrivateLinkNotReady"));
        }
        return made.link;
      }

      if (isPrivateLink) {
        const response = await editPrivateItemLink(item, updatedLink);
        updateLink?.(response);
        return response;
      }

      const response = await ShareLinkService.editLink(item, updatedLink);

      setLinkParams({ link: response, item });

      if (isRoom(item)) {
        setExternalLink?.(response);
        copyShareLink(item, response, t);
      } else {
        updateLink?.(response);
      }

      return response;
    },
    [
      t,
      item,
      updateLink,
      setLinkParams,
      setExternalLink,
      isPrivateLink,
      isNewPrivateLink,
      privateLinkUserId,
    ],
  );

  const handleApiError = (err: TError) => {
    const error =
      err instanceof PrivateLinkNotSavedError
        ? t("Common:PrivateLinkNotSaved")
        : (err?.response?.data?.error?.message ?? err?.message);
    toastr.error(error);
  };

  const onSave = useCallback(async () => {
    if (isSaving.current) return;

    const validationErrors = validateInputs();
    if (validationErrors.length > 0) {
      handleValidationErrors(validationErrors);
      return;
    }

    isSaving.current = true;
    setIsLoading(true);

    try {
      const updatedLink = buildUpdatedLink();

      if (!(await executeApiCall(updatedLink))) return;

      onClose();
    } catch (err) {
      // Keep the panel open on failure: the edited values survive and the user
      // can react to the error, for example pick a role that is still
      // available when the current one has been revoked.
      handleApiError(err as TError);
    } finally {
      isSaving.current = false;
      setIsLoading(false);
    }
  }, [validateInputs, buildUpdatedLink, executeApiCall, onClose]);

  useEffect(() => {
    const isSameDateCheck =
      date || expirationDate
        ? parseToDateTime(date)?.toMillis() ===
          parseToDateTime(expirationDate)?.toMillis()
        : true;
    setIsSameDate(isSameDateCheck);
  }, [date, expirationDate]);

  // Enter saves as it submits a form: from a text field, or with nothing in
  // particular focused. A control that acts on Enter itself (a calendar day,
  // a list option, a toggle, a button) keeps it -- picking a date with Enter
  // used to save the panel before the date was set.
  useEventListener("keydown", (e: KeyboardEvent) => {
    if (e.key !== "Enter" || unsavedChangesDialogVisible || e.defaultPrevented)
      return;

    const { target } = e;
    const fromTextField =
      target instanceof HTMLInputElement &&
      !["checkbox", "radio", "button", "submit", "reset"].includes(
        target.type,
      );
    const fromNothing =
      target === document.body ||
      (target instanceof HTMLElement &&
        target.getAttribute("role") === "dialog");

    if (fromTextField || fromNothing) onSave();
  });

  const getPasswordSettings = useCallback(async () => {
    setIsLoading(true);
    await getPortalPasswordSettings();
    setIsLoading(false);
  }, [getPortalPasswordSettings]);

  const getExpiredLinkText = () => {
    if (!link?.canEditExpirationDate) {
      const isParentFormRoom =
        !isRoom(item) && item.parentRoomType === FolderType.FormRoom;

      const isParentPublicRoom =
        !isRoom(item) && item.parentRoomType === FolderType.PublicRoom;

      if (isFormRoom || isParentFormRoom)
        return t("Common:LimitTimeBlockFormRoomDescription");
      if (isPublic || isParentPublicRoom)
        return t("Common:LimitTimeBlockPublicRoomDescription");

      return "";
    }

    if (isExpired) {
      return t("Common:LinkLifetimeExpired");
    }

    return expirationDate
      ? `${t("Common:LinkValidUntil")}:`
      : t("Common:ChooseExpirationDate");
  };

  const getDisableDownloadText = () => {
    if (isRoom(item)) {
      return t("Common:PreventDownloadFilesAndFolders");
    }

    if (isFile(item)) {
      return t("Common:PreventDownloadFile");
    }

    if (isFolder(item)) {
      return t("Common:PreventDownloadFolder");
    }

    return t("Common:PreventDownloadFilesAndFolders");
  };

  useEffect(() => {
    if (!passwordSettings) {
      getPasswordSettings();
    }
  }, [passwordSettings, getPasswordSettings]);

  const handleSelectAccessOption = (option: TOption) => {
    // Ensure the option has the required properties for AccessOptionType
    if ("access" in option && typeof option.access !== "undefined") {
      setSelectedAccessOption(option as AccessOptionType);
    }
  };

  const onCloseUnsavedChangesDialog = () => {
    setUnsavedChangesDialog(false);
  };

  const expiredLinkText = getExpiredLinkText();

  const isPrimary = link?.sharedTo?.primary;

  // A new link of a private item may go without a title: the server names it.
  const isValidLinkTitle = isNewPrivateLink || !!deferredLinkTitle.trim();

  // The link carries a role that is not among the available rights any more, so
  // the server would reject any save - even a password-only one. Require the
  // user to pick a role that is still available instead of failing the request.
  const isRevokedAccess =
    !isPrivateLink &&
    "disabled" in selectedAccessOption &&
    !!selectedAccessOption.disabled;

  const isDisabledSaveButton =
    (!hasChanges && !isNewPrivateLink) ||
    isLoading ||
    isExpired ||
    !isValidLinkTitle ||
    isRevokedAccess;

  const canChangeLifetime = isNewPrivateLink || link?.canEditExpirationDate;

  const disabledDenyDownload = link?.canEditDenyDownload === false;
  const canEditInternal = link?.canEditInternal;

  useImperativeHandle(
    ref,
    () => ({
      hasChanges: () => hasChanges,
      openChangesDialog: () => setUnsavedChangesDialog(true),
    }),
    [hasChanges, setUnsavedChangesDialog],
  );

  const editLinkPanelComponent = (
    <>
      <UnsavedChangesDialog
        visible={unsavedChangesDialogVisible}
        onClose={onCloseUnsavedChangesDialog}
        onCancel={onCloseUnsavedChangesDialog}
        onConfirm={() => {
          onCloseUnsavedChangesDialog();
          onClose();
        }}
        confirmLabel={t("Common:CloseButton")}
      />

      <ModalDialog
        isLarge
        zIndex={310}
        withBodyScroll
        withoutPadding
        visible={visible}
        onClose={onClosePanel}
        onBackClick={onClosePanel}
        isBackButton={withBackButton}
        displayType={ModalDialogType.aside}
        dataTestId="edit_link_panel_modal"
      >
        <ModalDialog.Header>
          {isNewPrivateLink
            ? t("Common:RoomCreateNewLink")
            : isPrimary
            ? t("Common:EditSharedLink")
            : isPublic || isFormRoom
              ? t("Common:EditAdditionalLink")
              : t("Common:EditLink")}
        </ModalDialog.Header>
        <ModalDialog.Body>
          <div className={`${styles.editLinkBodyContent} edit-link_body`}>
            {isPrivateLink ? (
              <div className={styles.linkBlock}>
                <Text
                  className={styles.toggleDescription}
                  fontSize="12px"
                  fontWeight={400}
                  dataTestId="edit_link_panel_private_key_notice"
                >
                  {t("Common:PrivateLinkCarriesKey")}
                </Text>
              </div>
            ) : null}
            {/* A revoked access is worth showing even when it is the only
                option left: the block carries the warning that explains why
                the save button stays disabled. */}
            {!isPrivateLink &&
            (accessOptions.options.length > 1 || isRevokedAccess) ? (
              <RoleLinkBlock
                t={t}
                accessOptions={accessOptions.options}
                selectedOption={selectedAccessOption}
                currentDeviceType={currentDeviceType}
                onSelect={handleSelectAccessOption}
                warningText={
                  isRevokedAccess
                    ? t("Common:RoleForLinkNotAvailable")
                    : undefined
                }
              />
            ) : null}
            <LinkBlock
              t={t}
              isLoading={isLoading}
              linkNameValue={linkTitle}
              setLinkNameValue={setLinkTitle}
            />
            {canEditInternal ? (
              <AccessSelectorBlock
                options={linkAccessOptions}
                selectedOption={selectedLinkAccess}
                onSelect={handleSelectLinkAccess}
              />
            ) : null}
            {isPrivateLink && !isNewPrivateLink ? (
              // Spec: private-rooms/room-membership, "Password of a link is neither shown nor changed"
              <ToggleBlock
                withToggle={false}
                headerText={t("Common:PasswordAccess")}
                bodyText={t("Common:PrivateLinkPasswordFixed")}
                dataTestId="edit_link_panel_password_fixed"
              />
            ) : (
              <PasswordAccessBlock
                t={t}
                isLoading={isLoading}
                headerText={t("Common:PasswordAccess")}
                bodyText={t("Common:PasswordLink")}
                isChecked={passwordAccessIsChecked}
                isPasswordValid={isPasswordValid}
                passwordValue={passwordValue}
                setPasswordValue={setPasswordValue}
                setIsPasswordValid={setIsPasswordValid}
                onChange={onPasswordAccessChange}
                // Spec: private-rooms/room-membership, "The password switch of a link that must have a password is disabled"
                isToggleDisabled={isPasswordRequired}
                passwordSettings={passwordSettings}
                isPasswordErrorShow={isPasswordErrorShow}
                setIsPasswordErrorShow={setIsPasswordErrorShow}
              />
            )}
            {!isFormRoom && !isPrivateLink ? (
              <ToggleBlock
                isLoading={isLoading}
                headerText={t("Common:DisableDownload")}
                bodyText={getDisableDownloadText()}
                isChecked={denyDownload || disabledDenyDownload}
                onChange={onDenyDownloadChange}
                isDisabled={disabledDenyDownload}
                tooltipContent={t("Common:RestrictionDownloadCopyRoom")}
                dataTestId="edit_link_panel_deny_download_toggle"
              />
            ) : null}

            <LimitTimeBlock
              language={language}
              isExpired={isExpired}
              isLoading={isLoading}
              bodyText={expiredLinkText}
              setIsExpired={setIsExpired}
              expirationDate={expirationDate}
              setExpirationDate={setExpirationDate}
              canChangeLifetime={canChangeLifetime}
              headerText={t("Common:LimitByTimePeriod")}
            />
          </div>
        </ModalDialog.Body>
        <ModalDialog.Footer>
          {wrapProgress ? (
            <div
              className={styles.wrapProgress}
              data-testid="edit_link_panel_wrap_progress"
              role="status"
            >
              {t("Common:PrivateLinkPreparing", wrapProgress)}
            </div>
          ) : null}
          <Button
            scale
            primary
            onClick={onSave}
            size={ButtonSize.normal}
            label={t("Common:SaveButton")}
            isDisabled={isDisabledSaveButton}
            testId="edit_link_panel_save_button"
          />
          <Button
            scale
            onClick={onClose}
            isDisabled={isLoading}
            size={ButtonSize.normal}
            label={t("Common:CancelButton")}
            testId="edit_link_panel_cancel_button"
          />
        </ModalDialog.Footer>
      </ModalDialog>
    </>
  );

  const renderPortal = () => {
    const rootElement = document.getElementById("root");

    return (
      <Portal
        element={editLinkPanelComponent}
        appendTo={rootElement}
        visible={visible}
      />
    );
  };

  return currentDeviceType === DeviceType.mobile
    ? renderPortal()
    : editLinkPanelComponent;
};

export default EditLinkPanel;

export type { EditLinkPanelRef };
