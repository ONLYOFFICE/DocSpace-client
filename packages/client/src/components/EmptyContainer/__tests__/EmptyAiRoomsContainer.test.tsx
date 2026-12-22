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

import type React from "react";
import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RoomsType } from "@docspace/shared/enums";

import { EmptyAiRoomsContainer } from "../EmptyAiRoomsContainer";

type TOption = { key: string; type?: string; title?: string; onClick?: () => void };
type TEmptyViewProps = { description: string; options: TOption[] };

const mocks = vi.hoisted(() => ({
  view: null as unknown,
  navigate: vi.fn(),
  search: "",
}));

vi.mock("@onlyoffice/apps-ui-kit/components/empty-view", () => ({
  EmptyView: (props: unknown) => {
    mocks.view = props;
    return null;
  },
}));

vi.mock("@onlyoffice/apps-ui-kit/context/ThemeContext", () => ({
  useTheme: () => ({ isBase: true }),
}));

vi.mock("react-router", () => ({
  useNavigate: () => mocks.navigate,
  useLocation: () => ({ search: mocks.search }),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("SRC_DIR/Hooks/useChatNoAccess", () => ({
  mapChatNoAccessStores: vi.fn(),
  useChatNoAccess: () => ({ activation: {}, topUpDialog: null }),
}));

const show = (props: Partial<React.ComponentProps<typeof EmptyAiRoomsContainer>>) => {
  render(
    <EmptyAiRoomsContainer
      aiNoAccessStores={{} as never}
      isAiOff={false}
      vectorizationEnabled
      canManage
      isAdmin
      isWarningAIAgentsDialog={false}
      setQuotaWarningDialogVisible={vi.fn()}
      {...props}
    />,
  );
  return mocks.view as TEmptyViewProps;
};

describe("EmptyAiRoomsContainer: the Knowledge bases list", () => {
  beforeEach(() => {
    mocks.navigate.mockClear();
    mocks.search = `?type=${RoomsType.KnowledgeRoom}`;
  });

  it("offers to create a knowledge base while vectorization is on", () => {
    const view = show({});

    expect(view.options.map((option) => option.key)).toEqual(["create-ai-room"]);
  });

  it("gives an admin the button to the knowledge base settings in place of the create option while vectorization is off", () => {
    const view = show({ vectorizationEnabled: false });

    expect(view.description).toBe("EmptyView:KnowledgeBasesNeedVectorizationAdmin");
    expect(view.options).toHaveLength(1);
    const [button] = view.options;
    expect(button).toMatchObject({
      key: "go-to-vectorization-settings",
      type: "button",
      title: "Common:GoToSettings",
    });

    button.onClick?.();
    expect(mocks.navigate).toHaveBeenCalledWith("/portal-settings/ai-settings/knowledge");
  });

  it("offers a room admin nothing while vectorization is off, only the line to contact an admin", () => {
    const view = show({ vectorizationEnabled: false, isAdmin: false });

    expect(view.description).toBe("EmptyView:KnowledgeBasesNeedVectorizationUser");
    expect(view.options).toEqual([]);
  });

  it("keeps the create option of the other lists while vectorization is off", () => {
    mocks.search = `?type=${RoomsType.InstructionsRoom}`;
    const view = show({ vectorizationEnabled: false });

    expect(view.options.map((option) => option.key)).toEqual(["create-ai-room"]);
  });
});
