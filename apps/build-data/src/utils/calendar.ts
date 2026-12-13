export interface CalendarEvent {
	uid: string;
	startsAt: Date;
	endsAt: Date;
	summary: string;
	location?: string;
	description?: string;
	url?: string;
}

export interface CalendarDocument {
	prodId: string;
	name: string;
	description?: string;
	refreshInterval?: string;
}

export function escapeCalendarText(value: string): string {
	return value
		.replace(/\\/g, "\\\\")
		.replace(/;/g, "\\;")
		.replace(/,/g, "\\,")
		.replace(/\r\n|\r|\n/g, "\\n");
}

export function formatCalendarDateTime(date: Date): string {
	return date
		.toISOString()
		.replace(/[-:]/g, "")
		.replace(/\.\d{3}/, "");
}

export function foldCalendarLine(line: string): string {
	const bytes = new TextEncoder().encode(line);

	if (bytes.length <= 75) {
		return line;
	}

	const decoder = new TextDecoder();
	const parts: string[] = [];
	let start = 0;
	let limit = 75;

	while (start < bytes.length) {
		let end = Math.min(start + limit, bytes.length);

		while (end > start && end < bytes.length && (bytes[end] & 0xc0) === 0x80) {
			end--;
		}

		parts.push(decoder.decode(bytes.subarray(start, end)));
		start = end;
		limit = 74;
	}

	return parts.join("\r\n ");
}

function calendarLines(
	document: CalendarDocument,
	events: CalendarEvent[],
	stamp: Date,
): string[] {
	const lines = [
		"BEGIN:VCALENDAR",
		"VERSION:2.0",
		`PRODID:${document.prodId}`,
		"CALSCALE:GREGORIAN",
		"METHOD:PUBLISH",
		`NAME:${escapeCalendarText(document.name)}`,
	];

	if (document.description) {
		lines.push(`DESCRIPTION:${escapeCalendarText(document.description)}`);
	}

	if (document.refreshInterval) {
		lines.push(`REFRESH-INTERVAL;VALUE=DURATION:${document.refreshInterval}`);
	}

	const stampValue = formatCalendarDateTime(stamp);

	for (const event of events) {
		lines.push(
			"BEGIN:VEVENT",
			`UID:${event.uid}`,
			`DTSTAMP:${stampValue}`,
			`DTSTART:${formatCalendarDateTime(event.startsAt)}`,
			`DTEND:${formatCalendarDateTime(event.endsAt)}`,
			`SUMMARY:${escapeCalendarText(event.summary)}`,
		);

		if (event.location) {
			lines.push(`LOCATION:${escapeCalendarText(event.location)}`);
		}

		if (event.description) {
			lines.push(`DESCRIPTION:${escapeCalendarText(event.description)}`);
		}

		if (event.url) {
			lines.push(`URL:${event.url}`);
		}

		lines.push("END:VEVENT");
	}

	lines.push("END:VCALENDAR");

	return lines;
}

export function formatCalendar(
	document: CalendarDocument,
	events: CalendarEvent[],
	stamp: Date,
): string {
	return `${calendarLines(document, events, stamp)
		.map(foldCalendarLine)
		.join("\r\n")}\r\n`;
}
