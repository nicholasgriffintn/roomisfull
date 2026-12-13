import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { InstallPrompt } from "~/components/shared/InstallPrompt";

const installPromptModule = vi.hoisted(() => ({
	useInstallPrompt: vi.fn(),
}));

vi.mock("~/hooks/use-install-prompt", () => installPromptModule);

const useInstallPromptMock = vi.mocked(installPromptModule.useInstallPrompt);

describe("InstallPrompt", () => {
	it("prompts to install when a deferred prompt is available", () => {
		const promptInstall = vi.fn().mockResolvedValue(undefined);
		const dismiss = vi.fn();
		useInstallPromptMock.mockReturnValue({
			canPrompt: true,
			showIosInstructions: false,
			isStandalone: false,
			promptInstall,
			dismiss,
		});

		render(<InstallPrompt />);

		fireEvent.click(screen.getByRole("button", { name: "Install app" }));
		expect(promptInstall).toHaveBeenCalledOnce();

		fireEvent.click(screen.getByRole("button", { name: "Not now" }));
		expect(dismiss).toHaveBeenCalledOnce();
	});

	it("shows iOS home-screen instructions without a deferred prompt", () => {
		useInstallPromptMock.mockReturnValue({
			canPrompt: false,
			showIosInstructions: true,
			isStandalone: false,
			promptInstall: vi.fn(),
			dismiss: vi.fn(),
		});

		render(<InstallPrompt />);

		expect(screen.getByText(/Add to Home Screen/)).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Install app" }),
		).not.toBeInTheDocument();
	});
});
