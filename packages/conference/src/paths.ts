import type { ConferenceConfig } from "./types.ts";

export function getDataKey(
	config: ConferenceConfig,
	year: number | string,
	section?: string,
): string {
	return `${config.dataPrefix}-${year}${section ? `-${section}` : ""}.json`;
}

export function getDataUrl(
	config: ConferenceConfig,
	year: number | string,
	section?: string,
): string {
	return `${config.dataUrl}/${getDataKey(config, year, section)}`;
}

export function getCalendarKey(
	config: ConferenceConfig,
	year: number | string,
	section?: string,
): string {
	return `${config.dataPrefix}-${year}${section ? `-${section}` : ""}.ics`;
}

export function getCalendarUrl(
	config: ConferenceConfig,
	year: number | string,
	section?: string,
): string {
	return `${config.dataUrl}/${getCalendarKey(config, year, section)}`;
}

export function getEventPageUrl(
	config: ConferenceConfig,
	eventId: string,
	year: number | string,
): string {
	return `${config.appUrl}/event/${encodeURIComponent(eventId)}?year=${year}`;
}
