import { conferenceConfig } from "@roomisfull/conference";
import { getEventPageUrl } from "@roomisfull/conference/paths";
import type { Event } from "~/types/conference";
import type { Bookmark } from "~/server/db/schema";
import { CalendarLinks } from "~/components/shared/CalendarLinks";
import { FavouriteButton } from "~/components/shared/FavouriteButton";
import { ShareButton } from "~/components/shared/ShareButton";
import { WatchLaterButton } from "~/components/WatchLater/WatchLaterButton";
import { AttendanceButton } from "~/components/Event/AttendanceButton";
import { useWatchLater } from "~/hooks/use-watch-later";
import { useAttendance } from "~/hooks/use-attendance";
import { useMutateBookmark } from "~/hooks/use-mutate-bookmark";

type EventActionsProps = {
	event: Event;
	year: number;
	bookmark?: Partial<
		Pick<
			Bookmark,
			"id" | "status" | "watch_later" | "attended" | "attended_in_person"
		>
	> | null;
	favouriteStatus: string;
	eventFinished: boolean;
	canMarkAttendance: boolean;
};

export function EventActions({
	event,
	year,
	bookmark,
	favouriteStatus,
	eventFinished,
	canMarkAttendance,
}: EventActionsProps) {
	const { create: createBookmark } = useMutateBookmark({ year });
	const { toggle: toggleWatchLater } = useWatchLater({ year });
	const { markAttended, unmarkAttended } = useAttendance({ year });

	const isBookmarked = bookmark?.status === "favourited";
	const isInWatchLater = bookmark?.watch_later === true;
	const isAttended = bookmark?.attended === true;
	const isAttendedInPerson = bookmark?.attended_in_person === true;
	const bookmarkId = bookmark?.id ?? "";
	const disabled = !isBookmarked || !bookmarkId;

	return (
		<>
			<FavouriteButton
				year={year}
				type="event"
				slug={event.id}
				status={favouriteStatus}
				onCreateBookmark={async (input) => {
					await createBookmark(input);
				}}
			/>
			{eventFinished && (
				<WatchLaterButton
					bookmarkId={bookmarkId}
					isInWatchLater={isInWatchLater}
					onToggle={toggleWatchLater}
					variant="icon"
					disabled={disabled}
				/>
			)}
			{canMarkAttendance && (
				<AttendanceButton
					bookmarkId={bookmarkId}
					isAttended={isAttended}
					isInPerson={isAttendedInPerson}
					onMarkAttended={markAttended}
					onUnmarkAttended={unmarkAttended}
					disabled={disabled}
				/>
			)}
			<CalendarLinks url={event.calendarUrl} />
			<ShareButton
				title={event.title}
				text={`Check out ${event.title} at ${conferenceConfig.name}`}
				url={getEventPageUrl(conferenceConfig, event.id, year)}
			/>
		</>
	);
}
