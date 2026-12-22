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
import { useTranslation } from "react-i18next";

import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import type { TAiProject } from "@docspace/shared/api/ai/projects";
import { useStore } from "SRC_DIR/store/useStore";

import { getAgentRights } from "SRC_DIR/helpers/agentRights";

import styles from "./ProjectModelUnavailable.module.scss";

type ProjectModelUnavailableProps = {
  project: TAiProject;
};

/**
 * What an empty agent chat shows above the composer when the agent's model
 * is unavailable, in place of the default illustration: the composer is
 * disabled then, and this says why. Those who may edit the agent get the
 * Edit action, the others are told to ask one of them.
 */
export const ProjectModelUnavailable = observer(
  ({ project }: ProjectModelUnavailableProps) => {
    const { t } = useTranslation(["Common"]);
    const aiProjectsStore = useStore("aiProjectsStore");
    const canEdit = getAgentRights(project).edit;

    return (
      <div
        className={styles.modelError}
        role="alert"
        data-testid="ai-project-model-unavailable"
      >
        <Text fontSize="13px" fontWeight={600} lineHeight="20px">
          {t("Common:AIProjectModelUnavailableTitle")}
        </Text>
        <Text fontSize="13px" lineHeight="20px" className={styles.description}>
          {canEdit
            ? t("Common:AIProjectModelUnavailableManager")
            : t("Common:AIProjectModelUnavailableMember")}
        </Text>
        {canEdit ? (
          <Button
            size={ButtonSize.small}
            primary
            label={t("Common:AIProjectEdit")}
            onClick={() => aiProjectsStore.openEditDialog(project)}
            testId="ai-project-model-unavailable-edit"
          />
        ) : null}
      </div>
    );
  },
);

export default ProjectModelUnavailable;
