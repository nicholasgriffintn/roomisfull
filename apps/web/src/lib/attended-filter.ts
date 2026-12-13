export const ATTENDED_FILTERS = [
	"all",
	"in-person",
	"online",
	"not-registered",
] as const;

export type AttendedFilter = (typeof ATTENDED_FILTERS)[number];

export const ATTENDED_FILTER_LABELS: Record<AttendedFilter, string> = {
	all: "All",
	"in-person": "In Person",
	online: "Online",
	"not-registered": "Not Registered",
};

export function parseAttendedFilter(
	value: unknown,
): AttendedFilter | undefined {
	return ATTENDED_FILTERS.includes(value as AttendedFilter)
		? (value as AttendedFilter)
		: undefined;
}

type AttendedLike = {
	attended?: boolean | null;
	attended_in_person?: boolean | null;
};

export function matchesAttendedFilter(
	bookmark: AttendedLike,
	filter: AttendedFilter,
): boolean {
	switch (filter) {
		case "in-person":
			return bookmark.attended === true && bookmark.attended_in_person === true;
		case "online":
			return bookmark.attended === true && bookmark.attended_in_person !== true;
		case "not-registered":
			return bookmark.attended !== true;
		default:
			return true;
	}
}
