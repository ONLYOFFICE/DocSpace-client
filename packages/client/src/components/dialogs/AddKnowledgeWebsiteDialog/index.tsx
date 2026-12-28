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

import { useState } from "react";
import type React from "react";
import { observer } from "mobx-react";
import { useTranslation } from "react-i18next";

import {
  ModalDialog,
  ModalDialogType,
} from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { FieldContainer } from "@onlyoffice/apps-ui-kit/components/field-container";
import {
  InputType,
  TextInput,
} from "@onlyoffice/apps-ui-kit/components/text-input";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { addKnowledgeWebsite } from "@docspace/shared/api/rooms";

import { useStore } from "SRC_DIR/store/useStore";
import {
  MAX_WEBSITE_URL_LENGTH,
  parseWebsiteUrl,
} from "SRC_DIR/store/filesStore/knowledgeWebsites.helpers";

import styles from "./AddKnowledgeWebsiteDialog.module.scss";

// The scheme an address starts with: no text to translate.
const URL_PLACEHOLDER = "https://";

/** The largest length an input takes: in effect none. */
const UNLIMITED_INPUT_LENGTH = 2 ** 31 - 1;

type TError = "invalid" | "tooLong" | "exists" | "refused" | null;

type TRefusal = {
  response?: { status?: number; data?: { error?: { message?: string } } };
};

/**
 * Adds a public website to the open knowledge base: one address, which the
 * AI chats that use the knowledge base can then open. The server stores the
 * address only and never requests it.
 */
const AddKnowledgeWebsiteDialog = () => {
  const { t, ready } = useTranslation(["Common"]);

  const dialogsStore = useStore("dialogsStore");
  const filesStore = useStore("filesStore");
  const selectedFolderStore = useStore("selectedFolderStore");

  const [value, setValue] = useState("");
  const [error, setError] = useState<TError>(null);
  const [refusal, setRefusal] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const roomId = selectedFolderStore.id;

  const onClose = () => {
    if (isSaving) return;

    dialogsStore.setAddKnowledgeWebsiteDialogVisible(false);
  };

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setValue(e.target.value);
    if (error) setError(null);
  };

  const onAdd = async () => {
    if (isSaving || roomId === null || roomId === undefined) return;

    const parsed = parseWebsiteUrl(value);
    if ("error" in parsed) {
      setError(parsed.error);
      return;
    }
    const { url } = parsed;

    setIsSaving(true);

    try {
      const website = await addKnowledgeWebsite(roomId, url);

      // The list is still the knowledge base the website went to, and shows
      // all of it: a filtered list shows what the server matched, so the
      // website is not guessed into it, as the socket does not either.
      if (
        String(selectedFolderStore.id) === String(roomId) &&
        !filesStore.isFiltered
      ) {
        filesStore.addWebsite(website);
      }

      toastr.success(t("Common:WebsiteAdded"));
      dialogsStore.setAddKnowledgeWebsiteDialogVisible(false);
    } catch (err) {
      const response = (err as TRefusal)?.response;
      const message = response?.data?.error?.message;

      // The address passed the checks of the form, so a 400 is about what
      // only the server can tell: the host does not exist, is not allowed or
      // could not be reached. It says so in the portal's language, and the
      // dialog shows its words under the field.
      if (response?.status === 409) setError("exists");
      else if (response?.status === 400 && message) {
        setRefusal(message);
        setError("refused");
      } else toastr.error(err as Error);
    } finally {
      setIsSaving(false);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") onAdd();
  };

  return (
    <ModalDialog
      isLoading={!ready}
      visible
      onClose={onClose}
      displayType={ModalDialogType.modal}
      // An error of two lines makes the body taller than it opened.
      autoMaxHeight
      dataTestId="add_knowledge_website_dialog"
    >
      <ModalDialog.Header>{t("Common:AddPublicWebsite")}</ModalDialog.Header>
      <ModalDialog.Body>
        <div className={styles.content}>
          <Text>{t("Common:AddPublicWebsiteDescription")}</Text>
          <FieldContainer
            isVertical
            labelVisible
            labelText={t("Common:Address")}
            className={styles.field}
            hasError={!!error}
            errorMessage={
              error === "exists"
                ? t("Common:WebsiteAlreadyAdded")
                : error === "refused"
                  ? refusal
                  : error === "tooLong"
                  ? t("Common:WebsiteUrlTooLong", {
                      maxLength: MAX_WEBSITE_URL_LENGTH,
                    })
                  : t("Common:InvalidLink")
            }
            dataTestId="add_knowledge_website_field"
          >
            <TextInput
              name="website-url"
              type={InputType.text}
              scale
              isAutoFocussed
              value={value}
              onChange={onChange}
              onKeyDown={onKeyDown}
              placeholder={URL_PLACEHOLDER}
              // The field cuts what is longer than its limit, 255 unless
              // told, and the cut address would be added in place of the
              // typed one: it takes any length, which is checked on Add.
              maxLength={UNLIMITED_INPUT_LENGTH}
              isDisabled={isSaving}
              hasError={!!error}
              testId="add_knowledge_website_input"
            />
          </FieldContainer>
        </div>
      </ModalDialog.Body>
      <ModalDialog.Footer>
        <Button
          key="AddKnowledgeWebsiteAddBtn"
          label={t("Common:AddButton")}
          size={ButtonSize.normal}
          scale
          primary
          onClick={onAdd}
          isLoading={isSaving}
          isDisabled={value.trim().length === 0}
          testId="add_knowledge_website_add_button"
        />
        <Button
          key="AddKnowledgeWebsiteCancelBtn"
          label={t("Common:CancelButton")}
          size={ButtonSize.normal}
          scale
          onClick={onClose}
          isDisabled={isSaving}
          testId="add_knowledge_website_cancel_button"
        />
      </ModalDialog.Footer>
    </ModalDialog>
  );
};

export default observer(AddKnowledgeWebsiteDialog);
