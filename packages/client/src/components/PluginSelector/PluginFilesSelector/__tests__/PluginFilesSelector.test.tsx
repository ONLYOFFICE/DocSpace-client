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

import { render } from "@testing-library/react";
import { Provider } from "mobx-react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  Actions,
  FilterType,
  type TFilesSelector,
} from "@onlyoffice/docspace-plugin-sdk";
import type { TFilesSelectorSection } from "@onlyoffice/apps-ui-kit/selectors/Files/FilesSelector.types";

import PluginFilesSelector from "../PluginFilesSelector";

const selectorProps = vi.hoisted(() => ({
  current: {} as Record<string, unknown>,
}));

vi.mock("@onlyoffice/apps-ui-kit/selectors/Files", () => ({
  default: (props: Record<string, unknown>) => {
    selectorProps.current = props;
    return null;
  },
}));

const dispatchMessage = vi.fn(() => Promise.resolve());

const renderSelector = (
  installed: string[],
  extra: Partial<TFilesSelector> = {},
) =>
  render(
    <Provider
      filesSettingsStore={{
        getIcon: () => "",
        isExternalShareRestricted: false,
        externalShareApplyToRooms: false,
      }}
      selectedFolderStore={{ rootFolderType: null }}
      appsStore={{ isInstalled: (id: string) => installed.includes(id) }}
      pluginStore={{
        getPluginIconUrl: (name: string, icon: string) => `/${name}/${icon}`,
      }}
    >
      <PluginFilesSelector
        pluginSelectorProps={{
          submitButtonLabel: "Save here",
          getIsDisabled: () => false,
          ...extra,
        }}
        dispatchMessage={dispatchMessage}
        pluginName="email-viewer"
      />
    </Provider>,
  );

describe("PluginFilesSelector sections", () => {
  beforeEach(() => {
    selectorProps.current = {};
  });

  it("leaves out Rooms and Forms when their apps are switched off", () => {
    renderSelector([]);

    expect(selectorProps.current.withRoomsTreeFolder).toBe(false);
    expect(selectorProps.current.withFormsTreeFolder).toBe(false);
  });

  it("lists Rooms and Forms when their apps are on", () => {
    renderSelector(["ai-rooms", "ai-forms"]);

    expect(selectorProps.current.withRoomsTreeFolder).toBe(true);
    expect(selectorProps.current.withFormsTreeFolder).toBe(true);
  });

  it("leaves out the AI chat section unless the plugin asks for it", () => {
    renderSelector(["ai-rooms", "ai-forms"], {
      filterParam: FilterType.DocumentsOnly,
    });

    expect(selectorProps.current.withAIRoomsTreeFolder).toBe(false);
  });

  it("lists the AI chat section when the plugin asks for it", () => {
    renderSelector(["ai-rooms", "ai-forms"], { withAIChat: true });

    expect(selectorProps.current.withAIRoomsTreeFolder).toBe(true);
  });

  it("adds no section of the plugin unless it passes one", () => {
    renderSelector([]);

    expect(selectorProps.current.extraSections).toBeUndefined();
  });

  it("draws the plugin's section and gives what the user picked in it to the plugin", async () => {
    const message = { actions: [Actions.closeSelector] };
    const onSubmit = vi.fn(() => message);
    renderSelector([], {
      sections: [
        {
          key: "crm",
          label: "CRM",
          icon: "crm.png",
          getItems: async () => ({
            items: [
              { id: 7, label: "Offer.docx", itemType: "file", icon: "o.svg" },
            ],
            isSubmitDisabled: true,
          }),
          onSubmit,
        },
      ],
    });

    const [section] = selectorProps.current
      .extraSections as TFilesSelectorSection[];
    expect(section).toMatchObject({ id: "crm", label: "CRM" });
    expect(section.icon.props).toMatchObject({ src: "/email-viewer/crm.png" });
    expect(await section.getItems({ search: "", startIndex: 0 })).toMatchObject(
      {
        items: [{ id: 7, isFile: true, icon: "/email-viewer/o.svg" }],
        isSubmitDisabled: true,
      },
    );

    const selection = {
      folderTitle: "CRM",
      files: [{ id: 7, label: "Offer.docx" }],
      fileName: "",
      isChecked: false,
    };
    await section.onSubmit(selection);

    expect(onSubmit).toHaveBeenCalledWith(selection);
    expect(dispatchMessage).toHaveBeenCalledWith({
      message,
      pluginName: "email-viewer",
    });
  });
});
