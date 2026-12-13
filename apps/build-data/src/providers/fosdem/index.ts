import { createLogger } from "../../lib/logger";
import type { BuildDataResult } from "../../types";
import { validateSchedule } from "../../utils/validate-schedule";
import { processScheduleData } from "./aggregate";
import { fetchSchedule } from "./fetch";
import { parseXml } from "./xml";
import { parsePretalx } from "./pretalx";
import { constants } from "./constants";

export async function buildData({
	year,
}: {
	year: string;
}): Promise<BuildDataResult> {
	if (!year || !/^\d{4}$/.test(year)) {
		throw new Error("Invalid year format. Expected YYYY");
	}

	const logger = createLogger({ scope: "buildData", year });

	try {
		const legacy = Number(year) < 2027;
		const url = legacy
			? `https://fosdem.org/${year}/schedule/xml`
			: constants.SCHEDULE_LINK.replace("${YEAR}", year);
		const text = await fetchSchedule(url, logger);
		const data = legacy ? await parseXml(text, year) : parsePretalx(text, year);
		const result = processScheduleData(data);

		if (!legacy) {
			validateSchedule(result);
		}

		logger.info("Build data completed", {
			eventCount: Object.keys(result.events ?? {}).length,
			trackCount: Object.keys(result.tracks ?? {}).length,
		});

		return result;
	} catch (error) {
		logger.error("Error building data", {
			error: error instanceof Error ? error.message : String(error),
		});

		throw error;
	}
}
