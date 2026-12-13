import { describe, expect, it } from "vitest";

import {
	matchesAttendedFilter,
	parseAttendedFilter,
} from "~/lib/attended-filter";

describe("attended-filter", () => {
	it("parses valid filters and rejects others", () => {
		expect(parseAttendedFilter("in-person")).toBe("in-person");
		expect(parseAttendedFilter("online")).toBe("online");
		expect(parseAttendedFilter("not-registered")).toBe("not-registered");
		expect(parseAttendedFilter("all")).toBe("all");
		expect(parseAttendedFilter("bogus")).toBeUndefined();
		expect(parseAttendedFilter(undefined)).toBeUndefined();
		expect(parseAttendedFilter(42)).toBeUndefined();
	});

	it("matches in-person only when attended in person", () => {
		expect(
			matchesAttendedFilter(
				{ attended: true, attended_in_person: true },
				"in-person",
			),
		).toBe(true);
		expect(
			matchesAttendedFilter(
				{ attended: true, attended_in_person: false },
				"in-person",
			),
		).toBe(false);
		expect(
			matchesAttendedFilter(
				{ attended: false, attended_in_person: true },
				"in-person",
			),
		).toBe(false);
	});

	it("matches online only when attended remotely", () => {
		expect(
			matchesAttendedFilter(
				{ attended: true, attended_in_person: false },
				"online",
			),
		).toBe(true);
		expect(
			matchesAttendedFilter(
				{ attended: true, attended_in_person: null },
				"online",
			),
		).toBe(true);
		expect(
			matchesAttendedFilter({ attended: true, attended_in_person: true }, "online"),
		).toBe(false);
	});

	it("matches not-registered when not attended", () => {
		expect(matchesAttendedFilter({ attended: false }, "not-registered")).toBe(
			true,
		);
		expect(matchesAttendedFilter({}, "not-registered")).toBe(true);
		expect(matchesAttendedFilter({ attended: true }, "not-registered")).toBe(
			false,
		);
	});

	it("matches everything for all", () => {
		expect(matchesAttendedFilter({}, "all")).toBe(true);
		expect(
			matchesAttendedFilter(
				{ attended: true, attended_in_person: true },
				"all",
			),
		).toBe(true);
	});
});
