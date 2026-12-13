"use client";

import { constants } from "~/constants";
import { Icons } from "~/components/shared/Icons";
import { useIsClient } from "~/hooks/use-is-client";
import { isEventFinished, getEventDateTime } from "~/lib/dateTime";
import type { Event, ConferenceData } from "~/types/conference";

export function EventPlayerNotStarted({
	event,
	conference,
	referenceTime,
	year,
	onWatchRoomStream,
}: {
	event: Event;
	conference: ConferenceData;
	referenceTime?: Date;
	year?: number;
	onWatchRoomStream?: () => void;
}) {
	const isClient = useIsClient();
	const eventIsInPast = referenceTime
		? isEventFinished(event, conference, referenceTime)
		: false;

	const eventStart = isClient ? getEventDateTime(event, conference) : null;
	const now = isClient && referenceTime ? referenceTime : null;

	const timeUntilStartMs =
		eventStart != null && now != null
			? Math.max(0, eventStart.getTime() - now.getTime())
			: null;

	const timeUntilStartLabel =
		timeUntilStartMs == null
			? null
			: (() => {
					const totalMinutes = Math.round(timeUntilStartMs / (1000 * 60));
					const minutesPerDay = 60 * 24;
					if (totalMinutes >= minutesPerDay) {
						const days = Math.floor(totalMinutes / minutesPerDay);
						const remainingHours = Math.round(
							(totalMinutes % minutesPerDay) / 60,
						);
						return remainingHours > 0
							? `${days} ${days === 1 ? "day" : "days"} ${remainingHours} ${
									remainingHours === 1 ? "hour" : "hours"
								}`
							: `${days} ${days === 1 ? "day" : "days"}`;
					}
					if (totalMinutes >= 60) {
						const hours = Math.floor(totalMinutes / 60);
						const minutes = totalMinutes % 60;
						return minutes > 0
							? `${hours} ${hours === 1 ? "hour" : "hours"} ${minutes} ${
									minutes === 1 ? "minute" : "minutes"
								}`
							: `${hours} ${hours === 1 ? "hour" : "hours"}`;
					}
					return `${totalMinutes} ${totalMinutes === 1 ? "minute" : "minutes"}`;
				})();
	const startTimeLabel = event.startTime;
	const timeZoneLabel = constants.TIME_ZONE.split("/")
		.pop()
		?.replace(/_/g, " ");

	return (
		<div className="absolute inset-0 z-10 flex items-center justify-center bg-black/50 p-4 transition-colors">
			<div className="w-full max-w-xs rounded-lg bg-muted p-5 text-center shadow">
				{!eventIsInPast && (
					<Icons.clock className="mx-auto h-5 w-5 text-muted-foreground" />
				)}
				<p
					className={`text-sm font-medium text-foreground ${eventIsInPast ? "" : "mt-2"}`}
				>
					{eventIsInPast
						? "No recording yet"
						: `Opens at ${startTimeLabel} ${timeZoneLabel} time`}
				</p>
				<p className="mt-1 text-xs text-muted-foreground">
					{eventIsInPast
						? "A recording may appear here once published."
						: timeUntilStartLabel
							? `Starts in about ${timeUntilStartLabel}`
							: "Come back later to watch this talk."}
				</p>
				{event.room && onWatchRoomStream && (
					<>
						<button
							type="button"
							onClick={onWatchRoomStream}
							className="js-required mt-4 inline-flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
						>
							<Icons.play className="h-4 w-4" />
							Watch {event.room} stream
						</button>
						<p className="mt-2 text-[11px] text-muted-foreground">
							Room stream — may not be this talk
						</p>
					</>
				)}
				{event.room && year && (
					<a
						className="no-js-only mt-3 inline-block text-sm text-primary underline"
						href={`/rooms/${encodeURIComponent(event.room)}?year=${year}`}
					>
						Watch {event.room} stream
					</a>
				)}
			</div>
		</div>
	);
}
