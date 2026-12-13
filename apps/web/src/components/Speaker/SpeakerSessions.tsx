import type { ComponentProps } from "react";
import { EventList } from "~/components/Event/EventList";
import { formatDay, resolveTodayDayId } from "~/lib/dateTime";
import { groupEventsByDay, resolveListDay } from "~/lib/grouping";
import type { DayData } from "~/types/conference";

type SpeakerSessionsProps = Omit<ComponentProps<typeof EventList>, "days"> & {
	days: DayData[];
};

export function SpeakerSessions({
	events,
	days,
	day,
	...props
}: SpeakerSessionsProps) {
	const sessions = groupEventsByDay(events);
	const sessionDays = days.filter((item) => sessions[item.id]?.length);
	const selectedDay = resolveListDay(
		sessionDays,
		sessions,
		day ?? resolveTodayDayId(days),
	);
	const showDaySwitcher = sessionDays.length > 1;
	const sessionCount = sessions[selectedDay]?.length ?? 0;
	const title = events.length === 1 ? "Session" : "Sessions";

	return (
		<EventList
			{...props}
			events={events}
			title={
				sessionDays.length === 1
					? `${title} · ${formatDay(sessionDays[0].date)}`
					: title
			}
			groupByDay={showDaySwitcher}
			days={sessionDays}
			day={selectedDay}
			displaySortByFavourites={sessionCount > 1}
			emptyStateTitle="No sessions scheduled"
			emptyStateMessage="This speaker has no sessions in the programme yet."
		/>
	);
}
