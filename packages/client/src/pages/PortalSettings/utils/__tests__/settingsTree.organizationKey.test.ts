import { describe, expect, it } from "vitest";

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
