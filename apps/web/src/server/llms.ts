import { brand } from "@roomisfull/conference/brand";
import { deployment } from "@roomisfull/conference/deployment";
import { getCalendarUrl, getDataUrl } from "@roomisfull/conference/paths";
import { getConferences } from "@roomisfull/conference/registry";

function createLlmsText(): string {
	const conference = deployment.conference;
	let content: string[];

	if (conference) {
		const editionDates = conference.editions[String(conference.defaultYear)]?.dates;
		content = [
			`# ${conference.appName}`,
			`> ${conference.appName} is a companion app for ${conference.name}. Use it to search the programme, plan a personal schedule, bookmark talks, take notes, and share plans with other attendees.`,
			"",
			`Base URL: ${conference.appUrl}/`,
			"",
			"## Conference",
			`- Official website: [${conference.name}](${conference.website})`,
			`- Edition: ${conference.defaultYear}${editionDates ? ` (${editionDates.join(" and ")})` : ""}`,
			`- Venue: ${conference.venue}`,
			`- Location: ${conference.city}`,
			`- Time zone: ${conference.timeZone}`,
			`- Supported years: ${conference.years.join(", ")}`,
			"",
			"## Use the app",
			`- [Search the programme](${conference.appUrl}/search): find sessions by title, description, speaker, room, or track`,
			`- [Browse rooms](${conference.appUrl}/rooms): view room schedules`,
			`- [Browse speakers](${conference.appUrl}/speakers): find sessions by speaker`,
			...(conference.map
				? [`- [Venue map](${conference.appUrl}/map): ${conference.map.description}`]
				: []),
			"- Save bookmarks and notes in a personal schedule; sign in to sync across devices or share a schedule.",
			"",
			"## Programme data",
			`- [${conference.defaultYear} schedule JSON](${getDataUrl(conference, conference.defaultYear)}): structured programme data`,
			`- [${conference.defaultYear} calendar](${getCalendarUrl(conference, conference.defaultYear)}): import programme sessions into a calendar`,
			"",
			"## MCP",
			`- [MCP endpoint](${conference.appUrl}/mcp): read-only search_events (year, query, optional room or track filters) and get_event_details (event ID and year) tools`,
		];
	} else {
		content = [
			`# ${brand.name}`,
			`> ${brand.description}`,
			"",
			`Base URL: ${brand.appUrl}/`,
			"",
			"Room is Full has a directory site and separate companion sites for each configured conference. Each companion site has its own schedule, bookmarks, notes, and MCP endpoint.",
			"",
			"## Conference sites",
			...getConferences().map(
				(item) =>
					`- [${item.name}](${item.appUrl}/): ${item.city}; official website: ${item.website}`,
			),
			"",
			"## Project",
			`- [Source code](${brand.repository})`,
		];
	}

	return content.join("\n");
}

export function handleLlmsRequest(request: Request): Response | undefined {
	const url = new URL(request.url);
	if (url.pathname !== "/llms.txt" || !["GET", "HEAD"].includes(request.method)) {
		return;
	}

	return new Response(request.method === "HEAD" ? null : createLlmsText(), {
		headers: {
			"Content-Type": "text/markdown; charset=utf-8",
			"Cache-Control": "public, max-age=3600",
		},
	});
}
