import { act } from "@testing-library/react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import {
	ResizableHandle,
	ResizablePanel,
	ResizablePanelGroup,
} from "~/components/ui/resizable";

function TestLayout() {
	return (
		<ResizablePanelGroup
			autoSaveId="test-layout"
			orientation="horizontal"
			panelIds={["primary-panel", "secondary-panel"]}
		>
			<ResizablePanel id="primary-panel" defaultSize="75%">
				Primary
			</ResizablePanel>
			<ResizableHandle withHandle />
			<ResizablePanel id="secondary-panel" defaultSize="25%">
				Secondary
			</ResizablePanel>
		</ResizablePanelGroup>
	);
}

const savedLayoutStorageKey =
	"react-resizable-panels:test-layout:primary-panel:secondary-panel";

function seedSavedLayout() {
	localStorage.setItem(
		savedLayoutStorageKey,
		JSON.stringify({ "primary-panel": 60, "secondary-panel": 40 }),
	);
}

describe("ResizablePanelGroup", () => {
	it("renders on the server without browser storage", () => {
		const localStorageDescriptor = Object.getOwnPropertyDescriptor(
			globalThis,
			"localStorage",
		);
		Reflect.deleteProperty(globalThis, "localStorage");

		try {
			expect(() => renderToString(<TestLayout />)).not.toThrow();
		} finally {
			if (localStorageDescriptor) {
				Object.defineProperty(
					globalThis,
					"localStorage",
					localStorageDescriptor,
				);
			}
		}
	});

	it("renders panel defaults on the server when a saved layout exists", () => {
		seedSavedLayout();

		const markup = renderToString(<TestLayout />);

		expect(markup).toContain("flex-basis:75%");
		expect(markup).not.toContain("0.6006");
	});

	it("hydrates without a mismatch when a saved layout exists", async () => {
		const markup = renderToString(<TestLayout />);
		seedSavedLayout();

		const originalResizeObserver = globalThis.ResizeObserver;
		Object.defineProperty(globalThis, "ResizeObserver", {
			configurable: true,
			value: class {
				observe() {}
				unobserve() {}
				disconnect() {}
			},
		});

		const consoleError = vi
			.spyOn(console, "error")
			.mockImplementation(() => undefined);
		const recoverableErrors: unknown[] = [];
		const container = document.createElement("div");
		container.innerHTML = markup;
		document.body.appendChild(container);
		let root: Root | undefined;

		try {
			await act(async () => {
				root = hydrateRoot(container, <TestLayout />, {
					onRecoverableError: (error) => {
						recoverableErrors.push(error);
					},
				});
			});

			expect(recoverableErrors).toEqual([]);
			expect(consoleError.mock.calls.flat().join(" ")).not.toMatch(/hydrat/i);

			const primaryPanel =
				container.querySelector<HTMLElement>("#primary-panel");
			expect(primaryPanel?.style.flexGrow).toBe("0.6006");
			expect(primaryPanel?.style.flexBasis).toBe("0px");
		} finally {
			if (root) {
				await act(async () => {
					root?.unmount();
				});
			}
			container.remove();
			if (originalResizeObserver) {
				Object.defineProperty(globalThis, "ResizeObserver", {
					configurable: true,
					value: originalResizeObserver,
				});
			} else {
				Reflect.deleteProperty(globalThis, "ResizeObserver");
			}
		}
	});

	it("renders a full-height separator for a horizontal panel group", () => {
		const markup = renderToString(<TestLayout />);

		expect(markup).toContain('aria-orientation="vertical"');
		expect(markup).toContain("self-stretch");
		expect(markup).toContain("aria-[orientation=horizontal]:h-px");
	});
});
