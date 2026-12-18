import { conferenceConfig } from "@roomisfull/conference";
import { getEventPageUrl } from "@roomisfull/conference/paths";
import { parseEventDuration } from "@roomisfull/conference/utils/date";
import { getEventDateTime } from "~/lib/dateTime";
import type { Conference, Event } from "~/types/conference";

function escapeCalendarText(value: string): string {
	return value
		.replace(/\\/g, "\\\\")
		.replace(/;/g, "\\;")
		.replace(/,/g, "\\,")
		.replace(/\r\n|\r|\n/g, "\\n");
}

function formatUtc(date: Date): string {
	return date
		.toISOString()
		.replace(/[-:]/g, "")
		.replace(/\.\d{3}/, "");
}

function foldLine(line: string): string {
	if (line.length <= 73) {
		return line;
	}
	const parts: string[] = [];
	for (let start = 0; start < line.length; start += 73) {
		parts.push(line.slice(start, start + 73));
	}
	return parts.join("\r\n ");
}

export function buildPersonalCalendar(
	scheduleData: Conference,
	events: Event[],
	now = new Date(),
): string {
	const stamp = formatUtc(now);
	const lines = [
		"BEGIN:VCALENDAR",
		"VERSION:2.0",
		"PRODID:-//Room is Full//Personal Schedule//EN",
		"CALSCALE:GREGORIAN",
		"METHOD:PUBLISH",
		`NAME:${escapeCalendarText(`My ${conferenceConfig.name} schedule`)}`,
	];

	const sorted = [...events].sort((a, b) => {
		const aStart = getEventDateTime(a, scheduleData.conference)?.getTime() ?? 0;
		const bStart = getEventDateTime(b, scheduleData.conference)?.getTime() ?? 0;
		return aStart - bStart;
	});

	for (const event of sorted) {
		const start = getEventDateTime(event, scheduleData.conference);
		if (!start) {
			continue;
		}
		const end = new Date(start.getTime() + parseEventDuration(event.duration));
		const url = getEventPageUrl(
			conferenceConfig,
			event.id,
			scheduleData.conference.start.slice(0, 4),
		);
		lines.push(
			"BEGIN:VEVENT",
			`UID:${event.id}@roomisfull`,
			`DTSTAMP:${stamp}`,
			`DTSTART:${formatUtc(start)}`,
			`DTEND:${formatUtc(end)}`,
			`SUMMARY:${escapeCalendarText(event.title)}`,
		);
		if (event.room) {
			lines.push(`LOCATION:${escapeCalendarText(event.room)}`);
		}
		const description = [event.subtitle, event.abstract]
			.filter(Boolean)
			.join("\n\n");
		if (description) {
			lines.push(`DESCRIPTION:${escapeCalendarText(description)}`);
		}
		lines.push(
			`URL:${url}`,
			"BEGIN:VALARM",
			"ACTION:DISPLAY",
			"TRIGGER:-PT15M",
			`DESCRIPTION:${escapeCalendarText(event.title)}`,
			"END:VALARM",
			"END:VEVENT",
		);
	}

	lines.push("END:VCALENDAR");
	return `${lines.map(foldLine).join("\r\n")}\r\n`;
}
