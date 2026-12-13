import type { AnnouncedTrack, RoomDetails } from "@roomisfull/conference/types";
import type { Conference, Person, ProcessedEvent } from "../../types";

export interface Schedule {
	conference: Conference;
	persons: Person[];
	days: ScheduleDay[];
	tracks?: AnnouncedTrack[];
	rooms?: VenueRoom[];
}

export interface ScheduleDay {
	id: number;
	date: string;
	start: string;
	end: string;
	rooms: ScheduleRoom[];
}

export interface VenueRoom extends RoomDetails {
	name: string;
	slug: string;
}

export interface ScheduleRoom extends VenueRoom {
	events: ProcessedEvent[];
}
