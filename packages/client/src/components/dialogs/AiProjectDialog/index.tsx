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
import { inject, observer } from "mobx-react";
import { useNavigate } from "react-router";

import type { TAiProject } from "@docspace/shared/api/ai/projects";
import { CategoryType } from "@docspace/shared/constants";
import FilesFilter from "@docspace/shared/api/files/filter";

import type AiProjectsStore from "SRC_DIR/store/AiProjectsStore";
import { getCategoryUrl } from "SRC_DIR/helpers/utils";
import CreateEditProjectDialog from "SRC_DIR/pages/AiProjects/sub-components/dialogs/CreateEditProjectDialog";

type AiProjectDialogProps = {
  aiProjectsStore: AiProjectsStore;
};

/**
 * The create / edit form of an AI project, mounted with the other Files
 * panels: it opens from the AI Rooms section's chooser ("AI project"), from
 * "Edit" on a project room and from the notice of an agent whose model is
 * unavailable. A created
 * project opens in the section, as a new room does.
 */
const AiProjectDialog = ({ aiProjectsStore }: AiProjectDialogProps) => {
  const navigate = useNavigate();
  const dialog = aiProjectsStore.projectDialog;

  const onCreated = React.useCallback(
    (project: TAiProject) => {
      const filter = FilesFilter.getDefault();
      filter.folder = String(project.id);
      navigate(
        `${getCategoryUrl(CategoryType.AiHubRoom, project.id)}?${filter.toUrlParams()}`,
      );
    },
    [navigate],
  );

  if (!dialog) return null;

  return (
    <CreateEditProjectDialog
      key={dialog.mode}
      store={aiProjectsStore}
      onCreated={onCreated}
    />
  );
};

export default inject(({ aiProjectsStore }: TStore) => ({ aiProjectsStore }))(
  observer(AiProjectDialog),
);
