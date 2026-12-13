import { ScheduleImage } from "~/components/shared/ScheduleImage";
import type { Event } from "~/types/conference";

type EventTitleProps = {
	event: Pick<Event, "title" | "logoUrl">;
};

export function EventTitle({ event }: EventTitleProps) {
	if (!event.logoUrl) {
		return event.title;
	}

	return (
		<span className="flex items-center gap-3 sm:gap-4">
			<ScheduleImage
				url={event.logoUrl}
				size={64}
				className="size-10 sm:size-16"
			/>
			<span className="min-w-0 [overflow-wrap:anywhere]">{event.title}</span>
		</span>
	);
}
