import { afterEach, describe, expect, it, vi } from "vitest";

import { handleCopy } from "./copy";

const copyEvent = () => {
  const setData = vi.fn();
  const event = new Event("copy", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", { value: { setData } });
  return { event: event as ClipboardEvent, setData };
};

const selectText = (text: string) =>
  vi
    .spyOn(window, "getSelection")
    .mockReturnValue({ toString: () => text } as Selection);

describe("handleCopy", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("copies the selected text as plain text", () => {
    selectText("selected");
    const { event, setData } = copyEvent();

    handleCopy(event);

    expect(setData).toHaveBeenCalledWith("text/plain", "selected");
    expect(event.defaultPrevented).toBe(true);
  });

  it("leaves a copy that its target has already answered", () => {
    // A code editor draws only the lines in view: the selection of the page
    // is shorter than the text the editor has put on the clipboard.
    selectText("the lines in view");
    const { event, setData } = copyEvent();
    event.preventDefault();

    handleCopy(event);

    expect(setData).not.toHaveBeenCalled();
  });

  it("leaves the browser's copy when nothing is selected", () => {
    selectText("");
    const { event, setData } = copyEvent();

    handleCopy(event);

    expect(setData).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });
});
