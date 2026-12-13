import { describe, expect, it } from "vitest";

import {
	getScrollRetryTarget,
	recordScrollPosition,
} from "~/lib/scroll-restoration";

describe("scroll-restoration", () => {
	it("records positions by key, ignoring invalid values", () => {
		const positions = new Map<string, number>();
		recordScrollPosition(positions, "a", 120);
		recordScrollPosition(positions, "", 50);
		recordScrollPosition(positions, "b", Number.NaN);

		expect(positions.get("a")).toBe(120);
		expect(positions.has("b")).toBe(false);
		expect(positions.size).toBe(1);
	});

	it("returns the saved target when the page has not reached it yet", () => {
		const positions = new Map([["key-1", 800]]);
		expect(
			getScrollRetryTarget({
				positions,
				key: "key-1",
				currentScrollY: 0,
			}),
		).toBe(800);
	});

	it("returns null once the position has been reached", () => {
		const positions = new Map([["key-1", 800]]);
		expect(
			getScrollRetryTarget({
				positions,
				key: "key-1",
				currentScrollY: 800,
			}),
		).toBeNull();
		expect(
			getScrollRetryTarget({
				positions,
				key: "key-1",
				currentScrollY: 799,
			}),
		).toBeNull();
	});

	it("returns null for new locations, top positions and hash navigation", () => {
		const positions = new Map([
			["key-1", 800],
			["key-2", 0],
		]);
		expect(
			getScrollRetryTarget({
				positions,
				key: "missing",
				currentScrollY: 0,
			}),
		).toBeNull();
		expect(
			getScrollRetryTarget({
				positions,
				key: "key-2",
				currentScrollY: 0,
			}),
		).toBeNull();
		expect(
			getScrollRetryTarget({
				positions,
				key: "key-1",
				hash: "chat",
				currentScrollY: 0,
			}),
		).toBeNull();
	});
});
