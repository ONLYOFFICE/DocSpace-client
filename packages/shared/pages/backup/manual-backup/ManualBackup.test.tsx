import React, { useState } from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { fireEvent, screen, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { BackupStorageType, DeviceType, FolderType } from "../../../enums";
import { ButtonSize } from "@onlyoffice/apps-ui-kit/components/button";
import * as portalApi from "../../../api/portal";
import { toastr } from "@onlyoffice/apps-ui-kit/components/toast";
import * as socketModule from "@onlyoffice/apps-ui-kit/utils/socket";

import ManualBackup from "./index";
import { selectedStorages, mockThirdPartyAccounts } from "../mockData";

vi.mock("../../../api/portal", () => ({
  startBackup: vi.fn().mockResolvedValue(undefined),
  saveDeposite: vi.fn().mockResolvedValue(true),
  getWalletBalance: vi.fn(),
}));

vi.mock("@onlyoffice/apps-ui-kit/components/toast", () => ({
  toastr: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock("@onlyoffice/apps-ui-kit/utils/socket", () => ({
  default: {
    on: vi.fn(),
    off: vi.fn(),
  },
  SocketEvents: {
    BackupProgress: "BACKUP_PROGRESS",
  },
}));

vi.mock("./sub-components/RoomsModule", () => ({
  RoomsModule: vi.fn().mockImplementation(({ onMakeCopy }) => (
    <div data-testid="rooms-module">
      <button
        type="button"
        onClick={() => onMakeCopy("folder-id", "Documents", "0")}
      >
        Common:CreateCopy
      </button>
    </div>
  )),
}));

vi.mock("./sub-components/ThirdPartyModule", () => ({
  ThirdPartyModule: vi.fn().mockImplementation(({ onMakeCopy }) => (
    <div data-testid="third-party-module">
      <button
        type="button"
        onClick={() => onMakeCopy("account-id", "ThirdPartyResource", "1")}
      >
        Common:Backup
      </button>
    </div>
  )),
}));

vi.mock("./sub-components/ThirdPartyStorageModule", () => ({
  ThirdPartyStorageModule: vi.fn().mockImplementation(({ onMakeCopy }) => (
    <div data-testid="third-party-storage-module">
      <button
        type="button"
        onClick={() =>
          onMakeCopy("", "ThirdPartyStorage", "2", "amazon-id", "Amazon S3")
        }
      >
        Common:Backup
      </button>
    </div>
  )),
}));

const localStorageMock = () => {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] || null),
    setItem: vi.fn((key: string, value: string) => {
      store[key] = value;
    }),
    removeItem: vi.fn((key: string) => {
      delete store[key];
    }),
    clear: vi.fn(() => {
      store = {};
    }),
  };
};

Object.defineProperty(window, "localStorage", { value: localStorageMock() });
Object.defineProperty(window, "location", {
  value: {
    origin: "https://example.com",
    href: "https://example.com/",
  },
});

window.open = vi.fn();

describe("ManualBackup", () => {
  const defaultProps = {
    isInitialLoading: false,
    buttonSize: ButtonSize.normal,
    temporaryLink: "",
    dataBackupUrl: "https://example.com/help/backup",
    pageIsDisabled: false,
    isNotPaidPeriod: false,
    rootFoldersTitles: {
      [FolderType.USER]: { title: "My Documents" },
    },
    currentColorScheme: {
      id: 1,
      main: {
        accent: "#333",
        buttons: "#333",
      },
      name: "name",
      text: {
        accent: "#fff",
        buttons: "#fff",
      },
    },
    downloadingProgress: 100,
    isBackupProgressVisible: false,
    isEmptyContentBeforeLoader: false,
    basePath: "/",
    isErrorPath: false,
    newPath: "",
    providers: [],
    accounts: [],
    selectedThirdPartyAccount: null,
    setBasePath: vi.fn(),
    setNewPath: vi.fn(),
    settingsFileSelector: {
      getIcon: vi.fn(),
    },
    toDefault: vi.fn(),
    isFormReady: vi.fn().mockReturnValue(true),
    currentDeviceType: DeviceType.desktop,
    maxWidth: "500px",
    removeItem: mockThirdPartyAccounts[0],
    isValidForm: true,
    deleteThirdPartyDialogVisible: false,
    connectDialogVisible: false,
    isTheSameThirdPartyAccount: false,
    connectedThirdPartyAccount: null,
    isNeedFilePath: false,
    thirdPartyStorage: Object.values(selectedStorages),
    formSettings: {},
    errorsFieldsBeforeSafe: {},
    defaultRegion: "us-east-1",
    storageRegions: [
      { systemName: "us-east-1", displayName: "US East (N. Virginia)" },
    ],
    setThirdPartyProviders: vi.fn(),
    deleteThirdParty: vi.fn(),
    setThirdPartyAccountsInfo: vi.fn(),
    setSelectedThirdPartyAccount: vi.fn(),
    setDeleteThirdPartyDialogVisible: vi.fn(),
    openConnectWindow: vi.fn(),
    deleteValueFormSetting: vi.fn(),
    setRequiredFormSettings: vi.fn(),
    addValueInFormSettings: vi.fn(),
    setCompletedFormFields: vi.fn(),
    setTemporaryLink: vi.fn(),
    getStorageParams: vi.fn(),
    clearLocalStorage: vi.fn(),
    saveToLocalStorage: vi.fn(),
    setDownloadingProgress: vi.fn(),
    setConnectedThirdPartyAccount: vi.fn(),
    setConnectDialogVisible: vi.fn(),
    setIsThirdStorageChanged: vi.fn(),

    errorInformation: "",
    backupProgressError: "",
    setBackupProgressError: vi.fn(),
    backupProgressWarning: "",
    setBackupProgressWarning: vi.fn(),
    setIsBackupProgressVisible: vi.fn(),
    isThirdPartyAvailable: true,
    isPayer: false,
    walletCustomerEmail: "test@example.com",
    backupServicePrice: 10,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(portalApi, "startBackup").mockResolvedValue(undefined);
    const socket = socketModule.default;
    if (socket) {
      vi.spyOn(socket, "on").mockImplementation(() => {});
      vi.spyOn(socket, "off").mockImplementation(() => {});
    }
  });

  it("renders without errors", () => {
    render(<ManualBackup {...defaultProps} />);

    expect(
      screen.getByText("Common:ManualBackupDescription"),
    ).toBeInTheDocument();
    expect(screen.getByText("Common:LearnMore")).toBeInTheDocument();
    expect(screen.getByText("Common:TemporaryStorage")).toBeInTheDocument();
    expect(screen.getByText("Common:RoomsModule")).toBeInTheDocument();
    expect(screen.getByText("Common:ThirdPartyResource")).toBeInTheDocument();
    expect(screen.getByText("Common:ThirdPartyStorage")).toBeInTheDocument();
  });

  it("Section available", () => {
    render(<ManualBackup {...defaultProps} showPrivateRoomsWarning />);

    expect(
      screen.getByText("Common:PrivateRoomsBackupWarning"),
    ).toBeInTheDocument();
  });

  it("Section not available", () => {
    render(<ManualBackup {...defaultProps} />);

    expect(
      screen.queryByText("Common:PrivateRoomsBackupWarning"),
    ).not.toBeInTheDocument();
  });

  it("shows loader when isInitialLoading is true", () => {
    render(<ManualBackup {...defaultProps} isInitialLoading />);

    expect(screen.getByTestId("data-backup-loader")).toBeInTheDocument();
  });

  it("returns null when isEmptyContentBeforeLoader is true and isInitialLoading is false", () => {
    const { container } = render(
      <ManualBackup
        {...defaultProps}
        isEmptyContentBeforeLoader
        isInitialLoading={false}
      />,
    );

    expect(container.firstChild).toBeNull();
  });

  it("shows temporary storage by default and allows creating backup", async () => {
    render(<ManualBackup {...defaultProps} />);

    const temporaryRadio = screen.getByLabelText("Common:TemporaryStorage");
    expect(temporaryRadio).toBeChecked();

    const createButton = screen.getByText("Common:Create");
    expect(createButton).toBeInTheDocument();

    await userEvent.click(createButton);

    expect(portalApi.startBackup).toHaveBeenCalledWith(
      `${BackupStorageType.TemporaryModuleType}`,
      null,
      false,
      false,
    );

    expect(defaultProps.setDownloadingProgress).toHaveBeenCalledWith(0);
    expect(defaultProps.setIsBackupProgressVisible).toHaveBeenCalledWith(true);
  });

  it("shows download button when temporaryLink is available", () => {
    render(
      <ManualBackup {...defaultProps} temporaryLink="/download/backup.zip" />,
    );

    const downloadButton = screen.getByText("Common:DownloadCopy");
    expect(downloadButton).toBeInTheDocument();

    fireEvent.click(downloadButton);

    expect(window.open).toHaveBeenCalledWith(
      "https://example.com/download/backup.zip",
      "_self",
    );
  });

  it("switches to Rooms Module when selected", async () => {
    render(<ManualBackup {...defaultProps} />);

    const roomsRadio = screen.getByLabelText("Common:RoomsModule");
    await userEvent.click(roomsRadio);

    expect(screen.getByTestId("rooms-module")).toBeInTheDocument();
  });

  it("switches to Third Party Resource when selected", async () => {
    render(<ManualBackup {...defaultProps} />);

    const thirdPartyRadio = screen.getByLabelText("Common:ThirdPartyResource");
    await userEvent.click(thirdPartyRadio);

    expect(screen.getByTestId("third-party-module")).toBeInTheDocument();
  });

  it("switches to Third Party Storage when selected", async () => {
    render(<ManualBackup {...defaultProps} />);

    const thirdPartyStorageRadio = screen.getByLabelText(
      "Common:ThirdPartyStorage",
    );
    await userEvent.click(thirdPartyStorageRadio);

    expect(
      screen.getByTestId("third-party-storage-module"),
    ).toBeInTheDocument();
  });

  it("handles backup from Rooms Module", async () => {
    render(<ManualBackup {...defaultProps} />);

    const roomsRadio = screen.getByLabelText("Common:RoomsModule");
    await userEvent.click(roomsRadio);

    const backupButton = screen.getByText("Common:CreateCopy");
    await userEvent.click(backupButton);

    expect(defaultProps.clearLocalStorage).toHaveBeenCalled();
    expect(defaultProps.saveToLocalStorage).toHaveBeenCalled();

    expect(portalApi.startBackup).toHaveBeenCalled();

    expect(defaultProps.setIsBackupProgressVisible).toHaveBeenCalledWith(true);
    expect(defaultProps.setDownloadingProgress).toHaveBeenCalledWith(0);
  });

  it("handles backup from Third Party Resource", async () => {
    render(<ManualBackup {...defaultProps} />);

    const thirdPartyRadio = screen.getByLabelText("Common:ThirdPartyResource");
    await userEvent.click(thirdPartyRadio);

    const backupButton = screen.getByText("Common:Backup");
    await userEvent.click(backupButton);

    expect(defaultProps.clearLocalStorage).toHaveBeenCalled();
    expect(defaultProps.saveToLocalStorage).toHaveBeenCalled();

    expect(portalApi.startBackup).toHaveBeenCalled();

    expect(defaultProps.setIsBackupProgressVisible).toHaveBeenCalledWith(true);
    expect(defaultProps.setDownloadingProgress).toHaveBeenCalledWith(0);
  });

  it("handles backup from Third Party Storage", async () => {
    render(<ManualBackup {...defaultProps} />);

    const thirdPartyStorageRadio = screen.getByLabelText(
      "Common:ThirdPartyStorage",
    );
    await userEvent.click(thirdPartyStorageRadio);

    const backupButton = screen.getByText("Common:Backup");
    await userEvent.click(backupButton);

    expect(defaultProps.clearLocalStorage).toHaveBeenCalled();
    expect(defaultProps.saveToLocalStorage).toHaveBeenCalled();

    expect(portalApi.startBackup).toHaveBeenCalled();

    expect(defaultProps.setIsBackupProgressVisible).toHaveBeenCalledWith(true);
    expect(defaultProps.setDownloadingProgress).toHaveBeenCalledWith(0);
  });

  it("disables radio buttons and actions when downloadingProgress is not 100", () => {
    render(<ManualBackup {...defaultProps} downloadingProgress={50} />);

    const temporaryRadio = screen.getByLabelText("Common:TemporaryStorage");
    const roomsRadio = screen.getByLabelText("Common:RoomsModule");
    const thirdPartyRadio = screen.getByLabelText("Common:ThirdPartyResource");
    const thirdPartyStorageRadio = screen.getByLabelText(
      "Common:ThirdPartyStorage",
    );

    expect(temporaryRadio).toBeDisabled();
    expect(roomsRadio).toBeDisabled();
    expect(thirdPartyRadio).toBeDisabled();
    expect(thirdPartyStorageRadio).toBeDisabled();

    expect(screen.getByText("Common:Create").closest("button")).toBeDisabled();

    expect(screen.getByText("Common:CopyOperation ...")).toBeInTheDocument();
  });

  it("disables all options when pageIsDisabled is true", () => {
    render(<ManualBackup {...defaultProps} pageIsDisabled />);

    const temporaryRadio = screen.getByLabelText("Common:TemporaryStorage");
    const roomsRadio = screen.getByLabelText("Common:RoomsModule");
    const thirdPartyRadio = screen.getByLabelText("Common:ThirdPartyResource");
    const thirdPartyStorageRadio = screen.getByLabelText(
      "Common:ThirdPartyStorage",
    );

    expect(temporaryRadio).toBeDisabled();
    expect(roomsRadio).toBeDisabled();
    expect(thirdPartyRadio).toBeDisabled();
    expect(thirdPartyStorageRadio).toBeDisabled();

    const createButton = screen.getByText("Common:Create").closest("button");
    expect(createButton).toBeDisabled();
  });

  it("disables paid features when isNotPaidPeriod is true", () => {
    render(<ManualBackup {...defaultProps} isNotPaidPeriod />);

    const temporaryRadio = screen.getByLabelText("Common:TemporaryStorage");
    expect(temporaryRadio).not.toBeDisabled();

    const roomsRadio = screen.getByLabelText("Common:RoomsModule");
    const thirdPartyRadio = screen.getByLabelText("Common:ThirdPartyResource");
    const thirdPartyStorageRadio = screen.getByLabelText(
      "Common:ThirdPartyStorage",
    );

    expect(roomsRadio).toBeDisabled();
    expect(thirdPartyRadio).toBeDisabled();
    expect(thirdPartyStorageRadio).toBeDisabled();
  });

  it("handles error during backup creation", async () => {
    const error = new Error("Backup failed");
    vi.spyOn(portalApi, "startBackup").mockRejectedValueOnce(error);

    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    render(<ManualBackup {...defaultProps} />);

    const createButton = screen.getByText("Common:Create");

    await userEvent.click(createButton);

    expect(consoleErrorSpy).toHaveBeenCalledWith(error);

    consoleErrorSpy.mockRestore();
  });

  describe("paid copy with insufficient wallet balance", () => {
    const paidProps = {
      ...defaultProps,
      isBackupPaid: true,
      isFreeBackupsLimitReached: true,
      backupServicePrice: 10,
      walletBalance: 2.5,
      walletCodeCurrency: "EUR",
      isPayer: true,
      isCardLinked: true,
    };

    it("tops up the wallet and then creates the copy", async () => {
      const saveDeposite = vi
        .spyOn(portalApi, "saveDeposite")
        .mockResolvedValue(true);
      const fetchWalletBalance = vi.fn().mockResolvedValue(10);

      render(
        <ManualBackup
          {...paidProps}
          fetchWalletBalance={fetchWalletBalance}
        />,
      );

      const createButton = screen.getByText("Common:TopUpAndMakeCopy");

      await userEvent.click(createButton);

      // 10 - 2.5, rounded up to the next whole unit
      expect(saveDeposite).toHaveBeenCalledWith(8, "EUR");
      expect(fetchWalletBalance).toHaveBeenCalledWith(true);
      expect(portalApi.startBackup).toHaveBeenCalledWith(
        `${BackupStorageType.TemporaryModuleType}`,
        null,
        false,
        false,
      );
    });

    it("does not top up for a price in another currency than the wallet", async () => {
      const saveDeposite = vi.spyOn(portalApi, "saveDeposite");

      render(
        <ManualBackup {...paidProps} isBackupPricedInWalletCurrency={false} />,
      );

      expect(screen.queryByText("Common:TopUpAndMakeCopy")).toBeNull();
      expect(saveDeposite).not.toHaveBeenCalled();
    });

    it("does not create the copy when the top-up is refused before the charge", async () => {
      const refusal = Object.assign(new Error("Payment method is not set"), {
        response: { status: 403 },
      });
      const saveDeposite = vi
        .spyOn(portalApi, "saveDeposite")
        .mockRejectedValue(refusal);

      render(<ManualBackup {...paidProps} />);

      await userEvent.click(screen.getByText("Common:TopUpAndMakeCopy"));

      expect(saveDeposite).toHaveBeenCalled();
      expect(toastr.error).toHaveBeenCalledWith(refusal);
      expect(portalApi.startBackup).not.toHaveBeenCalled();
    });

    it("does not create the copy when the top-up is declined", async () => {
      vi.spyOn(portalApi, "saveDeposite").mockResolvedValue(false);

      render(<ManualBackup {...paidProps} />);

      await userEvent.click(screen.getByText("Common:TopUpAndMakeCopy"));

      expect(toastr.error).toHaveBeenCalledWith(
        expect.objectContaining({ message: "Common:TopUpDeclined" }),
      );
      expect(portalApi.startBackup).not.toHaveBeenCalled();
    });

    it("does not top up again when an unconfirmed payment turns out to be on the balance", async () => {
      const saveDeposite = vi
        .spyOn(portalApi, "saveDeposite")
        .mockRejectedValue(
          Object.assign(new Error("Billing failed"), {
            response: { status: 402 },
          }),
        );

      const Page = () => {
        const [walletBalance, setWalletBalance] = useState(2.5);

        return (
          <ManualBackup
            {...paidProps}
            walletBalance={walletBalance}
            fetchWalletBalance={async () => {
              setWalletBalance(10.5);
              return 10.5;
            }}
          />
        );
      };

      render(<Page />);

      await userEvent.click(screen.getByText("Common:TopUpAndMakeCopy"));

      expect(toastr.error).toHaveBeenCalledWith(
        expect.objectContaining({ message: "Common:TopUpUnconfirmed" }),
      );
      expect(portalApi.startBackup).not.toHaveBeenCalled();

      await userEvent.click(await screen.findByText("Common:Create"));

      expect(saveDeposite).toHaveBeenCalledTimes(1);
      expect(portalApi.startBackup).toHaveBeenCalledTimes(1);
    });

    it("does not read the balance for a later top-up once an unconfirmed payment has arrived", async () => {
      const saveDeposite = vi
        .spyOn(portalApi, "saveDeposite")
        .mockRejectedValueOnce(
          Object.assign(new Error("Billing failed"), {
            response: { status: 402 },
          }),
        )
        .mockResolvedValue(true);
      const getWalletBalance = vi
        .spyOn(portalApi, "getWalletBalance")
        .mockResolvedValue(0);

      const { rerender } = render(<ManualBackup {...paidProps} />);

      await userEvent.click(screen.getByText("Common:TopUpAndMakeCopy"));

      rerender(<ManualBackup {...paidProps} walletBalance={10.5} />);
      await userEvent.click(screen.getByText("Common:Create"));

      rerender(<ManualBackup {...paidProps} walletBalance={0.5} />);
      await userEvent.click(screen.getByText("Common:TopUpAndMakeCopy"));

      expect(getWalletBalance).not.toHaveBeenCalled();
      expect(saveDeposite).toHaveBeenCalledTimes(2);
      expect(saveDeposite).toHaveBeenLastCalledWith(10, "EUR");
      expect(portalApi.startBackup).toHaveBeenCalledTimes(2);
    });

    it("still reads the balance after a decline that follows an unconfirmed payment", async () => {
      const saveDeposite = vi
        .spyOn(portalApi, "saveDeposite")
        .mockRejectedValueOnce(
          Object.assign(new Error("Billing failed"), {
            response: { status: 402 },
          }),
        )
        .mockResolvedValueOnce(false);
      // The unconfirmed payment arrives only after the second one is declined.
      vi.spyOn(portalApi, "getWalletBalance")
        .mockResolvedValueOnce({
          subAccounts: [{ currency: "EUR", amount: 2.5 }],
        })
        .mockResolvedValueOnce({
          subAccounts: [{ currency: "EUR", amount: 10.5 }],
        });

      render(<ManualBackup {...paidProps} />);

      const click = () =>
        userEvent.click(screen.getByText("Common:TopUpAndMakeCopy"));

      await click();
      await click();
      await click();

      expect(saveDeposite).toHaveBeenCalledTimes(2);
      expect(portalApi.startBackup).toHaveBeenCalledTimes(1);
    });

    it("charges nothing after an unconfirmed payment until the balance is read", async () => {
      const saveDeposite = vi
        .spyOn(portalApi, "saveDeposite")
        .mockRejectedValue(
          Object.assign(new Error("Billing failed"), {
            response: { status: 402 },
          }),
        );
      // A failed read of the balance comes back empty.
      const getWalletBalance = vi
        .spyOn(portalApi, "getWalletBalance")
        .mockResolvedValueOnce(0)
        .mockRejectedValueOnce(new Error("Network Error"))
        .mockResolvedValueOnce({
          subAccounts: [{ currency: "EUR", amount: 10.5 }],
        });

      render(<ManualBackup {...paidProps} />);

      const click = () =>
        userEvent.click(screen.getByText("Common:TopUpAndMakeCopy"));

      await click();
      expect(getWalletBalance).not.toHaveBeenCalled();

      await click();
      await click();

      expect(saveDeposite).toHaveBeenCalledTimes(1);
      expect(portalApi.startBackup).not.toHaveBeenCalled();

      await click();

      expect(saveDeposite).toHaveBeenCalledTimes(1);
      expect(portalApi.startBackup).toHaveBeenCalledTimes(1);
    });

    it.each([
      ["accepted", true],
      ["declined", false],
    ])("keeps the button locked until the balance is refreshed, payment %s", async (_, answer) => {
      vi.spyOn(portalApi, "saveDeposite").mockResolvedValue(answer);

      let finishRefresh = (_balance: number) => {};
      const fetchWalletBalance = vi.fn(
        () =>
          new Promise<number>((resolve) => {
            finishRefresh = resolve;
          }),
      );

      render(
        <ManualBackup
          {...paidProps}
          fetchWalletBalance={fetchWalletBalance}
        />,
      );

      const button = screen
        .getByText("Common:TopUpAndMakeCopy")
        .closest("button");

      await userEvent.click(button!);

      expect(fetchWalletBalance).toHaveBeenCalledTimes(1);
      expect(button).toHaveAttribute("aria-busy", "true");

      await userEvent.click(button!);
      expect(portalApi.saveDeposite).toHaveBeenCalledTimes(1);

      finishRefresh(2.5);
      await vi.waitFor(() =>
        expect(button).not.toHaveAttribute("aria-busy", "true"),
      );
    });

    it("still creates the copy when the balance refresh fails after a top-up", async () => {
      const saveDeposite = vi
        .spyOn(portalApi, "saveDeposite")
        .mockResolvedValue(true);
      const fetchWalletBalance = vi
        .fn()
        .mockRejectedValue(new Error("Internal error"));

      render(
        <ManualBackup
          {...paidProps}
          fetchWalletBalance={fetchWalletBalance}
        />,
      );

      await userEvent.click(screen.getByText("Common:TopUpAndMakeCopy"));

      expect(saveDeposite).toHaveBeenCalledTimes(1);
      expect(fetchWalletBalance).toHaveBeenCalledWith(true);
      expect(portalApi.startBackup).toHaveBeenCalledTimes(1);
    });

    it("keeps the plain button when the balance is enough", () => {
      render(<ManualBackup {...paidProps} walletBalance={12} />);

      expect(screen.getByText("Common:Create")).toBeInTheDocument();
    });

    it("keeps the plain button for a non-payer", () => {
      render(<ManualBackup {...paidProps} isPayer={false} />);

      expect(screen.getByText("Common:Create")).toBeInTheDocument();
    });

    it("blocks the copy for a non-payer and explains why", () => {
      render(<ManualBackup {...paidProps} isPayer={false} />);

      expect(
        screen.getByText("InsufficientFundsWithContact"),
      ).toBeInTheDocument();
      expect(screen.getByText("Common:Create").closest("button")).toBeDisabled();
      expect(screen.getByLabelText("Common:RoomsModule")).toBeDisabled();
      expect(screen.getByLabelText("Common:ThirdPartyResource")).toBeDisabled();
      expect(screen.getByLabelText("Common:ThirdPartyStorage")).toBeDisabled();
    });

    it("does not block the copy for the payer", () => {
      render(<ManualBackup {...paidProps} />);

      expect(
        screen.queryByText("InsufficientFundsWithContact"),
      ).not.toBeInTheDocument();
      expect(
        screen.getByText("Common:TopUpAndMakeCopy").closest("button"),
      ).not.toBeDisabled();
    });

    it("keeps the plain button when no card is linked", () => {
      render(<ManualBackup {...paidProps} isCardLinked={false} />);

      expect(screen.getByText("Common:Create")).toBeInTheDocument();
    });

    it("sends a delayed payment method to the wallet top-up instead of the copy", async () => {
      const onOpenTopUpDialog = vi.fn();

      render(
        <ManualBackup
          {...paidProps}
          isDelayedPaymentMethod
          onOpenTopUpDialog={onOpenTopUpDialog}
        />,
      );

      await userEvent.click(screen.getByText("Common:TopUpWallet"));

      expect(onOpenTopUpDialog).toHaveBeenCalled();
      expect(portalApi.saveDeposite).not.toHaveBeenCalled();
      expect(portalApi.startBackup).not.toHaveBeenCalled();
    });
  });

  it("sets up and cleans up socket listeners", () => {
    const { unmount } = render(<ManualBackup {...defaultProps} />);

    expect(socketModule.default!.on).toHaveBeenCalled();

    unmount();

    expect(socketModule.default!.off).toHaveBeenCalled();
  });
});
