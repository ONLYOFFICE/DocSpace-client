import { describe, expect, it } from "vitest";

import { FolderType, RoomsType } from "../enums";
import {
  buildSkillFile,
  findSkillFileProblem,
  getSkillNameByTitle,
  isSkillFile,
  freeSkillName,
  isValidSkillName,
  parseSkillFile,
  repairSkillText,
  toSkillCommand,
  toSkillName,
} from "./skillFile";

describe("skill files", () => {
  it("folds a title into a skill name as the AI service does", () => {
    expect(toSkillName("Sales report: Q3 <draft>")).toBe("sales-report-q3-draft");
    expect(toSkillName("  --Translate--  ")).toBe("translate");
    expect(toSkillName("a".repeat(80))).toHaveLength(64);
    expect(getSkillNameByTitle("Document summary.md")).toBe("document-summary");
    expect(toSkillCommand("document-summary")).toBe("/document-summary");
  });

  it("knows a skill by its extension and its room", () => {
    const skill = { fileExst: ".md", parentRoomType: FolderType.InstructionsRoom };
    expect(isSkillFile(skill)).toBe(true);
    expect(isSkillFile({ ...skill, fileExst: ".docx" })).toBe(false);
    expect(isSkillFile({ ...skill, parentRoomType: FolderType.KnowledgeRoom })).toBe(false);
  });

  it("knows a skill listed in the open skill set when the file names no room", () => {
    const file = { fileExst: ".md", folderId: 12 };
    const skillSet = { id: 12, roomType: RoomsType.InstructionsRoom };
    expect(isSkillFile(file)).toBe(false);
    expect(isSkillFile(file, skillSet)).toBe(true);
    expect(isSkillFile(file, { id: "12", parentRoomType: FolderType.InstructionsRoom })).toBe(true);
    expect(isSkillFile({ ...file, folderId: 13 }, skillSet)).toBe(false);
    expect(isSkillFile(file, { id: 12, roomType: RoomsType.CustomRoom })).toBe(false);
    expect(isSkillFile({ ...file, fileExst: ".docx" }, skillSet)).toBe(false);
  });

  it("reads the name, the description and the instructions", () => {
    expect(
      parseSkillFile('---\nname: "clause-check"\ndescription: "Checks \\"risky\\" clauses"\n---\n\n# Steps\n1. Read\n'),
    ).toEqual({ name: "clause-check", description: 'Checks "risky" clauses', body: "# Steps\n1. Read" });
  });

  it("reads plain, single-quoted and Windows-ended frontmatter", () => {
    expect(parseSkillFile("---\r\nname: translate\r\ndescription: 'To German'\r\n---\r\nDo it")).toEqual({
      name: "translate",
      description: "To German",
      body: "Do it",
    });
  });

  // The Files service reads the frontmatter as YAML, where this is a comment.
  it("leaves out a comment after a value, and keeps a # that is part of it", () => {
    const read = (frontmatter: string) => parseSkillFile(`---\n${frontmatter}\n---\nDo it`);
    expect(read("name: pdf-tools # the command\ndescription: Works with PDF").name).toBe("pdf-tools");
    expect(read('name: "pdf-tools" # the command\ndescription: x').name).toBe("pdf-tools");
    expect(read("name: x\ndescription: Reviews C# code").description).toBe("Reviews C# code");
    expect(read('name: x\ndescription: "Fix # first"').description).toBe("Fix # first");
    expect(read("name: x\ndescription: Reads the file # internal note\n  and sums it up").description).toBe(
      "Reads the file and sums it up",
    );
  });

  it("knows the names the Files service takes", () => {
    expect(isValidSkillName("pdf-tools")).toBe(true);
    expect(isValidSkillName("отчёт-q3")).toBe(true);
    for (const name of ["", "PDF", "pdf--tools", "-pdf", "pdf-", "pdf tools", "pdf-tools # x", "a".repeat(65)])
      expect(isValidSkillName(name)).toBe(false);
  });

  it("numbers a name a skill of the set already carries", () => {
    expect(freeSkillName("new-skill", ["other"])).toBe("new-skill");
    expect(freeSkillName("new-skill", ["new-skill", "new-skill-2"])).toBe("new-skill-3");
    const long = `${"a".repeat(61)}-bc`;
    expect(freeSkillName(long, [long])).toBe(`${"a".repeat(61)}-2`);
    expect(freeSkillName("", [""])).toBe("");
  });

  it("keeps the indentation a line of a literal description adds to the block's", () => {
    expect(
      parseSkillFile("---\nname: review\ndescription: |\n  Reviews:\n    - clauses\n\n  Done.\n---\nDo it").description,
    ).toBe("Reviews:\n  - clauses\n\nDone.");
  });

  it("reads a description written over several lines", () => {
    expect(
      parseSkillFile("---\nname: review\ndescription: >\n  Reviews a contract\n  for risky clauses.\n---\nDo it").description,
    ).toBe("Reviews a contract for risky clauses.");
    expect(
      parseSkillFile("---\nname: review\ndescription: |-\n  Reviews a contract\n  for risky clauses.\n---\nDo it").description,
    ).toBe("Reviews a contract\nfor risky clauses.");
    expect(
      parseSkillFile("---\nname: review\ndescription: Reviews a contract\n  for risky clauses.\n---\nDo it").description,
    ).toBe("Reviews a contract for risky clauses.");
  });

  it("keeps the frontmatter it does not edit when a file is read and written again", () => {
    const source =
      "---\nname: review\n# who may run it\nallowed-tools:\n  - Read\n  - Grep\ndescription: >\n  Reviews a contract\n  for risky clauses.\nlicense: MIT\nmetadata:\n  author: legal\n\n---\n\n# Steps\n";
    const skill = parseSkillFile(source);
    expect(skill).toEqual({
      name: "review",
      description: "Reviews a contract for risky clauses.",
      body: "# Steps",
      extra: "# who may run it\nallowed-tools:\n  - Read\n  - Grep\nlicense: MIT\nmetadata:\n  author: legal",
    });

    const written = buildSkillFile({ ...skill, description: "Reviews an NDA" });
    expect(written).toBe(
      '---\nname: "review"\ndescription: "Reviews an NDA"\n# who may run it\nallowed-tools:\n  - Read\n  - Grep\nlicense: MIT\nmetadata:\n  author: legal\n---\n\n# Steps\n',
    );
    expect(parseSkillFile(written)).toEqual({ ...skill, description: "Reviews an NDA" });
  });

  it("takes a file without a frontmatter as instructions only", () => {
    expect(parseSkillFile("Just text")).toEqual({ name: "", description: "", body: "Just text" });
  });

  it("writes a file that reads back the same, with a one-line description", () => {
    const skill = { name: "clause-check", description: "Checks\nclauses: all", body: "# Steps" };
    const text = buildSkillFile(skill);
    expect(text).toBe('---\nname: "clause-check"\ndescription: "Checks clauses: all"\n---\n\n# Steps\n');
    expect(parseSkillFile(text)).toEqual({ ...skill, description: "Checks clauses: all" });
  });
});

describe("skill files the Files service refuses", () => {
  const ok = (head: string) => `---\n${head}\n---\n\n# Steps\n`;

  it.each([
    ["quoted fields", ok('name: "pdf-review"\ndescription: "Use when asked: review a PDF"')],
    ["plain fields", ok("name: pdf-review\ndescription: Reviews a PDF")],
    ["a folded description", ok("name: pdf-review\ndescription: >\n  Reviews a PDF:\n  layout, fonts")],
    ["other fields", ok("name: pdf-review\ndescription: Reviews\nallowed-tools: [Read, Grep]\nlicense: MIT")],
    ["Windows line ends and a BOM", "\uFEFF---\r\nname: a\r\ndescription: b\r\n---\r\n"],
    ["a closing line at the end", "---\nname: a\ndescription: b\n---"],
  ])("takes %s", (_, text) => {
    expect(findSkillFileProblem(text)).toBeNull();
  });

  it.each([
    ["no frontmatter", "# PDF review\n\nSteps"],
    ["a code fence around it", "```markdown\n---\nname: a\ndescription: b\n---\n```"],
    ["a blank line before it", "\n---\nname: a\ndescription: b\n---\n"],
    ["a space after the opening line", "--- \nname: a\ndescription: b\n---\n"],
    ["no closing line", "---\nname: a\ndescription: b\n"],
    ["an empty frontmatter", "---\n---\n"],
    ["a colon in a plain description", ok("name: a\ndescription: Use when asked: review")],
    ["a colon on a continued line", ok("name: a\ndescription: Reviews\n  when asked: review")],
    ["a backtick first", ok("name: a\ndescription: `pdf` review")],
    ["text after a quoted value", ok('name: a\ndescription: "Review" PDFs')],
    ["a line that is no key", ok("name: a\ndescription: b\njust text")],
    ["a key written twice", ok("name: a\nname: b\ndescription: c")],
    ["a tab for indentation", ok("name: a\ndescription: >\n\tb")],
  ])("calls %s a broken frontmatter", (_, text) => {
    expect(findSkillFileProblem(text)).toBe("frontmatter");
  });

  it.each([
    ["no name", ok("description: b")],
    ["capitals", ok("name: PDF Review\ndescription: b")],
    ["an underscore", ok("name: pdf_review\ndescription: b")],
  ])("calls %s a wrong name", (_, text) => {
    expect(findSkillFileProblem(text)).toBe("name");
  });

  it.each([
    ["no description", ok("name: a")],
    ["an XML tag", ok("name: a\ndescription: Use <tool>Read</tool>")],
    ["too long a description", ok(`name: a\ndescription: ${"x".repeat(1025)}`)],
  ])("calls %s a wrong description", (_, text) => {
    expect(findSkillFileProblem(text)).toBe("description");
  });
});

describe("a skill file as an assistant hands it over", () => {
  const fixed = "---\nname: a\ndescription: b\n---\n# Steps";

  it("takes it out of the answer and the code fence around it", () => {
    const text = "Here is the skill:\n\n```markdown\n---\nname: a\ndescription: b\n---\n# Steps\n```\n\nSave it as a.md";
    expect(repairSkillText(text)).toBe(fixed);
  });

  it("keeps the code blocks of its instructions inside the fence", () => {
    const text = "```markdown\n---\nname: a\ndescription: b\n---\n```bash\nls\n```\n```\n";
    expect(repairSkillText(text)).toBe("---\nname: a\ndescription: b\n---\n```bash\nls\n```");
  });

  it("drops the blank lines before it and the spaces after its delimiters", () => {
    expect(repairSkillText("\n\n--- \nname: a\ndescription: b\n---  \n# Steps")).toBe(fixed);
  });

  it("gives the delimiters back to fields copied without them", () => {
    expect(repairSkillText("name: a\ndescription: b\n# Steps")).toBe(fixed);
  });

  it("leaves a file without a frontmatter as it is", () => {
    expect(repairSkillText("# Steps\n\nname: a")).toBe("# Steps\n\nname: a");
  });

  it("is read by parseSkillFile with the frontmatter found", () => {
    const skill = parseSkillFile(repairSkillText("```md\n---\nname: a\ndescription: Use when: b\n---\n# Steps\n```"));
    expect(skill).toMatchObject({ name: "a", description: "Use when: b", body: "# Steps" });
  });
});
