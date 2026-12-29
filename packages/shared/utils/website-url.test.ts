import { describe, expect, it } from "vitest";

import { getWebsiteDisplayUrl, toUnicodeHost } from "./website-url";

describe("toUnicodeHost", () => {
  it.each([
    ["xn--e1afmkfd.xn--p1ai", "пример.рф"],
    ["xn--d1acpjx3f.xn--p1ai", "яндекс.рф"],
    ["www.xn--mnchen-3ya.de", "www.münchen.de"],
    ["XN--E1AFMKFD.com", "пример.com"],
    ["example.com", "example.com"],
  ])("decodes %s", (host, expected) => {
    expect(toUnicodeHost(host)).toBe(expected);
  });

  it("keeps a label that does not decode", () => {
    expect(toUnicodeHost("xn--!!.com")).toBe("xn--!!.com");
  });
});

describe("getWebsiteDisplayUrl", () => {
  it("decodes the host and the path, keeps the scheme", () => {
    expect(
      getWebsiteDisplayUrl(
        "https://xn--e1afmkfd.xn--p1ai/%D0%BF%D1%83%D1%82%D1%8C?q=1",
      ),
    ).toBe("https://пример.рф/путь?q=1");
  });

  it("decodes the last label of a host that has a port", () => {
    expect(
      getWebsiteDisplayUrl("https://xn--e1afmkfd.xn--p1ai:8080/docs"),
    ).toBe("https://пример.рф:8080/docs");
    expect(getWebsiteDisplayUrl("http://[::1]:8080/")).toBe(
      "http://[::1]:8080/",
    );
  });

  it("leaves an ASCII address alone", () => {
    expect(getWebsiteDisplayUrl("https://example.com/docs/")).toBe(
      "https://example.com/docs/",
    );
  });

  it("keeps a malformed escape", () => {
    expect(getWebsiteDisplayUrl("https://example.com/%E0%A4%A")).toBe(
      "https://example.com/%E0%A4%A",
    );
  });

  it("works on an address without a scheme", () => {
    expect(getWebsiteDisplayUrl("xn--e1afmkfd.xn--p1ai/docs")).toBe(
      "пример.рф/docs",
    );
  });
});
