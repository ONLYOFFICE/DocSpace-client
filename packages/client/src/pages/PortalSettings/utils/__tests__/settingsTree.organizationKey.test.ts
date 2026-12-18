import { describe, expect, it } from "vitest";

import { isOrganizationKeyTabAvailable } from "SRC_DIR/helpers/privateRoomsSection";

import { checkPropertyByLink } from "../checkPropertyByLink";
import { getKeyByLink } from "../getKeyByLink";
import { settingsTree } from "../settingsTree";

describe("Portal settings hold a tab for the organization key on a self-hosted portal: the node of the settings tree", () => {
  const address = ["security", "organization-key"];

  it("Owner without a key", () => {
    const node = settingsTree
      .find((item) => item.link === "security")
      ?.children?.find((item) => item.key === getKeyByLink(address, settingsTree));

    expect(node).toMatchObject({
      id: "portal-settings_catalog-organization-key",
      tKey: "Common:OrganizationKeyTab",
    });
    expect(checkPropertyByLink(address, settingsTree, "isCategory")).toBe(true);
  });
});

describe("Nothing of the organization key is offered in an OAuth frame: the node of the settings tree", () => {
  const portal = {
    standalone: true,
    isSectionAvailable: true,
    isOwner: true,
    isAdmin: true,
    hasRecoveryKey: true,
    isRecoveryAdmin: true,
  };

  // The node is static; the tab and its route show it only where the predicate allows.
  it("Tab in an OAuth frame", () => {
    expect(getKeyByLink(["security", "organization-key"], settingsTree)).toBe("1-4");
    expect(isOrganizationKeyTabAvailable({ ...portal, isOAuthFrame: true })).toBe(false);
  });

  it("Outside a frame", () => {
    expect(isOrganizationKeyTabAvailable({ ...portal, isOAuthFrame: false })).toBe(true);
  });
});

describe("Portal settings hold a tab for the organization key on a self-hosted portal: who sees it", () => {
  const base = {
    standalone: true,
    isSectionAvailable: true,
    isOwner: false,
    isAdmin: true,
    hasRecoveryKey: false,
    isRecoveryAdmin: false,
    isOAuthFrame: false,
  };

  it("Owner without a key", () => {
    expect(isOrganizationKeyTabAvailable({ ...base, isOwner: true })).toBe(true);
  });

  it("Appointed administrator without a key", () => {
    expect(isOrganizationKeyTabAvailable({ ...base, isRecoveryAdmin: true })).toBe(true);
  });

  it("SaaS portal", () => {
    expect(
      isOrganizationKeyTabAvailable({ ...base, standalone: false, isOwner: true }),
    ).toBe(false);
  });

  it("Private rooms application off", () => {
    expect(
      isOrganizationKeyTabAvailable({
        ...base,
        isSectionAvailable: false,
        isOwner: true,
        isRecoveryAdmin: true,
      }),
    ).toBe(false);
  });

  it("Administrator without a key", () => {
    expect(isOrganizationKeyTabAvailable(base)).toBe(false);
    expect(isOrganizationKeyTabAvailable({ ...base, hasRecoveryKey: true })).toBe(true);
  });
});
