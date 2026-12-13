import type { Conference, Person, ProcessedEvent } from "../../types";

export interface Schedule {
	conference: Conference;
	persons: Person[];
	days: ScheduleDay[];
}

export interface ScheduleDay {
	id: number;
	date: string;
	start: string;
	end: string;
	rooms: ScheduleRoom[];
}

export interface ScheduleRoom {
	name: string;
	slug: string;
	events: ProcessedEvent[];
}
