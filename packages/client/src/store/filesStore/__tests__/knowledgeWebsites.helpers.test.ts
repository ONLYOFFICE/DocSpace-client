import { describe, expect, it } from "vitest";

import { VectorizationStatus } from "@docspace/shared/enums";

import {
  buildWebsiteItems,
  getWebsiteInsertIndex,
  getWebsiteItemId,
  getWebsiteTitle,
  parseWebsiteUrl,
  withoutWebsites,
  withVectorizationStatus,
  canActOnNonWebsites,
} from "../knowledgeWebsites.helpers";

const website = (id: number, url: string, creatorId = "user-1") => ({
  id,
  url,
  created: "2026-12-08T11:20:00.0000000+03:00",
  createdBy: { id: creatorId, displayName: "Alexey Bannov" } as never,
});

describe("getWebsiteTitle", () => {
  it("drops the scheme and a closing slash", () => {
    expect(getWebsiteTitle("https://example.com/pricing")).toBe(
      "example.com/pricing",
    );
    expect(getWebsiteTitle("HTTP://example.com/")).toBe("example.com");
  });

  it("keeps the slash that closes a path, so two websites never read the same", () => {
    expect(getWebsiteTitle("https://example.com/docs/")).toBe(
      "example.com/docs/",
    );
    expect(getWebsiteTitle("https://example.com/docs")).toBe(
      "example.com/docs",
    );
  });
});

describe("parseWebsiteUrl", () => {
  it("tells an address made too long by the parser from an invalid one", () => {
    // Within the input's limit as typed, longer once percent-encoded.
    const typed = `example.com/${"я".repeat(1000)}`;
    expect(typed.length).toBeLessThanOrEqual(2048);
    expect(parseWebsiteUrl(typed)).toEqual({ error: "tooLong" });
    expect(parseWebsiteUrl("exa mple")).toEqual({ error: "invalid" });
    expect(parseWebsiteUrl("example.com")).toEqual({
      url: "https://example.com/",
    });
  });
});

describe("parseWebsiteUrl: the address the server takes", () => {
  const invalid = { error: "invalid" };

  it("keeps an http or https address and trims it", () => {
    expect(parseWebsiteUrl("  https://example.com/help ")).toEqual({
      url: "https://example.com/help",
    });
    expect(parseWebsiteUrl("http://example.com")).toEqual({
      url: "http://example.com/",
    });
  });

  it("gives one page typed in two ways the same address", () => {
    expect(parseWebsiteUrl("Example.COM")).toEqual({
      url: "https://example.com/",
    });
    expect(parseWebsiteUrl("https://example.com/")).toEqual({
      url: "https://example.com/",
    });
  });

  it("gives an address typed without a scheme https", () => {
    expect(parseWebsiteUrl("example.com/pricing")).toEqual({
      url: "https://example.com/pricing",
    });
  });

  it("refuses an empty value, another scheme and what is no address", () => {
    expect(parseWebsiteUrl("   ")).toEqual(invalid);
    expect(parseWebsiteUrl("ftp://example.com")).toEqual(invalid);
    expect(parseWebsiteUrl("https://")).toEqual(invalid);
    expect(parseWebsiteUrl("exa mple")).toEqual(invalid);
  });

  it("refuses an address with a user name", () => {
    expect(parseWebsiteUrl("https://user@example.com")).toEqual(invalid);
    expect(parseWebsiteUrl("https://user:pass@example.com")).toEqual(invalid);
    expect(parseWebsiteUrl("user@example.com")).toEqual(invalid);
    expect(parseWebsiteUrl("https://example.com/@user")).toEqual({
      url: "https://example.com/@user",
    });
  });

  it("refuses an address longer than 2048 characters", () => {
    const base = "https://example.com/";
    const longest = base + "a".repeat(2048 - base.length);
    expect(parseWebsiteUrl(longest)).toEqual({ url: longest });
    expect(parseWebsiteUrl(`${longest}a`)).toEqual({ error: "tooLong" });
  });
});

describe("buildWebsiteItems", () => {
  it("gives a website a row id no file has and keeps the server's id", () => {
    const [item] = buildWebsiteItems([website(42, "https://example.com/help")], {
      roomId: 17001,
      userId: "user-2",
      canEditRoom: false,
      canCreate: true,
    });

    expect(item.id).toBe(getWebsiteItemId(42));
    expect(typeof item.id).toBe("string");
    expect(item.websiteId).toBe(42);
    expect(item.isWebsite).toBe(true);
    expect(item.isFolder).toBe(false);
    expect(item.title).toBe("example.com/help");
    expect(item.url).toBe("https://example.com/help");
  });

  it("names a website by its page's title and keeps its address for the link", () => {
    const [item] = buildWebsiteItems(
      [{ ...website(1, "https://a.example/help"), title: "Help Center v1.2" }],
      { roomId: 1, canEditRoom: false, canCreate: false },
    );

    expect(item.title).toBe("Help Center v1.2");
    expect(item.url).toBe("https://a.example/help");
    expect(item.href).toBe("https://a.example/help");
  });

  it("names a website whose title is its address by the address without the scheme", () => {
    const url = "https://a.example/help";
    const [item] = buildWebsiteItems([{ ...website(1, url), title: url }], {
      roomId: 1,
      canEditRoom: false,
      canCreate: false,
    });

    expect(item.title).toBe("a.example/help");
  });

  it("lets who added a website delete it", () => {
    const [item] = buildWebsiteItems([website(1, "https://a.example")], {
      roomId: 1,
      userId: "user-1",
      canEditRoom: false,
      canCreate: true,
    });

    expect(item.security?.Delete).toBe(true);
    expect(item.contextOptions).toContain("delete");
  });

  it("offers no delete to who added a website and may no longer add", () => {
    const [item] = buildWebsiteItems([website(1, "https://a.example")], {
      roomId: 1,
      userId: "user-1",
      canEditRoom: false,
      canCreate: false,
    });

    expect(item.security?.Delete).toBe(false);
    expect(item.contextOptions).not.toContain("delete");
  });

  it("lets who manages the knowledge base delete any website", () => {
    const [item] = buildWebsiteItems([website(1, "https://a.example")], {
      roomId: 1,
      userId: "user-2",
      canEditRoom: true,
      canCreate: false,
    });

    expect(item.security?.Delete).toBe(true);
  });

  it("offers no delete to anybody else, and none of a file's rights", () => {
    const [item] = buildWebsiteItems([website(1, "https://a.example")], {
      roomId: 1,
      userId: "user-2",
      canEditRoom: false,
      canCreate: true,
    });

    expect(item.security?.Delete).toBe(false);
    expect(item.security?.Download).toBeUndefined();
    expect(item.security?.Copy).toBeUndefined();
    expect(item.contextOptions).toEqual([
      "open-website",
      "copy-website-address",
      "separator0",
      "show-info",
    ]);
  });

  it("carries the indexing state and offers indexing again when the server allows it", () => {
    const [failed, indexed] = buildWebsiteItems(
      [
        {
          ...website(1, "https://a.example"),
          vectorizationStatus: VectorizationStatus.Failed,
          security: { Vectorization: true },
        },
        {
          ...website(2, "https://b.example"),
          vectorizationStatus: VectorizationStatus.Completed,
          security: { Vectorization: false },
        },
      ],
      { roomId: 1, userId: "user-2", canEditRoom: false, canCreate: true },
    );

    expect(failed.vectorizationStatus).toBe(VectorizationStatus.Failed);
    expect(failed.security?.Vectorization).toBe(true);
    expect(failed.contextOptions).toEqual([
      "open-website",
      "copy-website-address",
      "vectorization",
      "separator0",
      "show-info",
    ]);
    expect(indexed.security?.Vectorization).toBe(false);
    expect(indexed.contextOptions).not.toContain("vectorization");
  });
});

describe("getWebsiteInsertIndex", () => {
  const titled = (id: number, url: string, title = url) => ({
    ...website(id, url),
    title,
  });

  it("sorts by title under Name, whatever the case and the addresses are", () => {
    const listed = [
      titled(1, "https://z.example", "apple"),
      titled(2, "https://a.example", "Zebra"),
    ];
    const added = titled(3, "https://zz.example", "Mango");

    expect(getWebsiteInsertIndex(listed, added, "AZ", "ascending")).toBe(1);
    expect(
      getWebsiteInsertIndex([...listed].reverse(), added, "AZ", "descending"),
    ).toBe(1);
  });

  it("sorts a website without a title by its address without the scheme, among the titles", () => {
    const listed = [
      titled(1, "https://z.example", "Apple"),
      titled(2, "https://b.example"),
      titled(3, "https://a.example", "Zebra"),
    ];

    expect(
      getWebsiteInsertIndex(
        listed,
        titled(4, "http://c.example"),
        "AZ",
        "ascending",
      ),
    ).toBe(2);
    expect(
      getWebsiteInsertIndex(
        listed,
        website(4, "http://a.example"),
        "AZ",
        "ascending",
      ),
    ).toBe(0);
  });

  it("sorts by the address as it is stored, not as it is shown", () => {
    const listed = [titled(1, "https://y.example")];
    const punycode = titled(2, "https://xn--e1afmkfd.xn--p1ai/");

    expect(getWebsiteInsertIndex(listed, punycode, "AZ", "ascending")).toBe(0);
  });

  it("breaks a tie of titles by the id", () => {
    const listed = [
      titled(1, "https://a.example", "Docs"),
      titled(3, "https://b.example", "docs"),
    ];
    const added = titled(2, "https://c.example", "DOCS");

    expect(getWebsiteInsertIndex(listed, added, "AZ", "ascending")).toBe(1);
  });
});

describe("withVectorizationStatus", () => {
  const added = {
    ...website(1, "https://a.example"),
    vectorizationStatus: VectorizationStatus.InProgress,
    security: { Vectorization: true },
  };

  it("allows indexing again after a failure to who may add a website to the knowledge base", () => {
    expect(
      withVectorizationStatus(added, VectorizationStatus.Failed, true),
    ).toMatchObject({
      vectorizationStatus: VectorizationStatus.Failed,
      security: { Vectorization: true },
    });
    expect(
      withVectorizationStatus(added, VectorizationStatus.Failed, false)
        .security?.Vectorization,
    ).toBe(false);
  });

  it("takes the reported title and keeps the current one without it", () => {
    const titled = { ...added, title: "Old title" };

    expect(
      withVectorizationStatus(
        titled,
        VectorizationStatus.Completed,
        true,
        "New title",
      ).title,
    ).toBe("New title");
    expect(
      withVectorizationStatus(titled, VectorizationStatus.InProgress, true)
        .title,
    ).toBe("Old title");
  });

  it("allows no indexing again while the website is indexed or indexing", () => {
    for (const status of [
      VectorizationStatus.InProgress,
      VectorizationStatus.Completed,
    ]) {
      expect(
        withVectorizationStatus(added, status, true).security?.Vectorization,
      ).toBe(false);
    }
  });
});

describe("withoutWebsites", () => {
  it("drops the website rows and keeps the rest in order", () => {
    type TRow = { id: number | string; isFolder?: boolean; isWebsite?: boolean };
    const file: TRow = { id: 1 };
    const folder: TRow = { id: 2, isFolder: true };
    const site: TRow = { id: "website-3", isWebsite: true };

    expect(withoutWebsites([site, file, folder])).toEqual([file, folder]);
  });

  it("returns the same array when it holds no website", () => {
    const items: { id: number; isWebsite?: boolean }[] = [{ id: 1 }, { id: 2 }];

    expect(withoutWebsites(items)).toBe(items);
  });
});

describe("canActOnNonWebsites", () => {
  type T = { id: number; isWebsite?: boolean; ok?: boolean };
  const site: T = { id: 9, isWebsite: true };
  const ok: T = { id: 1, ok: true };
  const denied: T = { id: 2, ok: false };
  const check = (items: T[]) => canActOnNonWebsites(items, (i) => i.ok);

  it("judges the selection by the items that are not websites", () => {
    expect(check([site, ok])).toBe(true);
    expect(check([site, ok, denied])).toBe(false);
  });

  it("refuses a selection of websites only, leaves an empty one to the caller", () => {
    expect(check([site])).toBe(false);
    expect(check([])).toBe(true);
  });
});
