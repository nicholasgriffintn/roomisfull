export interface PretalxConference {
	acronym: string;
	title: string;
	start: string;
	end: string;
	time_zone_name: string;
	timeslot_duration: string;
	tracks: PretalxTrack[];
	rooms: { name: string; description: string }[];
	days: {
		index: number;
		date: string;
		day_start: string;
		day_end: string;
		rooms: Record<string, PretalxTalk[]>;
	}[];
}

export interface PretalxTrack {
	name: string;
	slug: string;
	type: string;
	on_website: boolean;
}

interface Resource {
	title: string;
	url: string;
	type: string;
}

export interface PretalxTalk {
	id: number;
	slug: string;
	title: string;
	subtitle?: string;
	abstract?: string;
	description?: string | null;
	language: string;
	room: string;
	track: string;
	start: string;
	duration: string;
	do_not_record: boolean;
	feedback_url?: string;
	persons: { code: string; name: string; biography?: string | null }[];
	links: Resource[];
	attachments: Resource[];
}
