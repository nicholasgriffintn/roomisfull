import type { AnnouncedTrack, FringeEvent } from "@roomisfull/conference/types";
import { isWebUrl } from "@roomisfull/conference/utils/guards";
import type { Person } from "../../types";
import { constants } from "./constants";
import type { VenueRoom } from "./schedule";
import type {
	PretalxConference,
	PretalxRoom,
	PretalxTalk,
	PretalxTrack,
} from "./pretalx-types";

function trackType(track: PretalxTrack) {
	if (track.slug === "devrandom") {
		return "lightningtalk";
	}

	if (Object.hasOwn(constants.TYPES, track.type)) {
		return track.type;
	}

	return "other";
}

export function readTrack(
	track: PretalxTrack,
	baseUrl: string,
): AnnouncedTrack {
	const url = `${baseUrl}track/${encodeURIComponent(track.slug)}/`;

	return {
		id: track.slug,
		name: track.name,
		type: trackType(track),
		color: track.color,
		url,
		calendarUrl: `${url}calendar.ics`,
	};
}

export function readRoom(room: PretalxRoom): VenueRoom {
	const displayName = room.description || room.name;

	return {
		name: displayName.split(" (")[0],
		displayName,
		slug: room.name,
		capacity: room.capacity,
		guid: room.guid,
		navigationUrl: `https://nav.fosdem.org/l/${encodeURIComponent(room.name)}/`,
	};
}

export function readSpeaker(
	speaker: PretalxTalk["persons"][number],
	baseUrl: string,
): Person {
	const slug = speaker.code.toLowerCase();
	const url = `${baseUrl}speaker/${encodeURIComponent(slug)}/`;

	return {
		id: speaker.code,
		textFormat: "markdown",
		slug,
		name: speaker.name,
		guid: speaker.guid,
		url,
		calendarUrl: `${url}calendar.ics`,
		avatarUrl: speaker.avatar ?? undefined,
		biography: speaker.biography ?? undefined,
	};
}

export function readFringe(conference: PretalxConference): FringeEvent[] {
	const events: FringeEvent[] = [];

	for (const activity of conference.fringe ?? []) {
		if (!isWebUrl(activity.url)) {
			continue;
		}

		events.push({
			name: activity.name,
			url: activity.url,
			location: activity.location,
			starts: activity.starts,
			ends: activity.ends,
			cost: activity.cost ?? undefined,
			registration: activity.registration ?? undefined,
			contact: activity.contact ?? undefined,
		});
	}

	return events.sort((a, b) => a.starts.localeCompare(b.starts));
}
