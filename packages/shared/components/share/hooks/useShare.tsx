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

import axios, { AxiosError } from "axios";
import type { DateTime } from "luxon";

import { now, addToDate, toISOString } from "@onlyoffice/apps-ui-kit/utils/date";
import { useTranslation } from "react-i18next";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import LinksToViewingIconUrl from "PUBLIC_DIR/images/links-to-viewing.react.svg?url";

import SettingsReactSvgUrl from "PUBLIC_DIR/images/icons/16/catalog.settings.react.svg?url";
import CopyToReactSvgUrl from "PUBLIC_DIR/images/copyTo.react.svg?url";
import TrashReactSvgUrl from "PUBLIC_DIR/images/icons/16/trash.react.svg?url";
import CodeReactSvgUrl from "PUBLIC_DIR/images/code.react.svg?url";
import OutlineReactSvgUrl from "PUBLIC_DIR/images/outline-true.react.svg?url";

import { isDesktop } from "../../../utils";
import { AnalyticsEvents, FolderType, ShareAccessRights } from "../../../enums";
import type { TFileLink } from "../../../api/files/types";
import { ShareLinkService } from "../../../services/share-link.service";
import {
  PRIVATE_ITEM_LINKS_LIMIT,
  PRIVATE_LINK_RIGHTS,
  createPrivateItemLink,
  PrivateLinkNotSavedError,
  canReadPrivateLinkAddress,
  isPrivateLinkReady,
  readPrivateLinkAddress,
  refreshPrivateLinksReadiness,
  shareLinkSecretsWithManagers,
  editPrivateItemLink,
  revokePrivateItemLink,
} from "../../../services/private-room/private-links";
import { getExternalFolderLinks, getExternalLinks } from "../../../api/files";

import { TOption } from "@onlyoffice/apps-ui-kit/components/combobox";
import { TData, toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { IconButton } from "@onlyoffice/apps-ui-kit/components/icon-button";
import { Tooltip } from "@onlyoffice/apps-ui-kit/components/tooltip";

import LinkRow from "../sub-components/LinkRow";
import ShareHeader from "../sub-components/ShareHeader";
import { CreateButton } from "../sub-components/CreateButton";
import { RevokePrivateLinkDialog } from "../sub-components/RevokePrivateLinkDialog";

import styles from "../Share.module.scss";
import { copyShareLink, evenPrimaryLink } from "../Share.helpers";
import type { AccessItem, TLink, UseShareProps } from "../Share.types";

export const useShare = ({
  setView,
  setIsLoading,
  fileLinkProps,
  onlyOneLink,
  shareChanged,
  infoPanelSelection,
  onOpenPanel,
  setLinkParams,
  setShareChanged,
  setIsScrollLocked,
  setEditLinkPanelIsVisible,
  setEmbeddingPanelData,
  hideLinkTypeSelector,
  isExternalShareRestricted,
  blockExistingLinksOnRestrict,
  defaultShareLinkInternal,
  privateLinks,
  selfId,
}: UseShareProps) => {
  const isFolder = infoPanelSelection.isFolder;

  const { t } = useTranslation(["Common"]);
  const [fileLinks, setFileLinks] = useState<TLink[]>(fileLinkProps ?? []);

  const [loadingLinks, setLoadingLinks] = useState<(string | number)[]>([]);

  const mountedRef = useRef(true);

  // Counts the reads of the links: only the answer of the latest is applied.
  const linksRequest = useRef(0);
  const isInit = useRef(!!fileLinkProps);

  const [isLoadedAddLinks, setIsLoadedAddLinks] = useState(true);
  // Set while the link the create row asked for is on its way: the row that
  // shows it takes the focus the create row held, which goes away with it.
  const [focusCreatedLink, setFocusCreatedLink] = useState(false);
  // An entry of a private room reports no right to share: who manages the
  // room's links is decided by the room (`canManagePrivateLinks`).
  const hideSharePanel = !infoPanelSelection?.canShare && !privateLinks;

  const [linkToRevoke, setLinkToRevoke] = useState<TFileLink | null>(null);

  const showError = (error: unknown) => {
    console.error(error);
    const message =
      (error as AxiosError<{ error?: { message?: string } }>)?.response?.data
        ?.error?.message ?? (error as { message?: string })?.message;
    toastr.error((message ?? error) as TData);
  };

  const copyPrivateLink = async (link: TFileLink) => {
    // Spec: private-rooms/room-membership, "A link to a folder or a room is ready when every file has its key"
    if (!isPrivateLinkReady(link)) {
      toastr.warning(t("Common:PrivateLinkNotReady"));
      return;
    }

    const address = await readPrivateLinkAddress(
      infoPanelSelection,
      link,
      selfId ?? "",
    ).catch(() => {
      toastr.error(t("Common:PrivateLinkAddressUnavailable"));
      return null;
    });
    if (!address) return;

    await copyShareLink(
      infoPanelSelection,
      { ...link, sharedTo: { ...link.sharedTo, shareLink: address } },
      t,
    );
  };

  // The panel stays mounted as the selection changes: a link asked for the
  // item before must not take the focus in the links of the next one.
  // A folder and a file can share an id: the kind is part of the item.
  useEffect(() => {
    setFocusCreatedLink(false);
  }, [infoPanelSelection?.id, infoPanelSelection?.isFolder]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Spec: private-rooms/room-membership, "The links shown belong to the selected item"
  const fetchLinks = useCallback(async () => {
    if (hideSharePanel) return;

    linksRequest.current += 1;
    const request = linksRequest.current;
    const isLatest = () => request === linksRequest.current;

    const getExternalLinksMethod = isFolder
      ? getExternalFolderLinks
      : getExternalLinks;

    let res: Awaited<ReturnType<typeof getExternalLinksMethod>>;
    try {
      res = await getExternalLinksMethod(infoPanelSelection.id);
      if (privateLinks && isLatest()) {
        await refreshPrivateLinksReadiness(infoPanelSelection, res.items);
      }
    } catch (error) {
      if (isLatest()) {
        setIsLoading(false);
        toastr.error(error as TData);
      }
      return;
    }
    if (!isLatest()) return;

    setFileLinks(res.items);
    setIsLoading(false);
    isInit.current = false;

    // Spec: private-rooms/encryption-core, "The secret of a link is wrapped for those who manage links"
    if (privateLinks) {
      void shareLinkSecretsWithManagers(
        infoPanelSelection,
        res.items,
        selfId ?? "",
      );
    }
  }, [
    infoPanelSelection?.id,
    hideSharePanel,
    isFolder,
    setIsLoading,
    privateLinks,
    selfId,
  ]);

  useEffect(() => {
    if (hideSharePanel) {
      setView?.("info_details");

      return;
    }

    if (!fileLinkProps) fetchLinks();
  }, [fetchLinks, hideSharePanel, fileLinkProps, setView]);

  useEffect(() => {
    if (shareChanged) {
      fetchLinks();
      setShareChanged?.(false);
    }
  }, [fetchLinks, setShareChanged, shareChanged]);

  useEffect(() => {
    if (fileLinkProps) setFileLinks(fileLinkProps);
  }, [fileLinkProps]);

  const addLoaderLink = () => {
    const link = { key: "loader", isLoaded: true };
    setFileLinks([...fileLinks, ...[link]]);
  };

  /**
   * Spec: private-rooms/room-membership, "External link of a private item keeps the link model of the portal"
   * and "A link without a password is limited to one file to view"
   */
  const addPrivateLink = async () => {
    const primary = !evenPrimaryLink(fileLinks as TFileLink[]);

    // A link to a folder needs a password, which the settings of the link
    // ask for before it is made.
    if (isFolder) {
      setEditLinkPanelIsVisible(true);
      setLinkParams({
        link: { sharedTo: { primary } } as TFileLink,
        item: infoPanelSelection,
        privateLinkUserId: selfId,
        updateLink: (newLink: TFileLink) => {
          if (mountedRef.current) setFileLinks((links) => [...links, newLink]);
        },
      });
      return false;
    }

    addLoaderLink();
    const dropLoader = () =>
      setFileLinks((links) =>
        links.filter((link) => !("isLoaded" in link && link.isLoaded)),
      );

    try {
      const made = await createPrivateItemLink(
        infoPanelSelection,
        selfId ?? "",
        { primary },
      );

      if (!made) {
        dropLoader();
        return false;
      }

      setFileLinks((links) =>
        links.map((link) =>
          "isLoaded" in link && link.isLoaded ? made.link : link,
        ),
      );
      await copyPrivateLink(made.link);
      return true;
    } catch (error) {
      dropLoader();
      if (error instanceof PrivateLinkNotSavedError) {
        toastr.error(t("Common:PrivateLinkNotSaved"));
      } else {
        showError(error);
      }
      return false;
    }
  };

  const addGeneralLink = async () => {
    if (privateLinks) return addPrivateLink();

    try {
      addLoaderLink();

      const link = await ShareLinkService.getPrimaryLink(
        infoPanelSelection,
        defaultShareLinkInternal,
      );

      if (link) {
        setFileLinks((links) => {
          const newLinks: TLink[] = [...links];

          const idx = newLinks.findIndex((l) => "isLoaded" in l && l.isLoaded);

          if (idx !== -1) newLinks[idx] = { ...link };

          return newLinks;
        });
        copyShareLink(infoPanelSelection, link, t);
        return true;
      }
      setFileLinks([]);
    } catch (error) {
      console.error(error);
      setFileLinks([]);
      if (axios.isAxiosError(error)) {
        const errorData = error as AxiosError<{ error: { message: string } }>;

        if (errorData?.response?.data?.error?.message) {
          toastr.error(errorData?.response?.data?.error?.message);
          return false;
        }
      }

      const message = (error as { message: string }).message
        ? ((error as { message: string }).message as TData)
        : (error as string);
      toastr.error(message);
    }
    return false;
  };

  const createFromRow = async () => {
    setFocusCreatedLink(true);
    if (!(await addGeneralLink())) setFocusCreatedLink(false);
  };

  const addAdditionalLinks = async () => {
    if (!isLoadedAddLinks) return;

    if (privateLinks) {
      setIsLoadedAddLinks(false);
      await addPrivateLink();
      setIsLoadedAddLinks(true);
      return;
    }

    setIsLoadedAddLinks(false);

    addLoaderLink();

    try {
      const newLink = await ShareLinkService.addExternalLink(
        infoPanelSelection,
        defaultShareLinkInternal,
      );

      setFileLinks((links) => {
        const newLinks: TLink[] = [...links];

        const idx = newLinks.findIndex((l) => "isLoaded" in l && l.isLoaded);

        if (idx !== -1) newLinks[idx] = { ...newLink };

        return newLinks;
      });
    } catch (error) {
      console.error(error);
      setFileLinks((links) => {
        return links.filter((link) => !("isLoaded" in link && link.isLoaded));
      });

      if (axios.isAxiosError(error)) {
        const errorData = error as AxiosError<{ error: { message: string } }>;

        if (errorData?.response?.data?.error?.message) {
          return toastr.error(errorData?.response?.data?.error?.message);
        }
      }

      const message = (error as { message: string }).message
        ? ((error as { message: string }).message as TData)
        : (error as string);

      toastr.error(message);
    } finally {
      setIsLoadedAddLinks(true);
    }
  };

  const updateLink = (oldLink: TFileLink, newLink: TFileLink) => {
    const newArr = fileLinks.map((item) => {
      if ("sharedTo" in item && item.sharedTo.id === newLink.sharedTo.id) {
        return newLink || null;
      }
      return item;
    });
    setFileLinks(newArr);

    const newLoadingLinks = loadingLinks.filter(
      (item) => item !== oldLink.sharedTo.id,
    );
    setLoadingLinks(newLoadingLinks);
  };

  const deleteLink = (id: string | number) => {
    const newArr = fileLinks.filter(
      (item) => "sharedTo" in item && item.sharedTo.id !== id,
    );
    setFileLinks(newArr);
  };

  const editPrivateLink = async (link: TFileLink, changed: TFileLink) => {
    try {
      setLoadingLinks((val) => [...val, link.sharedTo.id]);
      updateLink(link, await editPrivateItemLink(infoPanelSelection, changed));
    } catch (error) {
      setLoadingLinks((val) => val.filter((id) => id !== link.sharedTo.id));
      showError(error);
    }
  };

  const revokePrivateLink = async () => {
    if (!linkToRevoke) return;

    try {
      await revokePrivateItemLink(infoPanelSelection, linkToRevoke);
      deleteLink(linkToRevoke.sharedTo.id);
      toastr.success(t("Common:LinkRemoved"));
    } catch (error) {
      showError(error);
    } finally {
      setLinkToRevoke(null);
    }
  };

  const changeShareOption = async (item: TOption, link: TFileLink) => {
    if (privateLinks) {
      await editPrivateLink(link, {
        ...link,
        sharedTo: { ...link.sharedTo, internal: item.internal || false },
      });
      return;
    }

    if (link.sharedTo.isExpired) {
      link.sharedTo.expirationDate =
        addToDate(now(), 7, "days")?.toISO() ?? null;
    }

    try {
      setLoadingLinks((val) => [...val, link.sharedTo.id]);

      const res = await ShareLinkService.editLink(infoPanelSelection, {
        ...link,
        sharedTo: {
          ...link.sharedTo,
          internal: item.internal || false,
        },
      });

      updateLink(link, res);
      copyShareLink(infoPanelSelection, res, t);
    } catch (e) {
      toastr.error(e as TData);
    }
  };

  const changeAccessOption = async (item: AccessItem, link: TFileLink) => {
    const updateAccessLink = async () => {
      setLoadingLinks([...loadingLinks, link.sharedTo.id]);

      if (link.sharedTo.isExpired) {
        link.sharedTo.expirationDate =
          addToDate(now(), 7, "days")?.toISO() ?? null;
      }

      try {
        const res = await ShareLinkService.editLink(infoPanelSelection, {
          ...link,
          access: item.access!,
        });

        if (item.access === ShareAccessRights.None) {
          deleteLink(link.sharedTo.id);
          toastr.success(t("Common:LinkRemoved"));
        } else {
          updateLink(link, res);
          if (item.access === ShareAccessRights.DenyAccess) {
            toastr.success(t("Common:LinkAccessDenied"));
          } else {
            copyShareLink(infoPanelSelection, res, t);
          }
        }
      } catch (e) {
        toastr.error(e as TData);
      }
    };

    const isRooms = infoPanelSelection?.rootFolderType === FolderType.Rooms;

    if (
      item.access === ShareAccessRights.FormFilling &&
      !isRooms &&
      onOpenPanel
    ) {
      onOpenPanel({
        visible: true,
        updateAccessLink,
        fileId: infoPanelSelection.id,
      });
      return;
    }

    updateAccessLink();
  };

  const removeLink = async (link: TFileLink, isReactivate: boolean = false) => {
    if (privateLinks) {
      if (!isReactivate) return setLinkToRevoke(link);

      await editPrivateLink(link, {
        ...link,
        sharedTo: {
          ...link.sharedTo,
          expirationDate: addToDate(now(), 7, "days")?.toISO() ?? null,
        },
      });
      return;
    }

    try {
      setLoadingLinks((val) => [...val, link.sharedTo.id]);

      const newLink = await ShareLinkService.editLink(infoPanelSelection, {
        ...link,
        access: isReactivate ? link.access : ShareAccessRights.None,
        sharedTo: {
          ...link.sharedTo,
          expirationDate: addToDate(now(), 7, "days")?.toISO() ?? null,
        },
      });

      if (link.canRevoke || isReactivate) {
        setLoadingLinks((prev) => prev.filter((l) => l !== link.sharedTo.id));

        if (newLink)
          setFileLinks((links) =>
            links.map((l) =>
              "sharedTo" in l && l.sharedTo.id === link.sharedTo.id
                ? newLink
                : l,
            ),
          );
        if (!isReactivate)
          toastr.success(t("Common:GeneralLinkRevokedAndCreatedSuccessfully"));
      } else {
        deleteLink(link.sharedTo.id);
        toastr.success(t("Common:LinkRemoved"));
      }
    } catch (error) {
      console.error(error);
    }
  };

  const onCloseContextMenu = () => {
    setIsScrollLocked?.(false);
  };

  const onOpenContextMenu = () => {
    setIsScrollLocked?.(true);
  };

  const onEditLink = (link: TFileLink) => {
    setEditLinkPanelIsVisible(true);
    setLinkParams({
      link,
      item: infoPanelSelection,
      privateLinkUserId: privateLinks ? selfId : undefined,
      updateLink: (newLink: TFileLink) => {
        if (!mountedRef.current) return;
        updateLink(link, newLink);
      },
    });
    onCloseContextMenu();
  };

  const onEmbeddingClick = (link: TFileLink) => {
    setLinkParams({ link, item: infoPanelSelection });
    setEmbeddingPanelData?.({ visible: true, item: infoPanelSelection });
  };

  const changeExpirationOption = async (
    link: TFileLink,
    expirationDate: DateTime | null,
  ) => {
    if (privateLinks) {
      // Spec: private-rooms/room-membership, "A link without a password is limited to one file to view"
      if (!expirationDate && !link.sharedTo.passwordRequired) {
        toastr.warning(t("Common:PrivateLinkNeedsEndDate"));
        return;
      }

      await editPrivateLink(link, {
        ...link,
        sharedTo: {
          ...link.sharedTo,
          expirationDate: expirationDate ? toISOString(expirationDate) : null,
        },
      });
      return;
    }

    try {
      setLoadingLinks([...loadingLinks, link.sharedTo.id]);

      const res = await ShareLinkService.editLink(infoPanelSelection, {
        ...link,
        sharedTo: {
          ...link.sharedTo,
          expirationDate: expirationDate ? toISOString(expirationDate) : null,
        },
      });

      updateLink(link, res);
      copyShareLink(infoPanelSelection, res, t);
    } catch (e) {
      toastr.error(e as TData);
    }
  };

  const onCopyLink = async (link: TFileLink) => {
    if (link.sharedTo?.isExpired) {
      toastr.error(t("Common:LinkExpired"));
      return;
    }

    const isBlockedByAdmin =
      isExternalShareRestricted &&
      !link.sharedTo?.internal &&
      blockExistingLinksOnRestrict;

    if (isBlockedByAdmin) {
      toastr.error(t("Common:LinkBlockedByAdminWarning"));

      const isRoomItem =
        "roomType" in infoPanelSelection &&
        infoPanelSelection.roomType !== undefined;
      const isFileItem = "folderId" in infoPanelSelection;
      if (isRoomItem || isFileItem) {
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({
          event: isRoomItem
            ? AnalyticsEvents.RoomShared
            : AnalyticsEvents.FileShared,
          id: infoPanelSelection.id,
          linkId: link.sharedTo?.id,
          parentId: isFileItem
            ? infoPanelSelection.folderId
            : infoPanelSelection.parentId,
        });
      }
      return;
    }

    // A link of a private item is blocked by the portal as any other is.
    if (privateLinks) return copyPrivateLink(link);

    await copyShareLink(infoPanelSelection, link, t);
  };

  const canCopyPrivateLink = (link: TFileLink) =>
    canReadPrivateLinkAddress(link);

  const getData = (link: TFileLink): ContextMenuModel[] => {
    // No embedding of a private item, and no address without its secret.
    if (privateLinks) {
      return [
        {
          key: "edit-link-key",
          label: t("Common:LinkSettings"),
          icon: SettingsReactSvgUrl,
          onClick: () => onEditLink(link),
        },
        {
          key: "copy-link-settings-key",
          label: t("Common:CopySharedLink"),
          icon: CopyToReactSvgUrl,
          onClick: () => onCopyLink(link),
          disabled: !canCopyPrivateLink(link),
        },
        {
          key: "delete-link-separator",
          isSeparator: true,
        },
        {
          key: "delete-link-key",
          label: t("Common:RevokeLink"),
          icon: OutlineReactSvgUrl,
          onClick: () => removeLink(link),
        },
      ];
    }

    const isRestrictedByAdmin =
      isExternalShareRestricted && !link.sharedTo.internal;

    if (isRestrictedByAdmin) {
      return [
        {
          key: "copy-link-settings-key",
          label: t("Common:CopyLink"),
          icon: CopyToReactSvgUrl,
          onClick: () => onCopyLink(link),
        },
        {
          key: "delete-link-separator",
          isSeparator: true,
        },
        {
          key: "delete-link-key",
          label: link.canRevoke ? t("Common:RevokeLink") : t("Common:Delete"),
          icon: link.canRevoke ? OutlineReactSvgUrl : TrashReactSvgUrl,
          onClick: () => removeLink(link),
        },
      ];
    }

    return [
      {
        key: "edit-link-key",
        label: t("Common:LinkSettings"),
        icon: SettingsReactSvgUrl,
        onClick: () => onEditLink(link),
      },
      {
        key: "copy-link-settings-key",
        label: t("Common:CopySharedLink"),
        icon: CopyToReactSvgUrl,
        onClick: () => onCopyLink(link),
      },
      {
        key: "embedding-settings-key",
        label: t("Common:Embed"),
        icon: CodeReactSvgUrl,
        onClick: () => onEmbeddingClick(link),
        disabled: !infoPanelSelection.security.Embed,
      },
      {
        key: "delete-link-separator",
        isSeparator: true,
      },
      {
        key: "delete-link-key",
        label: link.canRevoke ? t("Common:RevokeLink") : t("Common:Delete"),
        icon: link.canRevoke ? OutlineReactSvgUrl : TrashReactSvgUrl,
        onClick: () => removeLink(link),
      },
    ];
  };

  const isEvenPrimaryLink = useMemo(
    () => evenPrimaryLink(fileLinks as TFileLink[]),
    [fileLinks],
  );

  const availableShareRights = privateLinks
    ? PRIVATE_LINK_RIGHTS
    : infoPanelSelection?.availableShareRights;

  const countCanCreateLink = privateLinks
    ? PRIVATE_ITEM_LINKS_LIMIT - 1
    : Math.max(
        0,
        (infoPanelSelection?.shareSettings?.ExternalLink ?? 0) +
          (infoPanelSelection?.shareSettings?.PrimaryExternalLink ?? 0) -
          1,
      );

  const canAddLink =
    privateLinks || (infoPanelSelection?.shareSettings?.ExternalLink ?? 0) > 0;

  const blockLinkCreation =
    isExternalShareRestricted &&
    blockExistingLinksOnRestrict &&
    infoPanelSelection.parentRoomType === FolderType.PublicRoom;

  const getTextTooltip = () => {
    return (
      <Text fontSize="12px" noSelect>
        {t("Common:MaximumNumberOfExternalLinksCreated")}
      </Text>
    );
  };

  const getLinkElements = () => {
    const options =
      fileLinks.length > 0 &&
      !onlyOneLink &&
      canAddLink &&
      !blockLinkCreation ? (
        <div data-tooltip-id="file-links-tooltip" data-tip="tooltip">
          <IconButton
            className={styles.linkToViewingIcon}
            iconName={LinksToViewingIconUrl}
            onClick={isEvenPrimaryLink ? addAdditionalLinks : addGeneralLink}
            size={16}
            isDisabled={fileLinks.length > countCanCreateLink}
            dataTestId="info_panel_share_add_link_button"
          />
          {fileLinks.length > countCanCreateLink ? (
            <Tooltip
              float={isDesktop()}
              id="file-links-tooltip"
              getContent={getTextTooltip}
              place="bottom"
            />
          ) : null}
        </div>
      ) : null;

    const header = (
      <ShareHeader
        key="share-header"
        title={t("Common:SharedLinks")}
        options={options}
        isShareTitle
      />
    );

    if (fileLinks.length === 0) {
      if (!canAddLink || blockLinkCreation) return [];

      return [
        header,
        <CreateButton
          key="share-create-link"
          onClick={createFromRow}
          title={t("Common:CreateAndCopy")}
        />,
      ];
    }
    return [
      header,
      ...fileLinks.map((link) => (
        <LinkRow
          key={"key" in link ? link.key : link.sharedTo?.id?.toString()}
          isShareLink
          links={[link]}
          getData={getData}
          isFolder={isFolder}
          onCopyLink={onCopyLink}
          onAddClick={addGeneralLink}
          takeFocus={focusCreatedLink}
          onFocusTaken={() => setFocusCreatedLink(false)}
          loadingLinks={loadingLinks}
          removedExpiredLink={removeLink}
          changeShareOption={changeShareOption}
          onOpenContextMenu={onOpenContextMenu}
          changeAccessOption={changeAccessOption}
          onCloseContextMenu={onCloseContextMenu}
          changeExpirationOption={changeExpirationOption}
          availableShareRights={availableShareRights}
          hideLinkTypeSelector={hideLinkTypeSelector}
          isExternalShareRestricted={isExternalShareRestricted}
          canCopyLink={privateLinks ? canCopyPrivateLink : undefined}
        />
      )),
    ];
  };

  const privateLinkDialog = privateLinks ? (
    <RevokePrivateLinkDialog
      visible={!!linkToRevoke}
      onConfirm={revokePrivateLink}
      onClose={() => setLinkToRevoke(null)}
    />
  ) : null;

  return { getLinkElements, privateLinkDialog };
};
