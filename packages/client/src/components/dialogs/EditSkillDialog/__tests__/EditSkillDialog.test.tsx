import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const api = vi.hoisted(() => ({ insertFile: vi.fn(), updateFile: vi.fn(), updateFileStream: vi.fn() }));
const toastr = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

const projects = vi.hoisted(() => ({ getAiProjectSkills: vi.fn() }));

vi.mock("@docspace/shared/api/files", () => api);
vi.mock("@docspace/shared/api/ai/projects", () => projects);
vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({ toastr }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("mobx-react", () => ({
  inject: () => (component: unknown) => component,
  observer: (component: unknown) => component,
}));
vi.mock("@onlyoffice/apps-ui-kit/components/modal-dialog", () => {
  const Part = ({ children }: { children: React.ReactNode }) => <div>{children}</div>;
  const Header = ({ children }: { children: React.ReactNode }) => <div data-testid="header">{children}</div>;
  const ModalDialog = ({
    children,
    onSubmit,
    displayType,
    isCloseable = true,
    headerComponent,
  }: {
    children: React.ReactNode;
    onSubmit: (e: React.FormEvent) => void;
    displayType: string;
    isCloseable?: boolean;
    headerComponent?: React.ReactNode;
  }) => (
    <form data-testid="form" data-display-type={displayType} data-closeable={String(isCloseable)} onSubmit={onSubmit}>
      {headerComponent}
      {children}
    </form>
  );
  return {
    ModalDialog: Object.assign(ModalDialog, { Header, Body: Part, Footer: Part }),
    ModalDialogType: { aside: "aside", modal: "modal" },
  };
});
vi.mock("SRC_DIR/components/CreateEditDialogParams/InputParam", () => ({
  default: ({ value, onChange, dataTestId }: { value: string; onChange: React.ChangeEventHandler; dataTestId: string }) => (
    <input data-testid={dataTestId} value={value} onChange={onChange} />
  ),
}));
// ui-kit's Markdown view lays the text out; here it only shows what it was given.
vi.mock("@onlyoffice/apps-ui-kit/ai-agent/markdown", () => ({
  default: ({ chatMessage }: { chatMessage: string }) => (
    <div data-testid="markdown">{chatMessage}</div>
  ),
}));
vi.mock("../SkillEditor", () => ({
  default: ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
    <textarea data-testid="editor" value={value} onChange={(e) => onChange(e.target.value)} />
  ),
}));

import { PureEditSkillDialog as EditSkillDialog } from "../index";

const file = { id: 7, title: "Clause check.md", viewUrl: "/view/7" } as never;
const text = '---\nname: "clause-check"\ndescription: "Checks clauses"\n---\n\n# Steps\n';

const onClose = vi.fn();
const refreshFiles = vi.fn(async () => {});

const open = async () => {
  render(<EditSkillDialog file={file} onClose={onClose} refreshFiles={refreshFiles} />);
  return screen.findByTestId("editor");
};

const readText = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(blob);
  });

const sentText = () => readText(api.updateFileStream.mock.calls[0][1] as File);

beforeEach(() => {
  vi.clearAllMocks();
  api.updateFileStream.mockResolvedValue({});
  api.updateFile.mockResolvedValue({});
  projects.getAiProjectSkills.mockResolvedValue([]);
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, text: async () => text })));
});

afterEach(() => vi.unstubAllGlobals());

describe("EditSkillDialog", () => {
  it("opens on the skill's name, command, description and instructions", async () => {
    const editor = (await open()) as HTMLTextAreaElement;
    expect((screen.getByTestId("edit-skill-name") as HTMLInputElement).value).toBe("Clause check");
    expect(screen.getByTestId("edit-skill-command").textContent).toContain("/clause-check");
    expect((screen.getByTestId("edit-skill-description") as HTMLTextAreaElement).value).toBe("Checks clauses");
    expect(editor.value).toBe("# Steps");
  });

  it("rewrites the file in place and keeps its title when the name is the same", async () => {
    const editor = await open();
    fireEvent.change(editor, { target: { value: "# New steps" } });
    fireEvent.submit(screen.getByTestId("form"));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.updateFileStream).toHaveBeenCalledWith(7, expect.any(File), false, true);
    expect(await sentText()).toBe('---\nname: "clause-check"\ndescription: "Checks clauses"\n---\n\n# New steps\n');
    expect(api.updateFile).not.toHaveBeenCalled();
    expect(refreshFiles).toHaveBeenCalled();
  });

  it("has the list and the Info panel read the saved skill again", async () => {
    const forgetSkill = vi.fn();
    render(<EditSkillDialog file={file} onClose={onClose} refreshFiles={refreshFiles} forgetSkill={forgetSkill} />);
    await screen.findByTestId("editor");
    fireEvent.submit(screen.getByTestId("form"));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(forgetSkill).toHaveBeenCalledWith(7);
  });

  it("keeps the name the file gives its skill when its title spells another", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, text: async () => '---\nname: pdf-tools\ndescription: Works with PDF\n---\n\n# Steps\n' })),
    );
    render(
      <EditSkillDialog file={{ id: 8, title: "SKILL.md", viewUrl: "/view/8" } as never} onClose={onClose} refreshFiles={refreshFiles} />,
    );
    const editor = await screen.findByTestId("editor");
    expect(screen.getByTestId("edit-skill-command").textContent).toContain("/pdf-tools");
    fireEvent.change(editor, { target: { value: "# New steps" } });
    fireEvent.submit(screen.getByTestId("form"));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(await sentText()).toContain('name: "pdf-tools"');
    expect(api.updateFile).not.toHaveBeenCalled();
  });

  it("names the skill by its new title once the user renames it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, text: async () => '---\nname: pdf-tools\ndescription: Works with PDF\n---\n\n# Steps\n' })),
    );
    render(
      <EditSkillDialog file={{ id: 8, title: "SKILL.md", viewUrl: "/view/8" } as never} onClose={onClose} refreshFiles={refreshFiles} />,
    );
    await screen.findByTestId("editor");
    fireEvent.change(screen.getByTestId("edit-skill-name"), { target: { value: "PDF review" } });
    expect(screen.getByTestId("edit-skill-command").textContent).toContain("/pdf-review");
    fireEvent.submit(screen.getByTestId("form"));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(await sentText()).toContain('name: "pdf-review"');
    expect(api.updateFile).toHaveBeenCalledWith(8, "PDF review.md");
  });

  it("renames the file and the command with the name", async () => {
    await open();
    fireEvent.change(screen.getByTestId("edit-skill-name"), { target: { value: "Risk review" } });
    expect(screen.getByTestId("edit-skill-command").textContent).toContain("/risk-review");
    fireEvent.submit(screen.getByTestId("form"));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(await sentText()).toContain('name: "risk-review"');
    expect(api.updateFile).toHaveBeenCalledWith(7, "Risk review.md");
  });

  it("saves nothing without a name of letters or digits, or without a description", async () => {
    await open();
    fireEvent.change(screen.getByTestId("edit-skill-name"), { target: { value: "!!!" } });
    fireEvent.submit(screen.getByTestId("form"));
    fireEvent.change(screen.getByTestId("edit-skill-name"), { target: { value: "Ok" } });
    fireEvent.change(screen.getByTestId("edit-skill-description"), { target: { value: "  " } });
    fireEvent.submit(screen.getByTestId("form"));
    expect(api.updateFileStream).not.toHaveBeenCalled();
  });

  it("keeps the dialog and shows what the Files service refused", async () => {
    api.updateFileStream.mockRejectedValue(new Error("Bad frontmatter"));
    await open();
    fireEvent.submit(screen.getByTestId("form"));
    await waitFor(() => expect(toastr.error).toHaveBeenCalled());
    expect(onClose).not.toHaveBeenCalled();
  });

  const skillSet = (skills: { id: string; name: string }[]) => [{ id: 12, title: "Set", logo: null, skills }];

  // The dialog opens on the same name every time: saved as it is, the second
  // skill was refused by the Files service for its name.
  it("numbers the command of a new skill whose name a skill of the set carries", async () => {
    projects.getAiProjectSkills.mockResolvedValue(
      skillSet([
        { id: "1", name: "risk-review" },
        { id: "2", name: "risk-review-2" },
      ]),
    );
    api.insertFile.mockResolvedValue({ id: 9 });
    render(<EditSkillDialog folderId={12} onClose={onClose} refreshFiles={refreshFiles} />);
    await screen.findByTestId("editor");
    fireEvent.change(screen.getByTestId("edit-skill-name"), { target: { value: "Risk review" } });
    fireEvent.change(screen.getByTestId("edit-skill-description"), { target: { value: "Flags risks" } });
    await waitFor(() => expect(screen.getByTestId("edit-skill-command").textContent).toContain("/risk-review-3"));
    expect(projects.getAiProjectSkills).toHaveBeenCalledWith(12);
    fireEvent.submit(screen.getByTestId("form"));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(await readText(api.insertFile.mock.calls[0][2] as Blob)).toContain('name: "risk-review-3"');
  });

  it("does not take the edited skill's own name for a taken one", async () => {
    projects.getAiProjectSkills.mockResolvedValue(skillSet([{ id: "7", name: "clause-check" }]));
    render(
      <EditSkillDialog file={{ ...(file as object), folderId: 12 } as never} onClose={onClose} refreshFiles={refreshFiles} />,
    );
    await screen.findByTestId("editor");
    fireEvent.change(screen.getByTestId("edit-skill-name"), { target: { value: "Clause  check" } });
    await waitFor(() => expect(projects.getAiProjectSkills).toHaveBeenCalledWith(12));
    expect(screen.getByTestId("edit-skill-command").textContent).toContain("/clause-check");
    expect(screen.getByTestId("edit-skill-command").textContent).not.toContain("clause-check-2");
  });

  // A file written by hand: the Files service reads `pdf-tools`, and a name
  // it would refuse must not be written back.
  it("saves a skill whose file carries a name the Files service would refuse under its title's name", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, text: async () => "---\nname: PDF Tools\ndescription: Works with PDF\n---\n\n# Steps\n" })),
    );
    render(
      <EditSkillDialog file={{ id: 8, title: "Pdf helper.md", viewUrl: "/view/8" } as never} onClose={onClose} refreshFiles={refreshFiles} />,
    );
    await screen.findByTestId("editor");
    expect(screen.getByTestId("edit-skill-command").textContent).toContain("/pdf-helper");
    fireEvent.submit(screen.getByTestId("form"));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(await sentText()).toContain('name: "pdf-helper"');
  });

  // A file the skill set refused by copy or move: an assistant's answer,
  // fenced, its description not YAML.
  const refused = { id: 30, title: "PDF review.md", viewUrl: "/view/30" } as never;
  const refusedText = "```markdown\n---\nname: pdf-review\ndescription: Use when asked: review a PDF\n---\n# Steps\n```\n";

  it("opens a file the skill set refused on its own text and creates the skill in the set", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, text: async () => refusedText })));
    api.insertFile.mockResolvedValue({ id: 31 });
    render(<EditSkillDialog folderId={12} sourceFile={refused} onClose={onClose} refreshFiles={refreshFiles} />);
    const editor = (await screen.findByTestId("editor")) as HTMLTextAreaElement;
    expect(screen.getByTestId("header").textContent).toBe("Common:EditSkill");
    expect((screen.getByTestId("edit-skill-name") as HTMLInputElement).value).toBe("PDF review");
    expect((screen.getByTestId("edit-skill-description") as HTMLTextAreaElement).value).toBe("Use when asked: review a PDF");
    expect(editor.value).toBe("# Steps");
    fireEvent.submit(screen.getByTestId("form"));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.insertFile).toHaveBeenCalledWith(12, "PDF review.md", expect.any(Blob));
    expect(await readText(api.insertFile.mock.calls[0][2] as Blob)).toBe(
      '---\nname: "pdf-review"\ndescription: "Use when asked: review a PDF"\n---\n\n# Steps\n',
    );
    expect(api.updateFileStream).not.toHaveBeenCalled();
    expect(api.updateFile).not.toHaveBeenCalled();
  });

  it("numbers the name of a refused file when a skill of the set carries it", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, text: async () => refusedText })));
    projects.getAiProjectSkills.mockResolvedValue(skillSet([{ id: "1", name: "pdf-review" }]));
    api.insertFile.mockResolvedValue({ id: 31 });
    render(<EditSkillDialog folderId={12} sourceFile={refused} onClose={onClose} refreshFiles={refreshFiles} />);
    await screen.findByTestId("editor");
    await waitFor(() => expect(screen.getByTestId("edit-skill-command").textContent).toContain("/pdf-review-2"));
    fireEvent.submit(screen.getByTestId("form"));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(await readText(api.insertFile.mock.calls[0][2] as Blob)).toContain('name: "pdf-review-2"');
  });

  it("opens empty for New skill and creates the file in the skill set on Save", async () => {
    api.insertFile.mockResolvedValue({ id: 9 });
    render(<EditSkillDialog folderId={12} onClose={onClose} refreshFiles={refreshFiles} />);
    const editor = await screen.findByTestId("editor");
    expect(fetch).not.toHaveBeenCalled();
    // The form opens filled in: a name, a description and the skill layout.
    expect((screen.getByTestId("edit-skill-name") as HTMLInputElement).value).toBe("Common:NewSkill");
    // The description is a hint, not text: typed into, it is not saved along.
    const description = screen.getByTestId("edit-skill-description") as HTMLTextAreaElement;
    expect(description.value).toBe("");
    expect(description.placeholder).toBe("Common:SkillTemplateDescription");
    expect((editor as HTMLTextAreaElement).value).toBe("Common:SkillTemplateInstructions");
    fireEvent.change(screen.getByTestId("edit-skill-name"), { target: { value: "Risk review" } });
    fireEvent.change(screen.getByTestId("edit-skill-description"), { target: { value: "Flags risks" } });
    fireEvent.change(editor, { target: { value: "# Steps" } });
    fireEvent.submit(screen.getByTestId("form"));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.insertFile).toHaveBeenCalledWith(12, "Risk review.md", expect.any(Blob));
    expect(await readText(api.insertFile.mock.calls[0][2] as Blob)).toBe(
      '---\nname: "risk-review"\ndescription: "Flags risks"\n---\n\n# Steps\n',
    );
    expect(api.updateFileStream).not.toHaveBeenCalled();
    expect(refreshFiles).toHaveBeenCalled();
  });

  it("shows only the instructions for View instructions, and edits them on Edit", async () => {
    const editable = { ...(file as object), security: { Edit: true, Rename: true } } as never;
    render(<EditSkillDialog file={editable} readOnly onClose={onClose} refreshFiles={refreshFiles} />);
    // The instructions alone, without the frontmatter, go to the Markdown
    // view, which lays them out; no editor shows their source.
    const preview = await screen.findByTestId("view-skill-preview");
    expect(preview.querySelector('[data-testid="markdown"]')?.textContent).toBe("# Steps");
    expect(screen.queryByTestId("editor")).toBeNull();
    expect(screen.queryByTestId("edit-skill-name")).toBeNull();
    fireEvent.click(screen.getByTestId("view-skill-edit"));
    expect((screen.getByTestId("edit-skill-name") as HTMLInputElement).value).toBe("Clause check");
  });

  it("opens the instructions and the form as a modal dialog", async () => {
    const editable = { ...(file as object), security: { Edit: true, Rename: true } } as never;
    render(<EditSkillDialog file={editable} readOnly onClose={onClose} refreshFiles={refreshFiles} />);
    await screen.findByTestId("view-skill-preview");
    expect(screen.getByTestId("form").dataset.displayType).toBe("modal");
    fireEvent.click(screen.getByTestId("view-skill-edit"));
    expect(screen.getByTestId("form").dataset.displayType).toBe("modal");
  });

  it("opens a new skill as a modal dialog", () => {
    render(<EditSkillDialog folderId={7} onClose={onClose} refreshFiles={refreshFiles} />);
    expect(screen.getByTestId("form").dataset.displayType).toBe("modal");
  });

  it("offers no Edit in the instructions view to those who may not edit the skill", async () => {
    render(<EditSkillDialog file={file} readOnly onClose={onClose} refreshFiles={refreshFiles} />);
    await screen.findByTestId("view-skill-preview");
    expect(screen.queryByTestId("view-skill-edit")).toBeNull();
  });

  it("says so and offers no form when the skill cannot be read", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, statusText: "Forbidden" })));
    render(<EditSkillDialog file={file} onClose={onClose} refreshFiles={refreshFiles} />);
    expect(await screen.findByTestId("edit-skill-error")).toBeTruthy();
    expect(screen.queryByTestId("edit-skill-name")).toBeNull();
  });

  describe("expanded instructions", () => {
    it("fills the dialog with the instructions, named in the header, and Done brings the form back", async () => {
      const editor = await open();
      fireEvent.change(editor, { target: { value: "# Steps\n\n- Read it all" } });
      fireEvent.click(screen.getByTestId("edit-skill-expand"));

      expect(screen.getByTestId("header").textContent).toBe("Common:SkillInstructionsClause check");
      expect(screen.getByTestId("form").dataset.closeable).toBe("false");
      expect(screen.getByTestId("edit-skill-collapse")).toBeTruthy();
      expect(screen.queryByTestId("edit-skill-expand")).toBeNull();
      expect(screen.queryByTestId("edit-skill-save")).toBeNull();
      expect(screen.getByTestId("edit-skill-markdown-note").textContent).toBe("Common:MarkdownSupported");
      // The same editor, with what was typed in it.
      expect((screen.getByTestId("editor") as HTMLTextAreaElement).value).toBe("# Steps\n\n- Read it all");

      fireEvent.click(screen.getByTestId("edit-skill-done"));
      expect(screen.getByTestId("header").textContent).toBe("Common:EditSkill");
      expect(screen.getByTestId("form").dataset.closeable).toBe("true");
      expect(screen.getByTestId("edit-skill-save")).toBeTruthy();
      expect((screen.getByTestId("edit-skill-name") as HTMLInputElement).value).toBe("Clause check");
      expect((screen.getByTestId("editor") as HTMLTextAreaElement).value).toBe("# Steps\n\n- Read it all");
    });

    it("collapses from the header button", async () => {
      await open();
      fireEvent.click(screen.getByTestId("edit-skill-expand"));
      fireEvent.click(screen.getByTestId("edit-skill-collapse"));
      expect(screen.getByTestId("edit-skill-save")).toBeTruthy();
      expect(screen.queryByTestId("edit-skill-collapse")).toBeNull();
    });

    it("collapses on Escape without closing the dialog", async () => {
      await open();
      fireEvent.click(screen.getByTestId("edit-skill-expand"));
      fireEvent.keyDown(window, { key: "Escape" });
      expect(screen.getByTestId("edit-skill-save")).toBeTruthy();
      expect(onClose).not.toHaveBeenCalled();
    });

    it("leaves an Escape the editor took to it", async () => {
      await open();
      fireEvent.click(screen.getByTestId("edit-skill-expand"));
      const event = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });
      event.preventDefault();
      window.dispatchEvent(event);
      expect(screen.queryByTestId("edit-skill-save")).toBeNull();
    });
  });
});
