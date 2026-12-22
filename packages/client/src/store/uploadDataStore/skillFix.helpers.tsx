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

import { Trans } from "react-i18next";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { Link } from "@onlyoffice/apps-ui-kit/components/link";
import { getFileInfo, getFolderInfo } from "@docspace/shared/api/files";
import { RoomsType } from "@docspace/shared/enums";
import {
  findSkillFileProblem,
  readSkillText,
  SKILL_EXTENSION,
} from "@docspace/shared/utils/skillFile";

import i18n from "../../i18n";

import type DialogsStore from "../DialogsStore";

/** The most files of one copy or move read to find the one to fix. */
const MAX_FILES_CHECKED = 20;

/**
 * After a copy or a move into a skill set failed: when a Markdown file of
 * it has a frontmatter the Files service refuses (none at all, not YAML, a
 * name or a description it does not take), a toast offers to fix that file
 * in the skill dialog, which then creates the skill in the set. The error
 * of the operation itself is shown as before; anything that cannot be read
 * here leaves it at that.
 */
export async function offerSkillFix(
  dialogsStore: Pick<DialogsStore, "setFixSkillFile">,
  destFolderId: number | string | null | undefined,
  fileIds: number[],
  folderIds: number[],
) {
  // A skill set takes files only: a folder in the batch is refused for that.
  if (destFolderId === null || destFolderId === undefined) return;
  if (folderIds.length || !fileIds.length) return;

  try {
    const folder = await getFolderInfo(destFolderId, true);
    if (folder.roomType !== RoomsType.InstructionsRoom) return;

    for (const id of fileIds.slice(0, MAX_FILES_CHECKED)) {
      const file = await getFileInfo(id, undefined, true);
      if (!file.title.toLowerCase().endsWith(SKILL_EXTENSION)) continue;
      const text = await readSkillText(file);
      if (!findSkillFileProblem(text)) continue;

      toastr.warning(
        <Trans
          i18nKey="Common:SkillFileFixOffer"
          t={i18n.t}
          values={{ title: file.title }}
          components={{
            1: (
              <Link
                key="fix"
                tag="a"
                isHovered
                color="accent"
                dataTestId="skill_file_fix_link"
                onClick={() => {
                  toastr.clear();
                  dialogsStore.setFixSkillFile(file, destFolderId);
                }}
              />
            ),
          }}
        />,
        null,
        60000,
        true,
      );
      return;
    }
  } catch {
    // Nothing is offered: the operation's own error stays the answer.
  }
}
