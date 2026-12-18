import {
	createMcpHandler,
	McpServer,
} from "@modelcontextprotocol/server";
import { deployment } from "@roomisfull/conference/deployment";
import { getDataUrl, getEventPageUrl } from "@roomisfull/conference/paths";
import Fuse from "fuse.js";
import * as z from "zod/v4";

import { createSearchIndex, EVENT_SEARCH_KEYS } from "~/lib/search";
import type { Conference, Event } from "~/types/conference";
import { sanitiseString } from "~/utils/sanitise";

function textResult(value: unknown) {
	return { content: [{ type: "text" as const, text: JSON.stringify(value) }] };
}

function createMcpServer(): McpServer {
	const conference = deployment.conference;
	const server = new McpServer({
		name: conference?.appName ?? "roomisfull-directory",
		version: "1.0.0",
	});

	if (!conference) {
		return server;
	}
	const activeConference = conference;

	function resolveYear(year: number | undefined): number {
		const resolvedYear = year ?? activeConference.defaultYear;
		if (!activeConference.years.includes(resolvedYear)) {
			throw new Error(
				`Unsupported year ${resolvedYear}; available years are ${activeConference.years.join(", ")}`,
			);
		}
		return resolvedYear;
	}

	async function fetchSchedule(year: number): Promise<Conference> {
		const response = await fetch(getDataUrl(activeConference, year), {
			cf: { cacheTtl: 300, cacheEverything: true },
		});
		if (!response.ok) {
			throw new Error(`Failed to fetch ${year} schedule: ${response.status}`);
		}
		return (await response.json()) as Conference;
	}

	server.registerTool(
		"search_events",
		{
			description:
				"Search session titles, descriptions, abstracts, speakers, rooms, and tracks.",
			inputSchema: z.object({
				year: z.number().int().optional(),
				query: z.string().trim().min(1).max(120),
				room: z.string().trim().min(1).max(120).optional(),
				track: z.string().trim().min(1).max(120).optional(),
				limit: z.number().int().min(1).max(50).default(20),
			}),
		},
		async ({ year, query, room, track, limit }) => {
			const resolvedYear = resolveYear(year);
			const data = await fetchSchedule(resolvedYear);
			const events = Object.values(data.events).filter(
				(event) =>
					(!room || event.room.toLowerCase().includes(room.toLowerCase())) &&
					(!track ||
						event.track?.toLowerCase().includes(track.toLowerCase())),
			);
			const matches = createSearchIndex(
				Fuse,
				events,
				EVENT_SEARCH_KEYS,
			).search(query, { limit });

			return textResult({
				year: resolvedYear,
				events: matches.map((match: { item: Event }) => ({
					id: match.item.id,
					title: match.item.title,
					abstract: sanitiseString(match.item.abstract || "").slice(0, 400),
					persons: match.item.persons,
					room: match.item.room,
					track: match.item.track,
					day: match.item.day,
					startTime: match.item.startTime,
					duration: match.item.duration,
					url: getEventPageUrl(activeConference, match.item.id, resolvedYear),
				})),
			});
		},
	);

	server.registerTool(
		"get_event_details",
		{
			description: "Get details for a conference event by event ID and year.",
			inputSchema: z.object({
				year: z.number().int().optional(),
				eventId: z.string().trim().min(1).max(200),
			}),
		},
		async ({ year, eventId }) => {
			const resolvedYear = resolveYear(year);
			const data = await fetchSchedule(resolvedYear);
			const event = data.events[eventId];
			if (!event) {
				throw new Error(`Event ${eventId} was not found in ${resolvedYear}`);
			}
			return textResult({
				id: event.id,
				title: event.title,
				abstract: sanitiseString(event.abstract || ""),
				description: sanitiseString(event.description || "").slice(0, 3000),
				persons: event.persons,
				room: event.room,
				track: event.track,
				day: event.day,
				startTime: event.startTime,
				duration: event.duration,
				url: getEventPageUrl(activeConference, event.id, resolvedYear),
				officialUrl: event.url,
				links: event.links,
				attachments: event.attachments,
				streams: event.streams,
			});
		},
	);

	return server;
}

export const mcpHandler = createMcpHandler(createMcpServer, {
	maxRequestBodySize: 64 * 1024,
	responseMode: "json",
});
