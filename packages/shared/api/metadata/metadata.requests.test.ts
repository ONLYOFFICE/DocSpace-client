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

import { beforeEach, describe, expect, it, vi } from "vitest";

import { ConflictResolveType, MetadataFieldType } from "../../enums";
import type { TSdkRequestOptions } from "../sdk";
import { describeRequest } from "../__tests__/describeRequest";

const request = vi.fn(
  async (
    ..._args: [TSdkRequestOptions, boolean?, boolean?]
  ): Promise<unknown> => ({}),
);

vi.mock("../client", () => ({
  request: (...args: [TSdkRequestOptions, boolean?, boolean?]) =>
    request(...args),
}));

import * as metadata from ".";

const { signal } = new AbortController();

const field = {
  name: "Status",
  type: MetadataFieldType.SingleChoice,
  options: [{ id: "a", value: "New" }, { value: "Done" }],
  order: 2,
};

describe("metadata requests", () => {
  beforeEach(() => {
    request.mockClear();
  });

  it.each([
    [
      "getMetadataTemplates",
      () => metadata.getMetadataTemplates(),
      { route: "GET /files/metadata/templates" },
    ],
    [
      "getMetadataTemplates of the hidden ones",
      () => metadata.getMetadataTemplates(false, signal),
      {
        route: "GET /files/metadata/templates",
        query: ["visible=false"],
        signal,
      },
    ],
    [
      "createMetadataTemplate",
      () =>
        metadata.createMetadataTemplate({
          name: "Contract",
          visible: true,
          fields: [field],
        }),
      {
        route: "POST /files/metadata/templates",
        body: { name: "Contract", visible: true, fields: [field] },
      },
    ],
    [
      "updateMetadataTemplate",
      () => metadata.updateMetadataTemplate(3, { visible: false }),
      { route: "PUT /files/metadata/templates/3", body: { visible: false } },
    ],
    [
      "deleteMetadataTemplate",
      () => metadata.deleteMetadataTemplate(3),
      { route: "DELETE /files/metadata/templates/3" },
    ],
    [
      "createMetadataField",
      () => metadata.createMetadataField(3, field),
      { route: "POST /files/metadata/templates/3/fields", body: field },
    ],
    [
      "updateMetadataField",
      () => metadata.updateMetadataField(3, 8, field),
      { route: "PUT /files/metadata/templates/3/fields/8", body: field },
    ],
    [
      "deleteMetadataField",
      () => metadata.deleteMetadataField(3, 8),
      { route: "DELETE /files/metadata/templates/3/fields/8" },
    ],
    [
      "updateFolderMetadataTemplate",
      () =>
        metadata.updateFolderMetadataTemplate(5, 3, {
          cascade: true,
          conflictResolveType: ConflictResolveType.Overwrite,
        }),
      {
        route: "PUT /files/metadata/folder/5/templates/3",
        body: { cascade: true, conflictResolveType: 1 },
      },
    ],
    [
      "getMetadataCascadeProgress",
      () => metadata.getMetadataCascadeProgress(5),
      { route: "GET /files/metadata/folder/5/templates/progress" },
    ],
  ])("%s", async (_name, run, expected) => {
    await run();

    expect(request).toHaveBeenCalledTimes(1);
    expect(describeRequest(request.mock.calls[0])).toEqual(expected);
  });

  describe.each(["file", "folder"] as const)("of a %s", (kind) => {
    const entry = `/files/metadata/${kind}/5`;

    it.each([
      [
        "getEntryMetadata",
        () => metadata.getEntryMetadata(kind, 5, signal),
        { route: `GET ${entry}`, signal },
      ],
      [
        "assignMetadataTemplates",
        () =>
          metadata.assignMetadataTemplates(kind, 5, {
            templateIds: [3, 4],
            cascade: false,
            conflictResolveType: ConflictResolveType.Skip,
          }),
        {
          route: `PUT ${entry}/templates`,
          body: { templateIds: [3, 4], cascade: false, conflictResolveType: 0 },
        },
      ],
      [
        "unassignMetadataTemplate",
        () => metadata.unassignMetadataTemplate(kind, 5, 3),
        { route: `DELETE ${entry}/templates/3` },
      ],
      [
        "setMetadataValues",
        () =>
          metadata.setMetadataValues(kind, 5, [
            { fieldId: 8, stringValue: "a" },
            { fieldId: 9, optionIds: [] },
          ]),
        {
          route: `PUT ${entry}/values`,
          body: {
            values: [
              { fieldId: 8, stringValue: "a" },
              { fieldId: 9, optionIds: [] },
            ],
          },
        },
      ],
      [
        "setMetadataCustomFields",
        () =>
          metadata.setMetadataCustomFields(kind, 5, [
            { name: "Project", value: null },
          ]),
        {
          route: `PUT ${entry}/customfields`,
          body: { fields: [{ name: "Project", value: null }] },
        },
      ],
    ])("%s", async (_name, run, expected) => {
      await run();

      expect(request).toHaveBeenCalledTimes(1);
      expect(describeRequest(request.mock.calls[0])).toEqual(expected);
    });
  });

  it("answers null when assigning starts no operation", async () => {
    request.mockResolvedValueOnce(undefined);

    expect(
      await metadata.assignMetadataTemplates("file", 5, { templateIds: [3] }),
    ).toBeNull();
  });
});
