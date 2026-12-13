import type { ConferenceConfig } from "@roomisfull/conference/types";
import { conferenceConfig } from "@roomisfull/conference";
import { getDataKey } from "@roomisfull/conference/paths";
import { createConferenceTemplate } from "./template";
import { buildCalendarFiles, type CalendarFile } from "./calendar-files";
import { createFosdemTemplate } from "../providers/fosdem/template";
import type { BuildDataResult } from "../types";
import { computeWeakEtag } from "../utils/hash";
import type { createLogger } from "./logger";

type Logger = Pick<ReturnType<typeof createLogger>, "info">;

interface YearFileBucket {
	head(key: string): Promise<unknown | null>;
	put(key: string, value: string, options?: R2PutOptions): Promise<unknown>;
	get(key: string): Promise<{ text(): Promise<string> } | null>;
	delete(key: string): Promise<unknown>;
}

interface YearFile {
	key: string;
	data: unknown;
	description: "full" | "core" | "tracks" | "events" | "persons";
	pretty: boolean;
}

export const createYearTemplate = (
	year: string,
	config: ConferenceConfig = conferenceConfig,
): BuildDataResult => {
	if (config.schedule.provider === "fosdem") {
		return createFosdemTemplate(year);
	}

	return createConferenceTemplate(config, year);
};

const getYearFiles = (
	data: BuildDataResult,
	year: string,
	config: ConferenceConfig,
): YearFile[] => {
	const files: YearFile[] = [
		{
			key: getDataKey(config, year),
			data,
			description: "full",
			pretty: true,
		},
		{
			key: getDataKey(config, year, "core"),
			data: {
				conference: data.conference,
				days: data.days,
				types: data.types,
				buildings: data.buildings,
			},
			description: "core",
			pretty: false,
		},
		{
			key: getDataKey(config, year, "tracks"),
			data: { tracks: data.tracks, rooms: data.rooms },
			description: "tracks",
			pretty: false,
		},
		{
			key: getDataKey(config, year, "events"),
			data: { events: data.events },
			description: "events",
			pretty: false,
		},
		{
			key: getDataKey(config, year, "persons"),
			data: { persons: data.persons ?? {} },
			description: "persons",
			pretty: false,
		},
	];

	return files;
};

const uploadYearFile = async (
	bucket: YearFileBucket,
	file: YearFile,
	year: string,
	logger: Logger,
) => {
	const serialized = JSON.stringify(
		file.data,
		null,
		file.pretty ? 2 : undefined,
	);
	const etag = await computeWeakEtag(serialized);

	await bucket.put(file.key, serialized, {
		httpMetadata: {
			contentType: "application/json",
			cacheControl: "public, max-age=600",
		},
		customMetadata: {
			year,
			etag,
			type: file.description,
		},
	});

	logger.info("Uploaded year file to R2", {
		key: file.key,
		type: file.description,
		size: serialized.length,
		etag,
	});
};

const CALENDAR_UPLOAD_CONCURRENCY = 50;

const readCalendarManifest = async (
	bucket: YearFileBucket,
	key: string,
): Promise<Record<string, string>> => {
	try {
		const object = await bucket.get(key);
		const text = await object?.text();

		if (!text) {
			return {};
		}

		const parsed: unknown = JSON.parse(text);
		const files =
			typeof parsed === "object" && parsed !== null
				? (parsed as { files?: unknown }).files
				: undefined;

		if (typeof files !== "object" || files === null) {
			return {};
		}

		return Object.fromEntries(
			Object.entries(files).filter(
				(entry): entry is [string, string] => typeof entry[1] === "string",
			),
		);
	} catch {
		return {};
	}
};

const uploadCalendarFiles = async (
	bucket: YearFileBucket,
	files: CalendarFile[],
	year: string,
	logger: Logger,
	config: ConferenceConfig,
) => {
	const manifestKey = getDataKey(config, year, "calendars");
	const previous = await readCalendarManifest(bucket, manifestKey);
	const current = new Set(files.map((file) => file.key));
	const changed = files.filter((file) => previous[file.key] !== file.etag);
	const removed = Object.keys(previous).filter((key) => !current.has(key));

	for (
		let index = 0;
		index < changed.length;
		index += CALENDAR_UPLOAD_CONCURRENCY
	) {
		const chunk = changed.slice(index, index + CALENDAR_UPLOAD_CONCURRENCY);
		await Promise.all(
			chunk.map((file) =>
				bucket.put(file.key, file.content, {
					httpMetadata: {
						contentType: "text/calendar; charset=utf-8",
						cacheControl: "public, max-age=600",
					},
					customMetadata: { year, etag: file.etag, type: "calendar" },
				}),
			),
		);
	}

	for (const key of removed) {
		await bucket.delete(key);
	}

	if (changed.length || removed.length || !Object.keys(previous).length) {
		await bucket.put(
			manifestKey,
			JSON.stringify({
				files: Object.fromEntries(files.map((file) => [file.key, file.etag])),
			}),
			{
				httpMetadata: {
					contentType: "application/json",
					cacheControl: "public, max-age=600",
				},
				customMetadata: { year, type: "calendars" },
			},
		);
	}

	logger.info("Uploaded calendar files to R2", {
		count: files.length,
		changed: changed.length,
		removed: removed.length,
	});
};

export const uploadYearFiles = async (
	bucket: YearFileBucket,
	data: BuildDataResult,
	year: string,
	logger: Logger,
	config: ConferenceConfig = conferenceConfig,
) => {
	const calendarFiles = await buildCalendarFiles(data, year, config);
	await uploadCalendarFiles(bucket, calendarFiles, year, logger, config);

	await Promise.all(
		getYearFiles(data, year, config).map((file) =>
			uploadYearFile(bucket, file, year, logger),
		),
	);
};

export const ensureYearFiles = async (
	bucket: YearFileBucket,
	year: string,
	logger: Logger,
	config: ConferenceConfig = conferenceConfig,
): Promise<BuildDataResult | null> => {
	const template = createYearTemplate(year, config);
	const files = getYearFiles(template, year, config);
	const existingFiles = await Promise.all(
		files.map((file) => bucket.head(file.key)),
	);
	const missingFiles = files.filter((_, index) => !existingFiles[index]);
	const fullFileWasMissing = !existingFiles[0];

	if (missingFiles.length === 0) {
		return null;
	}

	await Promise.all(
		missingFiles.map((file) => uploadYearFile(bucket, file, year, logger)),
	);

	logger.info("Created missing year files from template", {
		keys: missingFiles.map((file) => file.key),
	});

	return fullFileWasMissing ? template : null;
};
