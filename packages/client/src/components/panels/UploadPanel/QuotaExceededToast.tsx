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
import { Trans } from "react-i18next";
import type { TFunction } from "i18next";

import { Link } from "@onlyoffice/apps-ui-kit/components/link";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import type { TTranslation } from "@docspace/shared/types";

import type UploadDataStore from "SRC_DIR/store/UploadDataStore";

type QuotaExceededToastProps = {
  t: TTranslation;
  uploadDataStore: UploadDataStore;
};

const QuotaExceededToast = observer(
  ({ t, uploadDataStore }: QuotaExceededToastProps) => {
    const { uploadSummary, uploadedFilesHistory, setUploadPanelVisible } =
      uploadDataStore;

    return (
      <Trans
        i18nKey="UploadPanel:QuotaExceededDuringUpload"
        t={t as TTranslation & TFunction}
        values={{
          uploaded: uploadSummary.uploaded,
          total: uploadedFilesHistory.length,
        }}
        components={[
          <span key="count" />,
          <Link
            key="a"
            tag="a"
            isHovered
            color="accent"
            onClick={() => {
              toastr.clear();
              setUploadPanelVisible(true);
            }}
          />,
        ]}
      />
    );
  },
);

export default QuotaExceededToast;
