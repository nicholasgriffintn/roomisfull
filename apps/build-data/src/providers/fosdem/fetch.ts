import { delay } from "../../utils/delay";
import type { createLogger } from "../../lib/logger";
import { constants } from "./constants";

export async function fetchSchedule(
	url: string,
	logger: ReturnType<typeof createLogger>,
): Promise<string> {
	for (let attempt = 1; ; attempt++) {
		const controller = new AbortController();
		const timeout = setTimeout(
			() => controller.abort(),
			constants.SCHEDULE_FETCH_TIMEOUT_MS,
		);
		let retry = true;

		try {
			logger.info("Fetching schedule", { url, attempt });
			const response = await fetch(url, { signal: controller.signal });

			if (response.ok) {
				return await response.text();
			}

			retry = response.status >= 500 || response.status === 429;

			throw new Error(
				`Failed to fetch schedule: ${response.status} ${response.statusText}`,
			);
		} catch (error) {
			if (!retry || attempt >= constants.SCHEDULE_FETCH_MAX_RETRIES) {
				if (controller.signal.aborted) {
					throw new Error("Fetching schedule timed out");
				}

				throw error;
			}

			logger.warn("Schedule fetch failed, will retry", { url, attempt });
		} finally {
			clearTimeout(timeout);
		}

		await delay(constants.SCHEDULE_RETRY_BASE_DELAY_MS * attempt);
	}
}
