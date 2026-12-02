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

import React, { useState, useEffect, useCallback } from "react";
import { inject, observer } from "mobx-react";
import { useTranslation } from "react-i18next";
import { getFetchedRoomParams } from "@docspace/shared/utils/rooms";
import {
  getRoomMembers,
  getTemplateAvailable,
} from "@docspace/shared/api/rooms";
import { EditRoomDialog } from "../dialogs";

const EditRoomEvent = ({
  visible,
  onClose,
  item,
  fetchTags,
  getThirdPartyIcon,
  setCreateRoomDialogVisible,
  isDefaultQuotaSetForRoomType,
  cover,
  onSaveEditRoom,
  cb,
}) => {
  const { t } = useTranslation(["CreateEditRoomDialog", "Common", "Files"]);

  const [fetchedTags, setFetchedTags] = useState([]);
  const [fetchedImage, setFetchedImage] = useState(null);
  const [accessItems, setAccessItems] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isInitLoading, setIsInitLoading] = useState(false);
  const [isAvailable, setIsAvailable] = useState(false);

  const fetchedRoomParams = getFetchedRoomParams(
    item,
    getThirdPartyIcon,
    // A room of the AI section follows the AI Chat quota setting.
    isDefaultQuotaSetForRoomType(item.roomType),
  );

  const onSave = async (roomParams) => {
    setIsLoading(true);

    await onSaveEditRoom(t, roomParams, item, { cb });

    setIsLoading(false);
    onClose();
  };

  const fetchLogoAction = useCallback(async (logo) => {
    const imgExst = logo.slice(".")[1];
    const file = await fetch(logo)
      .then((res) => res.arrayBuffer())
      .then(
        (buf) =>
          new File([buf], "fetchedFile", {
            type: `image/${imgExst}`,
          }),
      );
    setFetchedImage(file);
  }, []);

  const getTemplateMembers = useCallback(async () => {
    const templateMembersData = await getRoomMembers(item.id, {});

    if (templateMembersData?.items?.length) {
      const convertedItems = templateMembersData.items.map(
        ({ access, isOwner, sharedTo }) => {
          return {
            templateAccess: access,
            templateIsOwner: isOwner,
            ...sharedTo,
          };
        },
      );
      setAccessItems(convertedItems);
    }
  }, []);

  const getTemplateIsAvailable = useCallback(() => {
    getTemplateAvailable(item.id)
      .then((available) => setIsAvailable(available))
      .catch((err) => console.error(err));
  }, []);

  useEffect(() => {
    setCreateRoomDialogVisible(true);
    setIsInitLoading(true);

    const logo = item?.logo?.original ? item.logo.original : "";

    const requests = [fetchTags()];

    if (item.isTemplate) {
      requests.push(getTemplateMembers());
      requests.push(getTemplateIsAvailable());
    }

    if (logo) requests.push(fetchLogoAction);

    const fetchInfo = async () => {
      const [tags] = await Promise.all(requests);

      setFetchedTags(tags);

      setIsInitLoading(false);
    };

    fetchInfo();

    return () => setCreateRoomDialogVisible(false);
  }, []);

  return (
    <EditRoomDialog
      t={t}
      visible={visible}
      onClose={onClose}
      fetchedRoomParams={fetchedRoomParams}
      onSave={onSave}
      fetchedTags={fetchedTags}
      fetchedImage={fetchedImage}
      isLoading={isLoading}
      setIsLoading={setIsLoading}
      isInitLoading={isInitLoading}
      cover={cover}
      item={item}
      isTemplate={item.isTemplate}
      accessItems={accessItems}
      templateIsAvailable={isAvailable}
    />
  );
};

export default inject(
  ({
    tagsStore,
    dialogsStore,
    filesSettingsStore,
    currentQuotaStore,
    createEditRoomStore,
  }) => {
    const { fetchTags } = tagsStore;

    const { getThirdPartyIcon } = filesSettingsStore.thirdPartyStore;
    const { setCreateRoomDialogVisible, cover } = dialogsStore;

    const { isDefaultQuotaSetForRoomType } = currentQuotaStore;
    const { onSaveEditRoom } = createEditRoomStore;

    return {
      isDefaultQuotaSetForRoomType,
      fetchTags,
      getThirdPartyIcon,
      setCreateRoomDialogVisible,

      cover,
      onSaveEditRoom,
    };
  },
)(observer(EditRoomEvent));
