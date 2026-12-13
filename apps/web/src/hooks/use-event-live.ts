import { useEffect, useState } from "react";
import {
	isInSession,
	parseEventDuration,
} from "@roomisfull/conference/utils/date";
import type { Event } from "~/types/conference";

export function useEventLive({
	startsAt,
	duration,
	isLive,
}: Pick<Event, "startsAt" | "duration" | "isLive">) {
	const [active, setActive] = useState(false);

	useEffect(() => {
		if (!startsAt) {
			return;
		}

		const start = Date.parse(startsAt);
		const end = start + parseEventDuration(duration);
		let timer: ReturnType<typeof setTimeout>;

		function update() {
			const now = Date.now();
			setActive(isInSession(start, duration, now));

			if (now < end) {
				const next = now < start ? start : end;
				timer = setTimeout(update, Math.min(next - now, 86400000));
			}
		}

		update();
		return () => clearTimeout(timer);
	}, [startsAt, duration]);

	return startsAt ? active : isLive;
}
