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

import { useCallback, useEffect, useMemo, useState } from "react";
import { inject, observer } from "mobx-react";
import { useTranslation } from "react-i18next";

import {
  ModalDialog,
  ModalDialogType,
} from "@onlyoffice/apps-ui-kit/components/modal-dialog";

import { PluginComponents } from "SRC_DIR/helpers/plugins/enums";
import { findSettingsDialogPlugin } from "SRC_DIR/helpers/plugins/personal";
import WrappedComponent from "SRC_DIR/helpers/plugins/WrappedComponent";
import PluginWrappedComponent from "SRC_DIR/components/plugins/PluginWrappedComponent";

import Header from "./sub-components/Header";
import Footer from "./sub-components/Footer";
import { SettingsPluginDialogProps } from "./SettingsPluginDialog.types";
import { BoxGroup } from "@onlyoffice/docspace-plugin-sdk";

const SettingsPluginDialog = ({
  plugin,

  reactSettingsSaveButtonState,

  settingsPluginDialogVisible,

  onClose,
}: SettingsPluginDialogProps) => {
  const { t } = useTranslation(["WebPlugins", "Common"]);

  const pluginSettings = useMemo(
    () => plugin?.getAdminPluginSettings?.(),
    [plugin],
  );

  const { saveButton, settings, onLoad, component } = pluginSettings
    ? pluginSettings
    : {};

  const [customSettingsProps, setCustomSettingsProps] = useState(settings);

  const [saveButtonProps, setSaveButtonProps] = useState(saveButton);

  const [modalRequestRunning, setModalRequestRunning] = useState(false);

  const reactSaveButton =
    plugin && reactSettingsSaveButtonState?.pluginName === plugin.name
      ? reactSettingsSaveButtonState.button
      : null;

  const effectiveSaveButtonProps = component
    ? (reactSaveButton ?? saveButtonProps)
    : saveButtonProps;

  const onLoadAction = useCallback(async () => {
    if (!onLoad) return;
    const res = await onLoad();

    const { settings, saveButton } = res;

    setCustomSettingsProps(settings);
    if (saveButton)
      setSaveButtonProps({
        ...saveButton,
        props: { ...saveButton.props },
      });
  }, [onLoad]);

  useEffect(() => {
    onLoadAction();
  }, [onLoadAction]);

  const onCloseAction = () => {
    if (modalRequestRunning) return;
    onClose();
  };

  if (!plugin) return null;

  return (
    <ModalDialog
      visible={settingsPluginDialogVisible}
      displayType={ModalDialogType.aside}
      onClose={onCloseAction}
      withBodyScroll
      dataTestId="settings-plugin-dialog"
    >
      <ModalDialog.Header>
        <Header t={t} name={plugin.nameLocale} />
      </ModalDialog.Header>
      <ModalDialog.Body>
        <div style={{ marginTop: "16px" }}>
          {component ? (
            <PluginWrappedComponent
              pluginName={plugin.name}
              component={component}
            />
          ) : customSettingsProps ? (
            <WrappedComponent
              pluginName={plugin.name}
              component={
                {
                  component: PluginComponents.box,
                  props: customSettingsProps,
                } satisfies BoxGroup
              }
              saveButton={saveButtonProps}
              setSaveButtonProps={setSaveButtonProps}
              setModalRequestRunning={setModalRequestRunning}
              modalRequestRunning={modalRequestRunning}
            />
          ) : null}
        </div>
      </ModalDialog.Body>
      <ModalDialog.Footer>
        <Footer
          t={t}
          pluginName={plugin.name}
          saveButtonProps={effectiveSaveButtonProps}
          setModalRequestRunning={setModalRequestRunning}
          onCloseAction={onCloseAction}
          modalRequestRunning={modalRequestRunning}
        />
      </ModalDialog.Footer>
    </ModalDialog>
  );
};

export default inject(({ pluginStore }: TStore) => {
  const {
    pluginList,
    personalPlugins,
    settingsPluginDialogVisible,
    setSettingsPluginDialogVisible,
    currentSettingsDialogPlugin,
    setCurrentSettingsDialogPlugin,
    reactSettingsSaveButtonState,
  } = pluginStore;

  const { loaded: plugin } = currentSettingsDialogPlugin
    ? findSettingsDialogPlugin(
        currentSettingsDialogPlugin,
        personalPlugins,
        pluginList,
      )
    : {};

  const onClose = () => {
    setSettingsPluginDialogVisible(false);
    setCurrentSettingsDialogPlugin(null);
  };

  return {
    plugin,
    reactSettingsSaveButtonState,
    settingsPluginDialogVisible,

    onClose,
  };
})(observer(SettingsPluginDialog));
