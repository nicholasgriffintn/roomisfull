export interface PretalxConference {
	acronym: string;
	title: string;
	start: string;
	end: string;
	time_zone_name: string;
	timeslot_duration: string;
	tracks: PretalxTrack[];
	rooms: PretalxRoom[];
	fringe?: {
		name: string;
		location: string;
		url: string;
		starts: string;
		ends: string;
		cost?: string | null;
		registration?: string | null;
		contact?: string | null;
	}[];
	days: {
		index: number;
		date: string;
		day_start: string;
		day_end: string;
		rooms: Record<string, PretalxTalk[]>;
	}[];
}

export interface PretalxRoom {
	name: string;
	description: string;
	capacity?: number;
	guid?: string;
}

export interface PretalxTrack {
	color?: string;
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
	guid?: string;
	type?: string;
	code?: string;
	date?: string;
	origin_url?: string;
	logo?: string | null;
	recording_license?: string;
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
	persons: {
		code: string;
		name: string;
		biography?: string | null;
		guid?: string;
		avatar?: string | null;
		url?: string;
	}[];
	links: Resource[];
	attachments: Resource[];
}
