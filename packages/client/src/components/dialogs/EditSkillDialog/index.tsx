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

import React from "react";
import { inject, observer } from "mobx-react";
import { useTranslation } from "react-i18next";

import { ModalDialog, ModalDialogType } from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { IconButton } from "@onlyoffice/apps-ui-kit/components/icon-button";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { insertFile, updateFile, updateFileStream } from "@docspace/shared/api/files";
import type { TFile } from "@docspace/shared/api/files/types";
import { getAiProjectSkills } from "@docspace/shared/api/ai/projects";
import {
  buildSkillFile,
  freeSkillName,
  isValidSkillName,
  parseSkillFile,
  readSkillText,
  repairSkillText,
  SKILL_EXTENSION,
  toSkillName,
} from "@docspace/shared/utils/skillFile";

import CollapseIcon from "PUBLIC_DIR/images/icons/17/collapse.svg";

import SkillForm from "./SkillForm";

import styles from "./EditSkillDialog.module.scss";

// The Markdown renderer is loaded with the dialog, not with the panels.
const SkillPreview = React.lazy(() => import("./SkillPreview"));

/** The file's title without its extension: what the skill is named in the list. */
const titleOf = (file: Pick<TFile, "title">) =>
  file.title.toLowerCase().endsWith(SKILL_EXTENSION)
    ? file.title.slice(0, -SKILL_EXTENSION.length)
    : file.title;

type EditSkillDialogProps = {
  file?: TFile | null;
  /** The skill set a new skill is created in: the dialog opens empty. */
  folderId?: number | string | null;
  /**
   * A Markdown file the skill set refused to take by copy or move, its
   * frontmatter wrong or missing: its text opens in the form of a new skill
   * of the set (`folderId`), and the save creates that skill. The file itself
   * stays where it is.
   */
  sourceFile?: TFile | null;
  /** Opened by "View instructions": the instructions alone, laid out as they read, not to be changed. */
  readOnly?: boolean;
  onClose?: () => void;
  refreshFiles?: () => Promise<unknown>;
  /** Drops what the list and the Info panel read of the skill, so they read it again. */
  forgetSkill?: (id: number | string) => void;
};

/**
 * Creates a skill in a skill set ("New skill", opened empty) or edits one: its name, which is also the file's title
 * and gives the command the chat calls it by, its description, which tells
 * the assistant when to use the skill on its own, and its instructions. The
 * file is rewritten in place as a new version and renamed when the name
 * changed; the Files service checks the frontmatter and names what it
 * refuses.
 */
const EditSkillDialog = ({
  file,
  folderId = null,
  sourceFile = null,
  readOnly = false,
  onClose,
  refreshFiles,
  forgetSkill,
}: EditSkillDialogProps) => {
  const { t } = useTranslation(["Common"]);

  const isNew = !file && folderId !== null;
  // The file the form is filled from: the skill edited, or the file being fixed.
  const readFile = file ?? (isNew ? sourceFile : null);
  // A new skill has nothing to read: its form opens at once.
  const [isLoading, setIsLoading] = React.useState(!!readFile);
  const [isFailed, setIsFailed] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  // "Edit" in the instructions view turns the same dialog into the form.
  const [isViewing, setIsViewing] = React.useState(readOnly);
  // A new skill opens with a name to change and the instructions laid out
  // the way a skill is written. Its description is left empty, with a hint
  // of what to write: text put there would be saved as it is.
  const [name, setName] = React.useState(() =>
    readFile ? titleOf(readFile) : isNew ? t("Common:NewSkill") : "",
  );
  const [description, setDescription] = React.useState("");
  const [body, setBody] = React.useState(() =>
    isNew && !readFile ? t("Common:SkillTemplateInstructions") : "",
  );
  // The name is not called wrong before the user has changed it.
  const [isNameChanged, setIsNameChanged] = React.useState(false);
  // The instructions over the whole dialog: its header names them, and Done
  // in its footer brings the form back.
  const [isExpanded, setIsExpanded] = React.useState(false);
  // The frontmatter the dialog does not edit (`license`, `allowed-tools`,
  // ...): written back as the file had it.
  const extraRef = React.useRef<string | undefined>(undefined);
  // The name the file calls its skill by. A file brought from elsewhere can
  // carry one its title does not spell (`SKILL.md` named `pdf-tools`), and
  // the chat calls the skill by it: it is kept until the user renames the skill.
  const [savedName, setSavedName] = React.useState("");
  // The names the other skills of the set carry. The Files service refuses
  // a second skill of one name, so a name taken there gets a number
  // (`new-skill-2`) and the command shown is the one the save will give.
  const [takenNames, setTakenNames] = React.useState<string[]>([]);
  const setId = file ? file.folderId : folderId;
  const fileId = file?.id;

  React.useEffect(() => {
    if (setId === null || setId === undefined) return undefined;
    let cancelled = false;
    getAiProjectSkills(Number(setId))
      .then((rooms) => {
        if (cancelled) return;
        setTakenNames(
          rooms
            .flatMap((room) => room.skills)
            .filter((skill) => fileId === undefined || String(skill.id) !== String(fileId))
            .map((skill) => skill.name),
        );
      })
      // Unread, no name is known to be taken: the Files service still
      // refuses one that is, and says so.
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [setId, fileId]);

  React.useEffect(() => {
    if (!readFile) return undefined;
    let cancelled = false;
    readSkillText(readFile)
      .then((text) => {
        if (cancelled) return;
        // A file being fixed is read as an assistant handed it over: out of
        // its code fence, its frontmatter put back at the top.
        const skill = parseSkillFile(file ? text : repairSkillText(text));
        extraRef.current = skill.extra;
        setSavedName(skill.name);
        setDescription(skill.description);
        setBody(skill.body);
        setIsLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setIsFailed(true);
        setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [readFile, file]);

  // Expanded, Escape brings the form back instead of closing the dialog;
  // a key the editor took (its search panel) is left to it.
  React.useEffect(() => {
    if (!isExpanded) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      setIsExpanded(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isExpanded]);

  if (!file && !isNew) return null;

  const canEdit = !!file?.security?.Edit && !!file?.security?.Rename;

  if (isViewing && file)
    return (
      <ModalDialog
        visible
        displayType={ModalDialogType.modal}
        autoMaxHeight
        className={styles.dialog}
        onClose={onClose}
        dataTestId="view-skill-dialog"
      >
        <ModalDialog.Header>{titleOf(file)}</ModalDialog.Header>
        <ModalDialog.Body>
          {isFailed ? (
            <Text className={styles.message} data-testid="edit-skill-error">
              {t("Common:SomethingWentWrong")}
            </Text>
          ) : (
            <div className={styles.body}>
              {isLoading ? null : (
                <React.Suspense fallback={null}>
                  <SkillPreview value={body} />
                </React.Suspense>
              )}
            </div>
          )}
        </ModalDialog.Body>
        <ModalDialog.Footer>
          {canEdit && !isFailed ? (
            <Button
              label={t("Common:EditButton")}
              size={ButtonSize.normal}
              primary
              onClick={() => setIsViewing(false)}
              isDisabled={isLoading}
              testId="view-skill-edit"
            />
          ) : null}
          <Button
            label={t("Common:CloseButton")}
            size={ButtonSize.normal}
            onClick={onClose}
            testId="view-skill-close"
          />
        </ModalDialog.Footer>
      </ModalDialog>
    );

  const isRenamed = !readFile || name.trim() !== titleOf(readFile);
  // A name the Files service would refuse (a file written by hand) is not
  // kept: the save would fail until the skill is renamed. A file being fixed
  // keeps its name only while no skill of the set carries it.
  const keptName =
    !isRenamed && isValidSkillName(savedName) && (file || !takenNames.includes(savedName))
      ? savedName
      : "";
  const skillName = keptName || freeSkillName(toSkillName(name), takenNames);
  const isValidName = skillName !== "";
  const canSave = !isLoading && !isFailed && isValidName && description.trim() !== "" && !isSaving;

  const onSave = async () => {
    if (!canSave) return;
    setIsSaving(true);
    try {
      const text = buildSkillFile({ name: skillName, description, body, extra: extraRef.current });
      const title = name.trim();
      if (file) {
        await updateFileStream(file.id, new File([text], file.title, { type: "text/markdown" }), false, true);
        if (title !== titleOf(file)) await updateFile(file.id, `${title}${SKILL_EXTENSION}`);
        forgetSkill?.(file.id);
      } else {
        // The Files service checks the frontmatter and the set's skill limit.
        await insertFile(folderId as number | string, `${title}${SKILL_EXTENSION}`, new Blob([text], { type: "text/markdown" }));
      }
      await refreshFiles?.();
      toastr.success(t("Common:SkillSaved"));
      onClose?.();
    } catch (e) {
      toastr.error(e as Error);
      setIsSaving(false);
    }
  };

  // A skill is written and edited in the modal its instructions are read
  // in: one that takes most of the window, so the instructions have room.
  return (
    <ModalDialog
      visible
      displayType={ModalDialogType.modal}
      autoMaxHeight
      className={isExpanded ? `${styles.dialog} ${styles.dialogExpanded}` : styles.dialog}
      withForm
      onSubmit={(e) => {
        e.preventDefault();
        void onSave();
      }}
      onClose={onClose}
      // Expanded, the cross gives way to the collapse button, and neither
      // Escape nor the backdrop closes the dialog with the form out of sight.
      isCloseable={!isSaving && !isExpanded}
      headerComponent={
        isExpanded ? (
          <IconButton
            className={styles.collapseButton}
            iconNode={<CollapseIcon />}
            size={17}
            isClickable
            isStroke
            onClick={() => setIsExpanded(false)}
            dataTestId="edit-skill-collapse"
          />
        ) : undefined
      }
      dataTestId="edit-skill-dialog"
    >
      <ModalDialog.Header>
        {isExpanded ? (
          <>
            {t("Common:SkillInstructions")}
            <span className={styles.headerNote}>{name.trim()}</span>
          </>
        ) : isNew && !sourceFile ? (
          t("Common:NewSkill")
        ) : (
          t("Common:EditSkill")
        )}
      </ModalDialog.Header>
      <ModalDialog.Body>
        {isFailed ? (
          <Text className={styles.message} data-testid="edit-skill-error">
            {t("Common:SomethingWentWrong")}
          </Text>
        ) : (
          <SkillForm
            name={name}
            skillName={skillName}
            onNameChange={(value) => {
              setName(value);
              setIsNameChanged(true);
            }}
            isNameChanged={isNameChanged}
            description={description}
            onDescriptionChange={setDescription}
            body={body}
            onBodyChange={setBody}
            isLoading={isLoading}
            isSaving={isSaving}
            isExpanded={isExpanded}
            onExpand={() => setIsExpanded(true)}
          />
        )}
      </ModalDialog.Body>
      {isExpanded ? (
        <ModalDialog.Footer>
          <Text
            fontSize="12px"
            lineHeight="16px"
            className={styles.hint}
            data-testid="edit-skill-markdown-note"
          >
            {t("Common:MarkdownSupported")}
          </Text>
          <Button
            label={t("Common:Done")}
            size={ButtonSize.normal}
            primary
            onClick={() => setIsExpanded(false)}
            testId="edit-skill-done"
          />
        </ModalDialog.Footer>
      ) : (
        <ModalDialog.Footer>
          <Button
            label={t("Common:SaveButton")}
            size={ButtonSize.normal}
            primary
            type="submit"
            isLoading={isSaving}
            isDisabled={!canSave}
            testId="edit-skill-save"
          />
          <Button
            label={t("Common:CancelButton")}
            size={ButtonSize.normal}
            onClick={onClose}
            isDisabled={isSaving}
            testId="edit-skill-cancel"
          />
        </ModalDialog.Footer>
      )}
    </ModalDialog>
  );
};

export { EditSkillDialog as PureEditSkillDialog };

export default inject(({ dialogsStore, filesStore, skillsStore }: TStore) => ({
  file: dialogsStore.editSkillFile,
  folderId: dialogsStore.newSkillFolderId ?? dialogsStore.fixSkillFile?.folderId ?? null,
  sourceFile: dialogsStore.fixSkillFile?.file ?? null,
  readOnly: dialogsStore.editSkillReadOnly,
  onClose: () => {
    dialogsStore.setEditSkillFile(null);
    dialogsStore.setNewSkillFolderId(null);
    dialogsStore.setFixSkillFile(null);
  },
  refreshFiles: filesStore.refreshFiles,
  forgetSkill: skillsStore.forget,
}))(observer(EditSkillDialog));
