import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en", dir: () => "ltr" },
  }),
}));

vi.mock("../recovery-kit", async (io) => ({
  ...((await io()) as Record<string, unknown>),
  buildRecoveryKitHtml: vi.fn(() => ""),
  downloadRecoveryKitHtml: vi.fn(),
}));

import { HasRecoveryKeyContext } from "@docspace/shared/context/recovery-key";

import { buildRecoveryKitHtml } from "../recovery-kit";
import { RecoveryPhraseContent } from "../RecoveryPhraseContent";

describe("Texts that say access cannot be restored have a wording for a portal with a recovery key: recovery phrase", () => {
  const textsWith = (hasRecoveryKey: boolean) => {
    render(
      <HasRecoveryKeyContext.Provider value={hasRecoveryKey}>
        <RecoveryPhraseContent
          mnemonic="one two three"
          acknowledged={false}
          onAcknowledgedChange={vi.fn()}
        />
      </HasRecoveryKeyContext.Provider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Common:Download" }));
    const { strings } = vi.mocked(buildRecoveryKitHtml).mock.calls[0][0];
    return {
      hint: screen.queryByText(/^Common:RecoveryPhraseHint/)?.textContent,
      warningText: screen.queryByText(/^Common:RecoveryPhraseWarningText/)
        ?.textContent,
      whatText: strings.whatText,
      warning: strings.warning,
    };
  };

  it("Without a recovery key the text is the former one", () => {
    expect(textsWith(false)).toEqual({
      hint: "Common:RecoveryPhraseHint",
      warningText: "Common:RecoveryPhraseWarningText",
      whatText: "Common:RecoveryKitWhatText",
      warning: "Common:RecoveryPhraseWarning",
    });
  });

  it("With a recovery key the text is the new one", () => {
    expect(textsWith(true)).toEqual({
      hint: "Common:RecoveryPhraseHintWithRecoveryKey",
      warningText: "Common:RecoveryPhraseWarningTextWithRecoveryKey",
      whatText: "Common:RecoveryKitWhatTextWithRecoveryKey",
      warning: "Common:RecoveryPhraseWarningWithRecoveryKey",
    });
  });
});
