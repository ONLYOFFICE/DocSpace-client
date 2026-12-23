import { describe, expect, it, vi } from "vitest";

import {
  FolderType,
  RoomsType,
  ShareAccessRights,
} from "@docspace/shared/enums";
import type { TRoomSecurity } from "@docspace/shared/api/rooms/types";

import {
  getDescription,
  getIcon,
  getOptions,
  getTitle,
} from "../EmptyViewContainer.helpers";
import type { OptionActions } from "../EmptyViewContainer.types";

const t = ((key: string) => key) as never;

describe("getOptions of an empty skill set", () => {
  it("names its first quick action Create skill, a verb as the actions beside it", () => {
    const options = getOptions(
      RoomsType.InstructionsRoom,
      { Create: true },
      t,
      ShareAccessRights.Collaborator,
      false,
      null,
      null,
      false,
      false,
      null,
      new Proxy({}, { get: () => vi.fn() }) as never,
      "",
      false,
      false,
      "personal",
      false,
      false,
      false,
      false,
      false,
      true,
    );

    expect(Array.isArray(options)).toBe(true);
    const [first] = options as { key: string; title: string }[];
    expect(first.key).toBe("create-markdown");
    expect(first.title).toBe("Common:CreateSkill");
  });
});

const optionsOf = (
  type: RoomsType,
  access: ShareAccessRights,
  isCreateSkillWithAIAvailable = false,
  security: Partial<TRoomSecurity> = {
    Create: true,
    CreateWebsite: true,
    EditAccess: true,
  },
) =>
  getOptions(
    type,
    security,
    t,
    access,
    false,
    null,
    null,
    false,
    false,
    null,
    new Proxy({}, { get: () => vi.fn() }) as never,
    "",
    false,
    false,
    "personal",
    false,
    false,
    isCreateSkillWithAIAvailable,
    false,
    false,
    true,
  ) as { key: string; description: string; disabled?: boolean }[];

describe("an empty skill set and an empty knowledge base", () => {
  const view = (type: RoomsType, access: ShareAccessRights) => ({
    title: getTitle(type, t, access, false, null, null, false, false, null),
    description: getDescription(
      type,
      t,
      access,
      false,
      null,
      null,
      false,
      false,
      null,
      false,
      null,
    ),
    icon: getIcon(type, true, access, false, null, null, false, null),
  });

  it.each([
    [RoomsType.InstructionsRoom, "SkillSet"],
    [RoomsType.KnowledgeRoom, "KnowledgeBase"],
  ])("room %s has its own title, description and picture", (type, prefix) => {
    const admin = view(type, ShareAccessRights.None);
    expect(admin.title).toBe(`EmptyView:${prefix}EmptyTitle`);
    expect(admin.description).toBe(`EmptyView:${prefix}EmptyDescription`);
    expect(admin.icon).toBeTruthy();

    // A member who cannot add anything is told who does.
    const user = view(type, ShareAccessRights.ReadOnly);
    expect(user.title).toBe(`EmptyView:${prefix}EmptyTitle`);
    expect(user.description).toBe(`EmptyView:${prefix}EmptyUserDescription`);
    expect(user.icon).toBeTruthy();
  });

  it("words the quick actions of a skill set for a skill set", () => {
    const byKey = Object.fromEntries(
      optionsOf(RoomsType.InstructionsRoom, ShareAccessRights.None).map(
        (option) => [option.key, option.description],
      ),
    );
    expect(byKey["invite-users"]).toBe("EmptyView:SkillSetInviteDescription");
    expect(byKey["create-markdown"]).toBe(
      "EmptyView:SkillSetMarkdownOnlyDescription",
    );
    expect(byKey["upload-markdown-from-storage"]).toBe(
      "EmptyView:SkillSetUploadStorageDescription",
    );
  });

  it("words the quick actions of a knowledge base for a knowledge base", () => {
    const options = optionsOf(RoomsType.KnowledgeRoom, ShareAccessRights.None);
    expect(options.map((option) => option.description)).toEqual([
      "EmptyView:KnowledgeBaseAddWebsiteDescription",
      "EmptyView:KnowledgeBaseUploadStorageDescription",
      "EmptyView:KnowledgeBaseUploadDeviceDescription",
      "EmptyView:KnowledgeBaseInviteDescription",
    ]);
  });

  // The server takes Create away while vectorization is off, and CreateWebsite
  // alone while web search is off. A disabled option is not drawn.
  it.each([
    [
      "all but the website while web search is off",
      { Create: true, CreateWebsite: false },
      [
        "upload-knowledge-from-storage",
        "create-form",
        "invite-users",
      ],
    ],
    [
      "only people while vectorization is off",
      { Create: false, CreateWebsite: false },
      ["invite-users"],
    ],
  ])("offers a knowledge base %s", (_, rights, keys) => {
    const options = optionsOf(
      RoomsType.KnowledgeRoom,
      ShareAccessRights.None,
      false,
      { ...rights, EditAccess: true },
    );

    expect(
      options.filter((option) => !option.disabled).map((option) => option.key),
    ).toEqual(keys);
  });

  it("offers a skill set its skills first, AI ahead of them, and people last", () => {
    const keys = optionsOf(
      RoomsType.InstructionsRoom,
      ShareAccessRights.None,
      true,
    ).map((option) => option.key);

    expect(keys[0]).toBe("create-skill-with-ai");
    expect(keys[1]).toBe("create-markdown");
    expect(keys.at(-1)).toBe("invite-users");
    expect(keys).toHaveLength(5);
  });
});

describe("the template gallery in an empty form space", () => {
  const onOpenFormGallery = vi.fn();

  const actions: OptionActions = {
    navigate: vi.fn(),
    inviteUser: vi.fn(),
    onOpenAccessSettings: vi.fn(),
    onCreate: vi.fn(),
    uploadFromDocspace: vi.fn(),
    uploadFromDocspaceKnowledgeRoom: vi.fn(),
    addKnowledgeWebsite: vi.fn(),
    createSkillWithAI: vi.fn(),
    onUploadAction: vi.fn(),
    createAndCopySharedLink: vi.fn(),
    openInfoPanel: vi.fn(),
    onCreateRoom: vi.fn(),
    onCreateRoomFromTemplate: vi.fn(),
    onOpenTemplateGallery: vi.fn(),
    onOpenFormGallery,
    inviteRootUser: vi.fn(),
    onGoToPersonal: vi.fn(),
    onGoToShared: vi.fn(),
    onGoToPrivate: vi.fn(),
    onGoToForms: vi.fn(),
    onOpenAiChat: vi.fn(),
    onGoToServices: vi.fn(),
    onGoToAIProviderSettings: vi.fn(),
    onTopUpAndActivateAI: vi.fn(),
    onActivateAI: vi.fn(),
    onShowAIBenefits: vi.fn(),
  };

  const formOptions = (isFolder: boolean, isTemplateGalleryAvailable: boolean) =>
    getOptions(
      RoomsType.FormRoom,
      { Create: true, EditAccess: true },
      t,
      ShareAccessRights.None,
      isFolder,
      null,
      isFolder ? FolderType.FormRoom : null,
      false,
      false,
      null,
      actions,
      "",
      false,
      false,
      "personal",
      false,
      isTemplateGalleryAvailable,
    );

  it.each([
    ["the space", false],
    ["a folder of the space", true],
  ])("offers it in %s, after the uploads", (_, isFolder) => {
    const options = formOptions(isFolder, true);
    const keys = options.map((option) => option.key);

    expect(keys.indexOf("create-form-from-gallery")).toBe(2);
    expect(options[2]).toMatchObject({
      description: "EmptyView:FormFromGalleryOptionDescription",
      onClick: onOpenFormGallery,
    });
  });

  it("leaves it out without a gallery address", () => {
    const keys = formOptions(false, false).map((option) => option.key);

    expect(keys).not.toContain("create-form-from-gallery");
  });
});
