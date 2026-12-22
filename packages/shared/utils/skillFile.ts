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

import { FolderType, RoomsType } from "../enums";

/**
 * A skill is a Markdown file of an Instructions room (a skill set): a
 * frontmatter with its `name` and `description`, then its instructions. The
 * name is what the chat calls the skill by (`/name`); the AI service derives
 * it from the title when it creates the file, and `toSkillName` here folds
 * a title the same way.
 */

export const SKILL_EXTENSION = ".md";

/** `MAX_NAME_LENGTH` of the AI service's skill names. */
export const SKILL_NAME_MAX_LENGTH = 64;

export type TSkillFile = {
  name: string;
  description: string;
  /** The instructions: the file after its frontmatter. */
  body: string;
  /**
   * The frontmatter lines that are neither the name nor the description
   * (`license`, `allowed-tools`, a comment, ...), as the file has them, so a
   * file read and written again keeps them. Absent when there are none.
   */
  extra?: string;
};

// The characters `SkillFrontmatter.NameRegex` of the Files service takes.
const NAME_CHAR = /[\p{Ll}\p{Lo}\p{Nd}]/u;

/** Lower-cased, every run of other characters folded into one hyphen, as the AI service names a skill. */
export const toSkillName = (title: string): string => {
  let name = "";
  for (const ch of title.normalize("NFKC").toLowerCase()) {
    const next = NAME_CHAR.test(ch) ? ch : "-";
    if (next === "-" && (name === "" || name.endsWith("-"))) continue;
    if (name.length + next.length > SKILL_NAME_MAX_LENGTH) break;
    name += next;
  }
  return name.replace(/-+$/, "");
};

// `SkillFrontmatter.NameRegex` of the Files service.
const VALID_NAME = /^[\p{Ll}\p{Lo}\p{Nd}]+(?:-[\p{Ll}\p{Lo}\p{Nd}]+)*$/u;

/** Whether the Files service takes the name: letters, digits and single hyphens between them, within the limit. */
export const isValidSkillName = (name: string): boolean =>
  name.length <= SKILL_NAME_MAX_LENGTH && VALID_NAME.test(name);

/**
 * A name no skill of the set carries: `name` itself, else `name-2`, `name-3`
 * and so on, the name cut so the number fits. The Files service refuses a
 * second skill of one name in a set, and the AI service numbers a taken
 * name the same way when it creates a skill.
 */
export const freeSkillName = (name: string, taken: readonly string[]): string => {
  if (!name || !taken.includes(name)) return name;
  for (let n = 2; ; n += 1) {
    const suffix = `-${n}`;
    const candidate = name.slice(0, SKILL_NAME_MAX_LENGTH - suffix.length).replace(/-+$/, "") + suffix;
    if (!taken.includes(candidate)) return candidate;
  }
};

/** The name a skill file is called by when its frontmatter is not at hand: its title without the extension. */
export const getSkillNameByTitle = (title: string): string =>
  toSkillName(
    title.toLowerCase().endsWith(SKILL_EXTENSION)
      ? title.slice(0, -SKILL_EXTENSION.length)
      : title,
  );

/** Reads the text of a skill file with the caller's session. */
export const readSkillText = async (file: { viewUrl: string }) => {
  const response = await fetch(file.viewUrl);
  if (!response.ok) throw new Error(response.statusText);
  return response.text();
};

/** What the user types in the chat to call the skill. */
export const toSkillCommand = (name: string): string => `/${name}`;

/** The folder the list is open on, as far as telling a skill needs it. */
export type TSkillFolder = {
  id?: number | string | null;
  roomType?: RoomsType | null;
  parentRoomType?: FolderType | null;
};

/**
 * A file of an Instructions room that the chat reads as a skill. The file
 * says what room it is in only when the server sends it so; a file listed
 * in the open folder is also told by that folder being a skill set.
 */
export const isSkillFile = (
  item: {
    fileExst?: string;
    folderId?: number | string;
    parentRoomType?: FolderType | null;
  },
  openFolder?: TSkillFolder | null,
): boolean => {
  if (item.fileExst?.toLowerCase() !== SKILL_EXTENSION) return false;
  if (item.parentRoomType === FolderType.InstructionsRoom) return true;
  if (!openFolder) return false;
  const isSkillSet =
    openFolder.roomType === RoomsType.InstructionsRoom ||
    openFolder.parentRoomType === FolderType.InstructionsRoom;
  return (
    isSkillSet &&
    item.folderId !== undefined &&
    String(item.folderId) === String(openFolder.id)
  );
};

const unquote = (value: string): string => {
  const trimmed = value.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length > 1) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (typeof parsed === "string") return parsed;
    } catch {
      // Not a JSON string: taken without its quotes below.
    }
    return trimmed.slice(1, -1);
  }
  if (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length > 1)
    return trimmed.slice(1, -1);
  return trimmed;
};

/**
 * A value without the YAML comment after it: `pdf-tools # the command`. In a
 * plain value a `#` after a space starts a comment; after a quoted value
 * anything that follows the closing quote is one.
 */
const stripComment = (value: string): string => {
  const trimmed = value.trim();
  const quoted = /^("(?:[^"\\]|\\.)*"|'(?:[^']|'')*')\s+#.*$/.exec(trimmed);
  if (quoted) return quoted[1];
  if (trimmed.startsWith('"') || trimmed.startsWith("'")) return trimmed;
  return trimmed.replace(/(^|\s+)#.*$/, "");
};

/** A key at the start of a frontmatter line: `name:`, `allowed-tools:`. */
const KEY_LINE = /^([A-Za-z_][\w-]*)[ \t]*:(.*)$/;

/** The header of a YAML block scalar: `|` or `>`, with its optional chomping and indentation marks. */
const BLOCK_SCALAR = /^([|>])[+\-\d]*$/;

/**
 * The value of a field written over several lines. A literal block (`|`)
 * keeps its line breaks and a folded one (`>`) reads as one paragraph, as
 * does a plain value continued on indented lines.
 */
const readValue = (inline: string, continuation: string[]): string => {
  const head = inline.trim();
  const block = BLOCK_SCALAR.exec(head);
  const lines = continuation.map((line) => line.trim());
  if (block?.[1] === "|") {
    // The indentation the lines share is the block's own; what a line adds
    // to it belongs to the text.
    const indent = Math.min(
      ...continuation
        .filter((line) => line.trim())
        .map((line) => line.length - line.trimStart().length),
    );
    return continuation
      .map((line) => (line.trim() ? line.slice(indent).trimEnd() : ""))
      .join("\n")
      .trim();
  }
  if (block) return lines.filter(Boolean).join(" ").trim();
  if (!lines.some(Boolean)) return unquote(stripComment(head));
  // A quoted value may run over the lines with a `#` inside: left as it is.
  const isQuoted = head.startsWith('"') || head.startsWith("'");
  const parts = isQuoted ? [head, ...lines] : [head, ...lines].map(stripComment);
  return unquote(parts.filter(Boolean).join(" "));
};

/**
 * Reads a skill file. A file without a frontmatter is all instructions. The
 * `name` and the `description` are read whether they are written on one
 * line or over several; every other line of the frontmatter is kept as it
 * is in `extra`.
 */
export const parseSkillFile = (text: string): TSkillFile => {
  const source = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(source);
  if (!match) return { name: "", description: "", body: source.trim() };

  const fields: Record<string, string> = {};
  const extra: string[] = [];
  const lines = match[1].split("\n");
  for (let i = 0; i < lines.length; ) {
    const key = KEY_LINE.exec(lines[i]);
    // The lines of the entry: everything up to the next line that starts at
    // the margin, which is the next key or a comment.
    let end = i + 1;
    while (end < lines.length && (lines[end] === "" || /^[ \t]/.test(lines[end]))) end += 1;
    if (key && (key[1] === "name" || key[1] === "description")) {
      fields[key[1]] = readValue(key[2], lines.slice(i + 1, end));
    } else {
      extra.push(...lines.slice(i, end));
    }
    i = end;
  }
  while (extra.length && extra[extra.length - 1].trim() === "") extra.pop();

  return {
    name: fields.name ?? "",
    description: fields.description ?? "",
    body: source.slice(match[0].length).trim(),
    ...(extra.some((line) => line.trim() !== "") ? { extra: extra.join("\n") } : {}),
  };
};

/** `MaxDescriptionLength` of the Files service's skill descriptions. */
export const SKILL_DESCRIPTION_MAX_LENGTH = 1024;

/** What the Files service would refuse a skill file for. */
export type TSkillFileProblem = "frontmatter" | "name" | "description";

/** The characters a plain YAML value cannot start with. */
const YAML_INDICATOR = /^(?:[[\]{}#&*!%@`,'"|>]|[-?:](?:\s|$))/;

/** An XML tag, which the Files service refuses in a description. */
const XML_TAG = /<\/?[A-Za-z][^>]*>/;

/** Whether a value the frontmatter writes after `key:` reads as YAML. */
const isYamlValue = (inline: string, continuation: string[]): boolean => {
  const value = inline.trim();
  if (!value) return true;
  if (value.startsWith('"'))
    return /^"(?:[^"\\]|\\.)*"(?:\s+#.*)?$/.test([value, ...continuation.map((line) => line.trim())].join(" "));
  if (value.startsWith("'"))
    return /^'(?:[^']|'')*'(?:\s+#.*)?$/.test([value, ...continuation.map((line) => line.trim())].join(" "));
  if (BLOCK_SCALAR.test(value)) return true;
  // A flow list or map (`allowed-tools: [Read, Grep]`) is YAML the check
  // below cannot read: it is left to the Files service.
  if (value.startsWith("[") || value.startsWith("{")) return true;
  if (YAML_INDICATOR.test(value)) return false;
  // `: ` inside a plain value starts a map YAML does not allow there.
  return ![value, ...continuation].some((line) => /:(?:\s|$)/.test(stripComment(line)));
};

/**
 * What the Files service would refuse the file for as a skill, or null when
 * it reads it: a frontmatter at the very start of the file, between two
 * lines of `---`, that is YAML, with a valid `name` and `description`. It
 * reads the frontmatter the way the service does as far as files written by
 * hand or by an assistant go wrong; a file it calls fine may still be
 * refused for what it does not check (a flow list of another field).
 */
export const findSkillFileProblem = (text: string): TSkillFileProblem | null => {
  const source = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const match = /^---\n([\s\S]*?)\n?^---$/m.exec(source);
  if (!match || match.index !== 0 || !match[1].trim()) return "frontmatter";

  const lines = match[1].split("\n");
  // YAML takes no tab in an indentation.
  if (lines.some((line) => /^[ \t]*\t/.test(line) && line.trim())) return "frontmatter";
  const keys = new Set<string>();
  for (let i = 0; i < lines.length; ) {
    let end = i + 1;
    while (end < lines.length && (lines[end] === "" || /^[ \t]/.test(lines[end]))) end += 1;
    const line = lines[i];
    if (line.trim() === "" || line.startsWith("#")) {
      i += 1;
      continue;
    }
    // Every entry of the frontmatter starts at the margin with a key.
    const key = KEY_LINE.exec(line);
    if (!key || keys.has(key[1])) return "frontmatter";
    keys.add(key[1]);
    if (!isYamlValue(key[2], lines.slice(i + 1, end).filter((item) => item.trim()))) return "frontmatter";
    i = end;
  }

  const { name, description } = parseSkillFile(source);
  if (!name.trim() || !isValidSkillName(name.trim())) return "name";
  const trimmed = description.trim();
  if (!trimmed || trimmed.length > SKILL_DESCRIPTION_MAX_LENGTH || XML_TAG.test(trimmed)) return "description";
  return null;
};

/**
 * The text of a skill file as an assistant often hands it over, made ready
 * for `parseSkillFile`:
 * - a file pasted with the answer around it, in a code fence, is taken out
 *   of the fence (up to its last closing line, so the code blocks of the
 *   instructions stay in);
 * - blank lines before the frontmatter and spaces after its `---` go;
 * - a frontmatter that lost its `---` lines (copied from the rendered
 *   answer, where they draw a rule) gets them back when the file starts
 *   with its `name:` or `description:`.
 * A file without a frontmatter is left as it is: all instructions.
 */
export const repairSkillText = (text: string): string => {
  let source = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/^(?:[ \t]*\n)+/, "");
  if (!source.startsWith("---")) {
    const fenced = /(?:^|\n)(`{3,}|~{3,})[\w-]*[ \t]*\n(?:[ \t]*\n)*(---[ \t]*\n[\s\S]*)\n\1[ \t]*(?:\n|$)/.exec(source);
    if (fenced) source = fenced[2];
  }
  const match = /^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/.exec(source);
  if (match) return `---\n${match[1]}\n---\n${source.slice(match[0].length)}`;

  // The fields at the top without their delimiters: up to the first blank line.
  const head = /^((?:(?:name|description)[ \t]*:.*\n?)(?:(?:[A-Za-z_][\w-]*[ \t]*:.*|[ \t]+\S.*)\n?)*)/.exec(source);
  if (head && /^name[ \t]*:/m.test(head[1]) && /^description[ \t]*:/m.test(head[1]))
    return `---\n${head[1].replace(/\n$/, "")}\n---\n${source.slice(head[1].length)}`;
  return source;
};

/**
 * Writes a skill file the way the AI service does: quoted one-line fields,
 * then the instructions. The other frontmatter lines a file was read with
 * (`extra`) follow the two fields unchanged.
 */
export const buildSkillFile = ({ name, description, body, extra }: TSkillFile) =>
  `---\nname: ${JSON.stringify(name)}\ndescription: ${JSON.stringify(
    description.replace(/\s+/g, " ").trim(),
  )}\n${extra ? `${extra}\n` : ""}---\n\n${body.trim()}\n`;
