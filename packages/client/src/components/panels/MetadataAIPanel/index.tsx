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
import { observer } from "mobx-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";

import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { Checkbox } from "@onlyoffice/apps-ui-kit/components/checkbox";
import { Loader, LoaderTypes } from "@onlyoffice/apps-ui-kit/components/loader";
import {
  ModalDialog,
  ModalDialogType,
} from "@onlyoffice/apps-ui-kit/components/modal-dialog";
import { getServiceLimitDescription } from "@docspace/shared/utils/ai";

import type { TMetadataSelection } from "SRC_DIR/pages/Home/InfoPanel/Body/views/Metadata/types";
import ClientSimpleTopUpDialog from "SRC_DIR/components/EmptyContainer/sub-components/EmptyViewContainer/ClientSimpleTopUpDialog";
import { useStore } from "SRC_DIR/store/useStore";

import { useMetadataAIPanel } from "./hooks/useMetadataAIPanel";
import { useScrollToTop } from "./hooks/useScrollToTop";
import { useUndoShortcut } from "./hooks/useUndoShortcut";
import type { TMetadataAIMode } from "./types";
import { isSameEntry } from "./utils";
import AICallout from "./sub-components/AICallout";
import AINotice from "./sub-components/AINotice";
import AIPrompt from "./sub-components/AIPrompt";
import CustomFieldList from "./sub-components/CustomFieldList";
import FillForms from "./sub-components/FillForms";
import ReviewNotes from "./sub-components/ReviewNotes";
import styles from "./MetadataAIPanel.module.scss";

type MetadataAIDialogProps = {
  item: TMetadataSelection;
  mode: TMetadataAIMode;
  onClose: () => void;
  onSaved: () => void;
};

const MetadataAIDialog = ({
  item,
  mode,
  onClose,
  onSaved,
}: MetadataAIDialogProps) => {
  const { t } = useTranslation(["Metadata", "Files", "Common"]);
  const { isAdmin, language } = useStore("authStore");
  const { isPayer } = useStore("paymentStore");
  const navigate = useNavigate();

  const {
    phase,
    metadata,
    forms,
    drafts,
    summary,
    error,
    aiBlock,
    isSaving,
    canSave,
    prompt,
    overwrite,
    model,
    setPrompt,
    setOverwrite,
    runAI,
    setInput,
    changeDraft,
    removeDraft,
    revertField,
    revertCustomField,
    undo,
    redo,
    discard,
    save,
  } = useMetadataAIPanel({ item, mode, onSaved });

  const [isTopUpVisible, setIsTopUpVisible] = useState(false);

  const isFill = mode === "fill";
  const isAnalyzing = phase === "analyzing";
  const isReview = phase === "review" && !!summary;
  const bodyRef = useScrollToTop(isReview);
  useUndoShortcut(phase === "review" && !isSaving, bodyRef, undo, redo);
  const hasNothingToFill =
    isFill && phase !== "loading" && !forms.length && !drafts.length;
  const hasNoModel = model === null;

  const getCalloutError = () => {
    if (error) return error;
    if (hasNothingToFill) return t("Metadata:AINothingToFill");

    return "";
  };

  const openPage = (path: string) => () => {
    onClose();
    navigate(path);
  };

  const openAISettings = (page: string) =>
    openPage(`/portal-settings/ai-settings/${page}`);

  const getNotice = () => {
    if (aiBlock?.kind === "limit") {
      return (
        <AINotice
          title={t("Common:AILimitReached")}
          description={getServiceLimitDescription(
            t,
            language,
            aiBlock,
            isAdmin,
          )}
          buttonLabel={t("Common:ChangeAILimit")}
          onClick={isAdmin ? openAISettings("limits") : undefined}
          dataTestId="metadata_ai_limit_notice"
          buttonTestId="metadata_ai_change_limit_button"
        />
      );
    }

    if (aiBlock?.kind === "wallet") {
      return (
        <AINotice
          title={t("Common:AIPaused")}
          description={
            isPayer
              ? t("Common:AIPausedWalletEmpty")
              : t("Common:AIPausedWalletEmptyContactPayer")
          }
          buttonLabel={t("Common:TopUpWallet")}
          onClick={isPayer ? () => setIsTopUpVisible(true) : undefined}
          dataTestId="metadata_ai_wallet_notice"
          buttonTestId="metadata_ai_top_up_button"
        />
      );
    }

    if (aiBlock?.kind === "provider") {
      return (
        <AINotice
          title={t("Common:AIProviderOutOfCredits")}
          description={t("Common:AIProviderOutOfCreditsTopUp")}
          dataTestId="metadata_ai_provider_credits_notice"
        />
      );
    }

    if (hasNoModel) {
      return (
        <AINotice
          title={t("Metadata:AINoModelTitle")}
          description={
            isAdmin
              ? t("Metadata:AINoModelChoose")
              : t("Metadata:AINoModelContactAdmin")
          }
          buttonLabel={t("Common:GoToSettings")}
          onClick={isAdmin ? openAISettings("model-assignment") : undefined}
          dataTestId="metadata_ai_no_model_notice"
          buttonTestId="metadata_ai_choose_model_button"
        />
      );
    }

    return undefined;
  };

  const customFields = metadata ? (
    <CustomFieldList
      drafts={drafts}
      metadata={metadata}
      filledKeys={summary?.filledCustomKeys}
      onChange={changeDraft}
      onRemove={isFill ? undefined : removeDraft}
      onRevert={isFill ? revertCustomField : undefined}
    />
  ) : null;

  const getTitle = () => {
    if (isFill) {
      if (isAnalyzing) return t("Metadata:AIFillingTitle");
      if (isReview) return t("Metadata:AIReviewAutofill");

      return t("Files:FillMetadata");
    }

    return isReview
      ? t("Metadata:AIReviewSuggestions")
      : t("Files:GenerateMetadata");
  };

  const submit = () => {
    if (canSave && !isSaving) save();
  };

  const loader = (
    <div className={styles.loader}>
      <Loader type={LoaderTypes.track} size="64px" />
    </div>
  );

  return (
    <>
      <ModalDialog
        visible
        withBodyScroll
        withoutPadding
        displayType={ModalDialogType.aside}
        isBackButton={isReview}
        isCloseable={!isSaving}
        onBackClick={isReview && !isSaving ? discard : undefined}
        onClose={isReview ? discard : onClose}
        dataTestId="metadata_ai_panel"
      >
        <ModalDialog.Header>{getTitle()}</ModalDialog.Header>

        <ModalDialog.Body>
          {phase === "loading" ? (
            loader
          ) : (
            <div ref={bodyRef} className={styles.body} inert={isSaving}>
              <div className={styles.top}>
                {isReview ? (
                  <ReviewNotes
                    mode={mode}
                    summary={summary}
                    hasEmptyFields={
                      !isFill &&
                      drafts.some(({ isNew, value }) => isNew && !value.trim())
                    }
                  />
                ) : (
                  <AICallout
                    description={
                      isFill
                        ? t("Metadata:AIFillDescription")
                        : t("Metadata:AISuggestDescription")
                    }
                    model={model ? t("Metadata:AIModel", { model }) : undefined}
                    buttonLabel={
                      isFill
                        ? t("Metadata:FillWithAI")
                        : t("Metadata:SuggestMetadata")
                    }
                    error={getCalloutError()}
                    notice={getNotice()}
                    isDisabled={
                      isAnalyzing ||
                      isSaving ||
                      hasNothingToFill ||
                      hasNoModel ||
                      !metadata
                    }
                    onClick={runAI}
                  >
                    <AIPrompt
                      value={prompt}
                      isDisabled={isAnalyzing}
                      onChange={setPrompt}
                    />
                    {isFill ? (
                      <Checkbox
                        label={t("Metadata:OverwriteExistingValues")}
                        isChecked={overwrite}
                        isDisabled={isAnalyzing}
                        onChange={() => setOverwrite(!overwrite)}
                        dataTestId="metadata_ai_overwrite_checkbox"
                      />
                    ) : null}
                  </AICallout>
                )}
              </div>

              {isFill ? (
                <FillForms
                  metadata={metadata}
                  forms={forms}
                  filledFieldIds={summary?.filledFieldIds}
                  customFields={drafts.length ? customFields : null}
                  isAnalyzing={isAnalyzing}
                  isReadOnly={!isReview}
                  onChange={setInput}
                  onRevert={revertField}
                />
              ) : null}

              {!isFill && isAnalyzing ? loader : null}

              {!isFill && isReview ? customFields : null}
            </div>
          )}
        </ModalDialog.Body>

        <ModalDialog.Footer>
          <Button
            primary
            scale
            size={ButtonSize.normal}
            label={t("Metadata:SaveChanges")}
            isDisabled={!canSave}
            isLoading={isSaving}
            onClick={submit}
            testId="metadata_ai_save_button"
          />
          <Button
            scale
            size={ButtonSize.normal}
            label={isReview ? t("Metadata:Discard") : t("Common:CancelButton")}
            isDisabled={isSaving}
            onClick={isReview ? discard : onClose}
            testId="metadata_ai_cancel_button"
          />
        </ModalDialog.Footer>
      </ModalDialog>
      {isTopUpVisible ? (
        <ClientSimpleTopUpDialog
          visible
          onClose={() => setIsTopUpVisible(false)}
          language={language}
          service=""
        />
      ) : null}
    </>
  );
};

const MetadataAIPanel = () => {
  const { metadataAIPanelData, setMetadataAIPanelData } =
    useStore("dialogsStore");
  const infoPanelStore = useStore("infoPanelStore");

  if (!metadataAIPanelData.visible) return null;

  const { item } = metadataAIPanelData;

  const close = () => setMetadataAIPanelData({ visible: false });

  const onSaved = () => {
    close();

    if (isSameEntry(infoPanelStore.infoPanelSelection, item)) {
      infoPanelStore.openMetadataTab();
    }
  };

  return (
    <MetadataAIDialog
      item={item}
      mode={metadataAIPanelData.mode}
      onClose={close}
      onSaved={onSaved}
    />
  );
};

export default observer(MetadataAIPanel);
