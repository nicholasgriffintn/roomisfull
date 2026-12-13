import {
	dateTimeInZone,
	isInSession,
	parseEventDuration,
} from "@roomisfull/conference/utils/date";
import type { Event, ConferenceData } from "~/types/conference";
import { constants } from "~/constants";

export function formatTime(seconds?: number | null) {
	if (seconds == null) {
		return null;
	}
	const minutes = Math.floor(seconds / 60);
	const remainingSeconds = Math.floor(seconds % 60);
	return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
}

export function createStandardDate(date: Date | string | number) {
	if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
		return new Date(`${date}T00:00:00`);
	}

	return new Date(
		new Date(date).toLocaleString("en-US", { timeZone: constants.TIME_ZONE }),
	);
}

const shortDate = new Intl.DateTimeFormat("en-GB", {
	day: "numeric",
	month: "short",
});

export function formatDateRange(start: string, end: string) {
	return shortDate.formatRange(
		createStandardDate(start),
		createStandardDate(end),
	);
}

export function formatDay(date: string) {
	return createStandardDate(date).toLocaleDateString("en-GB", {
		weekday: "long",
		day: "numeric",
		month: "long",
	});
}

export function formatDate(date: Date | string | number) {
	return createStandardDate(date).toLocaleDateString(undefined, {
		month: "short",
		day: "numeric",
		hour: "2-digit",
		minute: "2-digit",
		timeZone: constants.TIME_ZONE,
	});
}

export function get24HrFormat(str: string) {
	const _t = str.split(/[^0-9]/g);
	_t[0] = String(+_t[0] + (str.indexOf("pm") > -1 && +_t[0] !== 12 ? 12 : 0));
	return _t.join("");
}

export function calculateEndTime(startTime: string, duration: string) {
	const [startHours, startMinutes] = startTime.split(":").map(Number);
	const [durationHours, durationMinutes] = duration.split(":").map(Number);

	const totalMinutes =
		startHours * 60 + startMinutes + (durationHours * 60 + durationMinutes);
	const endHours = Math.floor(totalMinutes / 60);
	const endMinutes = totalMinutes % 60;

	return `${String(endHours).padStart(2, "0")}:${String(endMinutes).padStart(2, "0")}`;
}

export { parseEventDuration };

export function getEventDateTime(
	event: Event,
	conference: ConferenceData,
): Date | null {
	if (event.startsAt) {
		return new Date(event.startsAt);
	}

	if (
		!conference?.days ||
		!Array.isArray(conference.days) ||
		conference.days.length === 0 ||
		!event.day
	) {
		return null;
	}

	const dayIndex = Number(event.day) - 1;
	if (dayIndex < 0 || dayIndex >= conference.days.length) {
		return null;
	}

	if (!conference.days[dayIndex]) {
		return null;
	}

	try {
		return new Date(
			dateTimeInZone(
				conference.days[dayIndex],
				`${event.startTime}:00`,
				conference.time_zone_name || constants.TIME_ZONE,
			),
		);
	} catch {
		return null;
	}
}

export function isEventLive(
	event: Event,
	conference: ConferenceData,
	referenceTime?: Date,
): boolean {
	try {
		const now = referenceTime ?? new Date();
		const eventStart = getEventDateTime(event, conference);

		if (!eventStart) {
			return false;
		}

		return isInSession(eventStart.getTime(), event.duration, now.getTime());
	} catch (error) {
		console.error("Error checking if event is live:", error);
		return false;
	}
}

export function isEventUpcoming(
	event: Event,
	conference: ConferenceData,
	withinMinutes = 30,
	referenceTime?: Date,
): boolean {
	try {
		const now = referenceTime ?? new Date();
		const eventStart = getEventDateTime(event, conference);

		if (!eventStart) {
			return false;
		}

		const timeUntilStart = eventStart.getTime() - now.getTime();
		return timeUntilStart > 0 && timeUntilStart <= withinMinutes * 60 * 1000;
	} catch (error) {
		console.error("Error checking if event is upcoming:", error);
		return false;
	}
}

export function isEventFinished(
	event: Event,
	conference: ConferenceData,
	referenceTime?: Date,
): boolean {
	try {
		const now = referenceTime ?? new Date();
		const eventStart = getEventDateTime(event, conference);

		if (!eventStart) {
			return false;
		}

		const duration = parseEventDuration(event.duration);
		const eventEnd = new Date(eventStart.getTime() + duration);

		return now >= eventEnd;
	} catch (error) {
		console.error("Error checking if event is finished:", error);
		return false;
	}
}

export function calculateTransitionTime(event1: Event, event2: Event) {
	const [hours1, minutes1] = calculateEndTime(event1.startTime, event1.duration)
		.split(":")
		.map(Number);
	const [hours2, minutes2] = event2.startTime.split(":").map(Number);

	const totalMinutes1 = hours1 * 60 + minutes1;
	const totalMinutes2 = hours2 * 60 + minutes2;

	return totalMinutes2 - totalMinutes1;
}

export function isConferenceMoreThanOneMonthAway(
	conference: ConferenceData,
	referenceDate?: Date,
): boolean {
	try {
		const now = referenceDate
			? createStandardDate(referenceDate)
			: createStandardDate(new Date());
		const conferenceStart = createStandardDate(conference.start);

		const diffTime = conferenceStart.getTime() - now.getTime();
		const diffDays = diffTime / (1000 * 60 * 60 * 24);
		const diffMonths = diffDays / 30.44; // Average days in a month

		return diffMonths > 1;
	} catch (error) {
		console.error(
			"Error checking if conference is more than 1 month away:",
			error,
		);
		return false;
	}
}

type DayLike = { id: string; date?: string };

export function resolveTodayDayId(
	days: Array<DayLike> | Record<string, DayLike> | undefined,
): string | undefined {
	if (!days) {
		return undefined;
	}

	const resolvedDays = Array.isArray(days) ? days : Object.values(days);

	if (resolvedDays.length === 0) {
		return undefined;
	}

	const today = createStandardDate(new Date());
	const targetYear = today.getFullYear();
	const targetMonth = today.getMonth();
	const targetDate = today.getDate();

	return resolvedDays.find((day) => {
		if (!day.date) {
			return false;
		}

		const dayDate = createStandardDate(day.date);
		return (
			dayDate.getFullYear() === targetYear &&
			dayDate.getMonth() === targetMonth &&
			dayDate.getDate() === targetDate
		);
	})?.id;
}
