import { conferenceConfig } from "@roomisfull/conference";
import { getEventPageUrl } from "@roomisfull/conference/paths";
import {
	calculateEndTime,
	getEventDateTime,
	parseEventDuration,
} from "~/lib/dateTime";
import type { ConferenceData, Event } from "~/types/conference";
import { serialiseJsonForHtml } from "./json";

export function getEventMetadataJson(
	event: Event,
	conference: ConferenceData,
	year: number,
): string {
	const start = getEventDateTime(event, conference);
	const end = start
		? new Date(start.getTime() + parseEventDuration(event.duration))
		: undefined;
	return serialiseJsonForHtml({
		"@context": "https://schema.org",
		"@type": "Event",
		name: event.title,
		description: event.description || event.abstract || "",
		startDate: start?.toISOString(),
		endDate: end?.toISOString(),
		location: { "@type": "Place", name: event.room },
		organizer: {
			"@type": "Organization",
			name: conferenceConfig.name,
			url: conferenceConfig.website,
		},
		url: getEventPageUrl(conferenceConfig, event.id, year),
		attendee: event.persons?.map((name) => ({ "@type": "Person", name })),
	});
}

export function getEventHeaderMetadata(event: Event, year: number) {
	const day = Array.isArray(event.day) ? event.day[0] : event.day;
	const endTime = calculateEndTime(event.startTime, event.duration);
	const metadata = [
		{
			text: event.room,
			href: `/rooms/${encodeURIComponent(event.room)}`,
			search: { day: String(day), year },
		},
		{ text: `Day ${day}` },
		{ text: `${event.startTime} – ${endTime}` },
	];

	if (event.format && event.format.trim().toLowerCase() !== "talk") {
		metadata.push({ text: event.format });
	}

	if (event.persons?.length) {
		metadata.push({ text: `Speakers: ${event.persons.join(", ")}` });
	}

	return metadata;
}
