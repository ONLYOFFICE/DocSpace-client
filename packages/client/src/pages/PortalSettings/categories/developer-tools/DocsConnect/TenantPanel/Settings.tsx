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

import { useEffect, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { inject, observer } from "mobx-react";
import { useNavigate } from "react-router";
import axios from "axios";

import { getBrandName } from "@docspace/shared/constants/brands";

import { Text } from "@onlyoffice/apps-ui-kit/components/text";
import { Button, ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import { IconButton } from "@onlyoffice/apps-ui-kit/components/icon-button";
import { TextInput, InputType } from "@onlyoffice/apps-ui-kit/components/text-input";
import { FieldContainer } from "@onlyoffice/apps-ui-kit/components/field-container";
import { ToggleButton } from "@onlyoffice/apps-ui-kit/components/toggle-button";
import { RadioButtonGroup } from "@onlyoffice/apps-ui-kit/components/radio-button-group";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import { getConvertedSize } from "@onlyoffice/apps-ui-kit/billing/utils/common";
import { SaveCancelButtons } from "@docspace/shared/components/save-cancel-buttons";

import CopyReactSvgUrl from "PUBLIC_DIR/images/copyTo.react.svg?url";
import EyeReactSvgUrl from "PUBLIC_DIR/images/eye.react.svg?url";
import EyeOffReactSvgUrl from "PUBLIC_DIR/images/eye.off.react.svg?url";
import TrashReactSvgUrl from "PUBLIC_DIR/images/icons/16/trash.react.svg?url";
import CheckRoundReactSvgUrl from "PUBLIC_DIR/images/icons/16/check.round.react.svg?url";

import type {
  TDocsConnectInfo,
  TDocsConnectConfigUpdate,
} from "@docspace/shared/api/docs-connect/types";
import type { TTranslation } from "@docspace/shared/types";

import AddRuleDialog from "./sub-components/AddRuleDialog";
import ApplyToPortalDialog from "./sub-components/ApplyToPortalDialog";
import ResetRulesDialog from "./sub-components/ResetRulesDialog";
import {
  DEFAULT_MAX_CONVERTER_LIMIT,
  INPUT_LIMIT_FIELDS,
  getConverterLimits,
  getConverterPayload,
  hasConverterChanges,
  parseConverterRefusal,
  splitValidationErrors,
  validateConverterLimits,
} from "./converterLimits";
import type {
  TConverterErrors,
  TConverterField,
  TConverterLimits,
  TValidationErrors,
} from "./converterLimits";

import styles from "./TenantPanel.module.scss";

type TAccessRule = {
  key: string;
  type: "allow" | "deny";
  value: string;
};

type TGeneralState = {
  header: string;
  secret: string;
  wopiEnabled: boolean;
  anonymous: boolean;
};

interface SettingsProps {
  info?: TDocsConnectInfo;
  copyToClipboard?: (value: string, t: TTranslation) => void;
  updateConfig?: (data: TDocsConnectConfigUpdate) => Promise<void>;
  applyToDocumentService?: () => Promise<void>;
  resetDocumentService?: () => Promise<void>;
  fetchDocumentService?: () => Promise<void>;
  isConnectedToPortal?: boolean;
  isPortalConnectionAvailable?: boolean;
}

const onlyDigits = (value: string) => value.replace(/\D/g, "");

const DEFAULT_MAX_FILE_SIZE_LIMIT = 209715200;

const FILE_SIZE_LIMIT_FIELD = "Server.FileSizeLimit";

const getValidationErrors = (error: unknown) => {
  if (!axios.isAxiosError(error)) return undefined;

  const errors = error.response?.data?.response?.errors;

  return errors && typeof errors === "object"
    ? (errors as TValidationErrors)
    : undefined;
};

const getServerErrorMessage = (error: unknown) =>
  axios.isAxiosError<{ error?: { message?: string } }>(error)
    ? error.response?.data?.error?.message
    : undefined;

const getFieldErrorText = (
  errors: TValidationErrors | undefined,
  field: string,
) => {
  const value = errors?.[field];
  const text = Array.isArray(value) ? value.join(" ") : value;

  return typeof text === "string" && text !== "" ? text : undefined;
};

const getValidationErrorText = (errors: TValidationErrors | undefined) => {
  if (!errors) return undefined;

  const text = Object.keys(errors)
    .map((field) => getFieldErrorText(errors, field))
    .filter(Boolean)
    .join(" ");

  return text === "" ? undefined : text;
};

const getFileSizeLimitFromError = (errors: TValidationErrors | undefined) => {
  const text = getFieldErrorText(errors, FILE_SIZE_LIMIT_FIELD);

  if (!text) return undefined;

  const max = /\d+\s+and\s+(\d+)/.exec(text)?.[1];

  return max ? Number(max) : undefined;
};

// `-webkit-text-security` is non-standard and missing in browsers older than
// Firefox 114, where it would silently render the secret key in clear text.
const SUPPORTS_TEXT_SECURITY =
  typeof CSS !== "undefined" &&
  typeof CSS.supports === "function" &&
  CSS.supports("-webkit-text-security", "disc");

const Settings = ({
  info,
  copyToClipboard,
  updateConfig,
  applyToDocumentService,
  resetDocumentService,
  fetchDocumentService,
  isConnectedToPortal,
  isPortalConnectionAvailable,
}: SettingsProps) => {
  const { t } = useTranslation(["DocsConnect", "Common"]);
  const navigate = useNavigate();

  const [baseline, setBaseline] = useState<TGeneralState>(() => ({
    header: info?.config.security.header ?? "",
    secret: info?.config.security.secret ?? "",
    wopiEnabled: info?.config.wopi?.enable ?? false,
    anonymous: info?.config.server.isAnonymousSupport ?? false,
  }));
  const [general, setGeneral] = useState<TGeneralState>(baseline);
  const [secretRevealed, setSecretRevealed] = useState(false);
  const [isSavingGeneral, setIsSavingGeneral] = useState(false);

  const [rules, setRules] = useState<TAccessRule[]>(() =>
    (info?.config.ipFilter?.rules ?? []).map((rule, index) => ({
      key: `${index}-${rule.address ?? ""}`,
      type: rule.allowed ? "allow" : "deny",
      value: rule.address ?? "",
    })),
  );
  const [addRuleDialogVisible, setAddRuleDialogVisible] = useState(false);
  const [resetRulesDialogVisible, setResetRulesDialogVisible] =
    useState(false);

  const [savedFileSizeLimit, setSavedFileSizeLimit] = useState(() =>
    info?.config.server.fileSizeLimit != null
      ? String(info.config.server.fileSizeLimit)
      : "",
  );
  const [fileSizeLimit, setFileSizeLimit] = useState(savedFileSizeLimit);
  const [maxFileSizeLimit, setMaxFileSizeLimit] = useState(
    DEFAULT_MAX_FILE_SIZE_LIMIT,
  );
  const [savedConverterLimits, setSavedConverterLimits] =
    useState<TConverterLimits>(() =>
      getConverterLimits(info?.config.converter),
    );
  const [converterLimits, setConverterLimits] =
    useState<TConverterLimits>(savedConverterLimits);
  const [converterErrors, setConverterErrors] = useState<TConverterErrors>({});
  const [maxConverterLimit, setMaxConverterLimit] = useState(
    DEFAULT_MAX_CONVERTER_LIMIT,
  );
  const [isSavingRules, setIsSavingRules] = useState(false);

  const [applyDialogVisible, setApplyDialogVisible] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  useEffect(() => {
    if (isPortalConnectionAvailable) fetchDocumentService?.();
  }, [fetchDocumentService, isPortalConnectionAvailable]);

  if (!info) return null;

  const isBusy = isSavingGeneral || isSavingRules;

  const canApplyToPortal =
    !!info.tenant.address &&
    !!info.config.security.secret &&
    !!info.config.security.header;

  const onApplyToPortal = async () => {
    setIsApplying(true);
    try {
      await applyToDocumentService?.();
      toastr.success(t("Common:SuccessfullySaveSettingsMessage"));
      setApplyDialogVisible(false);
    } catch (e) {
      toastr.error(e as Error);
    } finally {
      setIsApplying(false);
    }
  };

  const onResetPortal = async () => {
    setIsResetting(true);
    try {
      await resetDocumentService?.();
      toastr.success(t("Common:SuccessfullySaveSettingsMessage"));
    } catch (e) {
      toastr.error(e as Error);
    } finally {
      setIsResetting(false);
    }
  };

  const hasChangesGeneral =
    general.header !== baseline.header ||
    general.secret !== baseline.secret ||
    general.wopiEnabled !== baseline.wopiEnabled ||
    general.anonymous !== baseline.anonymous ||
    fileSizeLimit !== savedFileSizeLimit ||
    hasConverterChanges(converterLimits, savedConverterLimits);

  const isHeaderEmpty = general.header.trim() === "";
  const isSecretEmpty = general.secret.trim() === "";

  const isGeneralValid = !isHeaderEmpty && !isSecretEmpty;

  const serverPayload = (anonymous: boolean, limit: string) => ({
    isAnonymousSupport: anonymous,
    fileSizeLimit: Number(limit) || 0,
  });

  const fileSizeLimitError = (limit: number) =>
    t("DocsConnect:FileSizeLimitExceeded", {
      limit,
      size: getConvertedSize(t, limit),
    });

  const converterErrorText = (field: TConverterField) => {
    switch (converterErrors[field]) {
      case "belowMin":
        return t("DocsConnect:LimitBelowMinimum");
      case "aboveMax":
        return fileSizeLimitError(maxConverterLimit);
      default:
        return undefined;
    }
  };

  const onConverterLimitChange = (field: TConverterField, value: string) => {
    setConverterLimits((prev) => ({ ...prev, [field]: onlyDigits(value) }));
    setConverterErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const showSaveError = (error: unknown) => {
    const refusal = parseConverterRefusal(getServerErrorMessage(error));

    if (refusal) {
      setMaxConverterLimit(refusal.max);
      setConverterErrors({ [refusal.field]: "aboveMax" });
      return;
    }

    const { converterErrors: refusedLimits, otherErrors } =
      splitValidationErrors(getValidationErrors(error));

    setConverterErrors(refusedLimits);

    const serverLimit = getFileSizeLimitFromError(otherErrors);

    if (serverLimit !== undefined) {
      setMaxFileSizeLimit(serverLimit);
      toastr.error(fileSizeLimitError(serverLimit));
      return;
    }

    const validationText = getValidationErrorText(otherErrors);

    if (validationText) toastr.error(validationText);
    else if (Object.keys(refusedLimits).length === 0)
      toastr.error(error as Error);
  };

  const onSaveGeneral = async () => {
    const limitErrors = validateConverterLimits(
      converterLimits,
      maxConverterLimit,
    );
    const isFileSizeLimitExceeded = Number(fileSizeLimit) > maxFileSizeLimit;

    setConverterErrors(limitErrors);

    if (isFileSizeLimitExceeded)
      toastr.error(fileSizeLimitError(maxFileSizeLimit));

    if (isFileSizeLimitExceeded || Object.keys(limitErrors).length > 0) return;

    setIsSavingGeneral(true);
    try {
      await updateConfig?.({
        security: { secret: general.secret, header: general.header },
        wopi: { enable: general.wopiEnabled },
        server: serverPayload(general.anonymous, fileSizeLimit),
        converter: getConverterPayload(converterLimits),
      });
      setBaseline(general);
      setSavedFileSizeLimit(fileSizeLimit);
      setSavedConverterLimits(converterLimits);
      toastr.success(t("Common:SuccessfullySaveSettingsMessage"));
    } catch (e) {
      showSaveError(e);
    } finally {
      setIsSavingGeneral(false);
    }
  };

  const onCancelGeneral = () => {
    setGeneral(baseline);
    setFileSizeLimit(savedFileSizeLimit);
    setConverterLimits(savedConverterLimits);
    setConverterErrors({});
  };

  const inputLimitLabels = {
    document: t("Common:Documents"),
    spreadsheet: t("Common:Spreadsheets"),
    presentation: t("Common:Presentations"),
    diagram: t("Common:Diagrams"),
  };

  const renderConverterLimit = (
    field: TConverterField,
    label: string,
    hint?: string,
  ) => {
    const id = `docs_connect_converter_limit_${field}`;
    const errorText = converterErrorText(field);

    return (
      <FieldContainer
        key={field}
        isVertical
        removeMargin
        labelVisible
        labelText={label}
        labelFor={id}
        hasError={!!errorText}
        errorMessage={errorText}
        errorMessageWidth="100%"
      >
        <TextInput
          id={id}
          type={InputType.text}
          value={converterLimits[field]}
          onChange={(e) => onConverterLimitChange(field, e.target.value)}
          isDisabled={isBusy}
          hasError={!!errorText}
          scale
          testId={id}
        />
        {hint ? (
          <Text fontSize="12px" className={styles.settingsHint}>
            {hint}
          </Text>
        ) : null}
      </FieldContainer>
    );
  };

  const persistRules = async (next: TAccessRule[]) => {
    setIsSavingRules(true);
    try {
      await updateConfig?.({
        ipFilter: {
          rules: next.map((rule) => ({
            address: rule.value,
            allowed: rule.type === "allow",
          })),
        },
      });
      setRules(next);
      return true;
    } catch (e) {
      toastr.error(e as Error);
      return false;
    } finally {
      setIsSavingRules(false);
    }
  };

  const onAddRule = (type: "allow" | "deny", value: string) =>
    persistRules([...rules, { key: `${Date.now()}`, type, value }]);

  const onDeleteRule = (key: string) => {
    persistRules(rules.filter((rule) => rule.key !== key));
  };

  return (
    <div className={styles.settings}>
      {isPortalConnectionAvailable ? (
        <>
          <Text fontSize="16px" fontWeight={700}>
            {t("DocsConnect:DocsConnectionTitle", {
              organizationName: getBrandName("OrganizationName"),
              editorsName: getBrandName("ProductEditorsName"),
            })}
          </Text>

          {isConnectedToPortal ? (
            <div className={styles.connectionGroup}>
              <div className={styles.connectedBanner}>
                <img
                  src={CheckRoundReactSvgUrl}
                  alt=""
                  className={styles.connectedBannerIcon}
                />
                <Text fontSize="13px">
                  <Trans
                    ns="DocsConnect"
                    i18nKey="ConnectedBanner"
                    values={{
                      organizationName: getBrandName("OrganizationName"),
                      editorsName: getBrandName("ProductEditorsName"),
                      service: t("DocsConnect:DocsConnect"),
                    }}
                    components={{ 1: <Text as="span" fontWeight={600} /> }}
                  />
                </Text>
              </div>
              <div className={styles.addRuleAction}>
                <Button
                  primary
                  size={ButtonSize.small}
                  label={t("DocsConnect:OpenDocsSettings", {
                    editorsName: getBrandName("ProductEditorsName"),
                  })}
                  isDisabled={isBusy || isResetting}
                  onClick={() =>
                    navigate("/portal-settings/integration/document-service")
                  }
                  testId="docs_connect_open_docs_settings"
                />
                <Button
                  size={ButtonSize.small}
                  label={t("Common:Reset")}
                  isDisabled={isBusy || isResetting}
                  isLoading={isResetting}
                  onClick={onResetPortal}
                  testId="docs_connect_reset_portal"
                />
              </div>
            </div>
          ) : (
            <div className={styles.connectionGroup}>
              <div className={styles.settingsGroup}>
                <Text fontWeight={600}>
                  {t("DocsConnect:UseEditorsInProduct", {
                    organizationName: getBrandName("OrganizationName"),
                    editorsName: getBrandName("ProductEditorsName"),
                  })}
                </Text>
                <Text fontSize="13px" className={styles.settingsHint}>
                  {t("DocsConnect:DocsConnectionDescription", {
                    service: t("DocsConnect:DocsConnect"),
                    organizationName: getBrandName("OrganizationName"),
                    editorsName: getBrandName("ProductEditorsName"),
                  })}
                </Text>
              </div>
              <div className={styles.addRuleAction}>
                <Button
                  primary
                  size={ButtonSize.small}
                  label={t("DocsConnect:ConnectToDocs", {
                    organizationName: getBrandName("OrganizationName"),
                    editorsName: getBrandName("ProductEditorsName"),
                  })}
                  isDisabled={isBusy || isResetting || !canApplyToPortal}
                  onClick={() => setApplyDialogVisible(true)}
                  testId="docs_connect_apply_to_portal"
                />
                <Button
                  size={ButtonSize.small}
                  label={t("Common:Reset")}
                  isDisabled
                  testId="docs_connect_reset_portal"
                />
              </div>
            </div>
          )}
        </>
      ) : null}

      <Text fontSize="16px" fontWeight={700}>
        {t("Common:SettingsGeneral")}
      </Text>

      <div className={styles.settingsRow}>
        <FieldContainer
          isVertical
          removeMargin
          labelVisible
          labelText={t("DocsConnect:JwtHeader")}
        >
          <TextInput
            type={InputType.text}
            value={general.header}
            onChange={(e) =>
              setGeneral((prev) => ({ ...prev, header: e.target.value }))
            }
            isDisabled={isBusy}
            hasError={isHeaderEmpty}
            scale
            testId="docs_connect_settings_header_input"
          />
        </FieldContainer>
        <FieldContainer
          isVertical
          removeMargin
          labelVisible
          labelText={t("DocsConnect:SecretKeyLabel")}
        >
          <div className={styles.secretField} data-error={isSecretEmpty}>
            <TextInput
              // A text input avoids the browser password-manager prompt, and the
              // value is masked with CSS instead. Where that CSS is unsupported
              // we fall back to a real password input rather than leak the key.
              type={
                secretRevealed || SUPPORTS_TEXT_SECURITY
                  ? InputType.text
                  : InputType.password
              }
              value={general.secret}
              onChange={(e) =>
                setGeneral((prev) => ({ ...prev, secret: e.target.value }))
              }
              isDisabled={isBusy}
              scale
              withBorder={false}
              autoComplete="off"
              spellCheck={false}
              className={`${styles.secretInput} ${
                !secretRevealed && SUPPORTS_TEXT_SECURITY
                  ? styles.secretMasked
                  : ""
              }`}
              testId="docs_connect_settings_secret_input"
            />
            <div className={styles.secretIcons}>
              <IconButton
                iconName={secretRevealed ? EyeReactSvgUrl : EyeOffReactSvgUrl}
                size={16}
                onClick={() => setSecretRevealed((prev) => !prev)}
              />
              <IconButton
                iconName={CopyReactSvgUrl}
                size={16}
                onClick={() => copyToClipboard?.(general.secret, t)}
                dataTestId="docs_connect_settings_copy_secret"
              />
            </div>
          </div>
        </FieldContainer>
      </div>

      <div className={styles.toggleGroup}>
        <Text fontWeight={600}>{t("DocsConnect:Wopi")}</Text>
        <div className={styles.toggleCard}>
          <div className={styles.toggleControl}>
            <ToggleButton
              label={t("DocsConnect:EnableWopi")}
              fontWeight={600}
              isChecked={general.wopiEnabled}
              isDisabled={isBusy}
              dataTestId="docs_connect_wopi_toggle"
              onChange={() =>
                setGeneral((prev) => ({
                  ...prev,
                  wopiEnabled: !prev.wopiEnabled,
                }))
              }
            />
          </div>
          <Text fontSize="13px" className={styles.toggleDescription}>
            {t("DocsConnect:EnableWopiDescription")}
          </Text>
        </div>
      </div>

      <div className={styles.settingsGroup}>
        <Text fontWeight={600}>{t("DocsConnect:AnonymousSupport")}</Text>
        <Text fontSize="13px" className={styles.settingsHint}>
          {t("DocsConnect:AnonymousSupportDescription")}
        </Text>
        <RadioButtonGroup
          className={styles.radioGroup}
          name="docs-connect-anonymous"
          orientation="vertical"
          spacing="12px"
          fontWeight={600}
          isDisabled={isBusy}
          selected={general.anonymous ? "yes" : "no"}
          onClick={(e) =>
            setGeneral((prev) => ({
              ...prev,
              anonymous: e.target.value === "yes",
            }))
          }
          options={[
            {
              value: "yes",
              label: (
                <>
                  {t("Common:Yes")}{" "}
                  <span className={styles.radioHint}>
                    {t("DocsConnect:AnonymousYesHint")}
                  </span>
                </>
              ),
            },
            {
              value: "no",
              label: (
                <>
                  {t("Common:No")}{" "}
                  <span className={styles.radioHint}>
                    {t("DocsConnect:AnonymousNoHint")}
                  </span>
                </>
              ),
            },
          ]}
        />
      </div>

      <div className={styles.settingsGroup}>
        <Text fontWeight={600}>{t("DocsConnect:FileSizeLimits")}</Text>
        <Text fontSize="13px" className={styles.settingsHint}>
          {t("DocsConnect:FileSizeLimitsDescription")}
        </Text>
        <Text fontSize="13px" className={styles.settingsHint}>
          {t("DocsConnect:LimitsDelayHint")}
        </Text>
        <div className={`${styles.settingsRow} ${styles.limitsRow}`}>
          <FieldContainer
            isVertical
            removeMargin
            labelVisible
            labelText={t("DocsConnect:MaxFileSize")}
            labelFor="docs_connect_settings_limit_input"
            tooltipContent={t("DocsConnect:FileSizeLimitsTooltip", {
              limit: maxFileSizeLimit,
              size: getConvertedSize(t, maxFileSizeLimit),
            })}
          >
            <TextInput
              id="docs_connect_settings_limit_input"
              type={InputType.text}
              value={fileSizeLimit}
              onChange={(e) => setFileSizeLimit(onlyDigits(e.target.value))}
              isDisabled={isBusy}
              scale
              testId="docs_connect_settings_limit_input"
            />
            <Text fontSize="12px" className={styles.settingsHint}>
              {t("DocsConnect:MaxFileSizeDescription")}
            </Text>
          </FieldContainer>
          {renderConverterLimit(
            "maxDownloadBytes",
            t("DocsConnect:MaxDownloadSize"),
            t("DocsConnect:MaxDownloadSizeDescription"),
          )}
        </div>
      </div>

      <div className={styles.settingsGroup}>
        <Text fontWeight={600}>{t("DocsConnect:UnpackedSizeLimits")}</Text>
        <Text fontSize="13px" className={styles.settingsHint}>
          {t("DocsConnect:UnpackedSizeLimitsDescription")}
        </Text>
        <div className={`${styles.settingsRow} ${styles.limitsRow}`}>
          {INPUT_LIMIT_FIELDS.map((field) =>
            renderConverterLimit(field, inputLimitLabels[field]),
          )}
        </div>
      </div>

      <SaveCancelButtons
        className={styles.saveButtons}
        onSaveClick={onSaveGeneral}
        onCancelClick={onCancelGeneral}
        saveButtonDisabled={!isGeneralValid}
        showReminder={hasChangesGeneral}
        reminderText={t("Common:YouHaveUnsavedChanges")}
        saveButtonLabel={t("Common:SaveButton")}
        cancelButtonLabel={t("Common:CancelButton")}
        isSaving={isSavingGeneral}
        displaySettings
      />

      <Text fontSize="16px" fontWeight={700}>
        {t("DocsConnect:IpFiltering")}
      </Text>

      <div className={styles.settingsGroup}>
        <Text fontWeight={600}>{t("DocsConnect:AccessRules")}</Text>
        <Text fontSize="13px" className={styles.settingsHint}>
          {t("DocsConnect:AccessRulesDescription")}
        </Text>
      </div>

      {rules.length > 0 ? (
        <div className={styles.rulesList}>
          {rules.map((rule) => (
            <div key={rule.key} className={styles.ruleRow}>
              <span
                className={`${styles.ruleBadge} ${
                  rule.type === "deny" ? styles.ruleBadgeDeny : ""
                }`}
              >
                {rule.type === "allow"
                  ? t("DocsConnect:RuleAllow")
                  : t("DocsConnect:RuleDeny")}
              </span>
              <Text className={styles.ruleValue}>{rule.value}</Text>
              <IconButton
                iconName={TrashReactSvgUrl}
                size={16}
                isDisabled={isBusy}
                onClick={() => onDeleteRule(rule.key)}
                dataTestId="docs_connect_rule_delete"
              />
            </div>
          ))}
        </div>
      ) : null}

      <div className={styles.addRuleAction}>
        <Button
          primary
          size={ButtonSize.small}
          label={t("DocsConnect:AddRule")}
          isDisabled={isBusy}
          onClick={() => setAddRuleDialogVisible(true)}
        />
        <Button
          size={ButtonSize.small}
          label={t("Common:Reset")}
          isDisabled={isBusy || rules.length === 0}
          onClick={() => setResetRulesDialogVisible(true)}
        />
      </div>

      {addRuleDialogVisible ? (
        <AddRuleDialog
          visible
          existingAddresses={rules.map((rule) => rule.value)}
          onClose={() => setAddRuleDialogVisible(false)}
          onAdd={onAddRule}
        />
      ) : null}

      {applyDialogVisible ? (
        <ApplyToPortalDialog
          visible
          isSaving={isApplying}
          onApply={onApplyToPortal}
          onClose={() => setApplyDialogVisible(false)}
        />
      ) : null}

      {resetRulesDialogVisible ? (
        <ResetRulesDialog
          visible
          isSaving={isSavingRules}
          onReset={async () => {
            const ok = await persistRules([]);
            if (ok) setResetRulesDialogVisible(false);
          }}
          onClose={() => setResetRulesDialogVisible(false)}
        />
      ) : null}
    </div>
  );
};

export default inject(({ docsConnectStore }: TStore) => ({
  info: docsConnectStore.info,
  copyToClipboard: docsConnectStore.copyToClipboard,
  updateConfig: docsConnectStore.updateConfig,
  applyToDocumentService: docsConnectStore.applyToDocumentService,
  resetDocumentService: docsConnectStore.resetDocumentService,
  fetchDocumentService: docsConnectStore.fetchDocumentService,
  isConnectedToPortal: docsConnectStore.isConnectedToPortal,
  isPortalConnectionAvailable: docsConnectStore.isPortalConnectionAvailable,
}))(observer(Settings));

