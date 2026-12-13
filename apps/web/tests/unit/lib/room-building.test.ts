import { describe, expect, it } from "vitest";
import { roomBuilding } from "~/lib/room-building";

describe("FOSDEM building selection", () => {
	it.each([
		["AY2.112", "A", "AY"],
		["AZ1.101", "A", "AZ"],
		["AW1.120", "AW", "AW"],
		["UA2.114", "U", "U"],
		["Janson", "J", "J"],
		["Online", undefined, undefined],
	])("locates %s on the campus map", (name, buildingId, expected) => {
		expect(roomBuilding({ name, buildingId })).toBe(expected);
	});
});
