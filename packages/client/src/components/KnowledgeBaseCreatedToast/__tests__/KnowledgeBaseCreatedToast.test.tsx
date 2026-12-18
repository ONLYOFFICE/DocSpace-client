import { cloneElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// The texts as the English locale has them, so that the test sees where the
// name of the base and the count land.
const texts: Record<string, string> = {
  KnowledgeBaseFromRoomCreated: "Knowledge base <1>{{title}}</1> created",
  KnowledgeBaseCreatedFilesSkipped:
    "Knowledge base <1>{{title}}</1> created. Files not copied: {{count}}",
};

vi.mock("../../../i18n", () => ({
  default: {
    t: (key: string, values: Record<string, unknown> = {}) =>
      (texts[key] ?? key).replace(/{{(\w+)}}/g, (_, name: string) =>
        String(values[name]),
      ),
  },
}));

// The unit tests replace react-i18next with a stub whose Trans renders
// nothing of the text. This one does what the real Trans does with a
// numbered tag: it puts the text of `<1>` into the component given for it.
vi.mock("react-i18next", () => ({
  Trans: ({
    t: translate,
    i18nKey,
    values,
    components,
  }: {
    t: (key: string, values?: Record<string, unknown>) => string;
    i18nKey: string;
    values?: Record<string, unknown>;
    components: Record<string, React.ReactElement>;
  }) =>
    translate(i18nKey, values)
      .split(/(<1>.*?<\/1>)/)
      .map((part) =>
        part.startsWith("<1>")
          ? cloneElement(components[1], { key: "1" }, part.slice(3, -4))
          : part,
      ),
}));

const { default: KnowledgeBaseCreatedToast } = await import("..");

describe("KnowledgeBaseCreatedToast - Result of the operation", () => {
  it("All files copied", () => {
    const { container } = render(
      <KnowledgeBaseCreatedToast
        title="Contracts"
        skippedCount={0}
        onOpen={() => {}}
      />,
    );

    expect(container.textContent).toBe("Knowledge base Contracts created");
    expect(screen.getByTestId("knowledge_base_created_link").textContent).toBe(
      "Contracts",
    );
  });

  it("Some files skipped", () => {
    const { container } = render(
      <KnowledgeBaseCreatedToast
        title="Contracts"
        skippedCount={9}
        onOpen={() => {}}
      />,
    );

    expect(container.textContent).toBe(
      "Knowledge base Contracts created. Files not copied: 9",
    );
  });

  it("The name of the base opens it", async () => {
    const onOpen = vi.fn();
    render(
      <KnowledgeBaseCreatedToast
        title="Contracts"
        skippedCount={0}
        onOpen={onOpen}
      />,
    );

    await userEvent.setup().click(
      screen.getByTestId("knowledge_base_created_link"),
    );

    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
