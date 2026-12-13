"use client";

import type { ReactNode } from "react";
import clsx from "clsx";
import { useIsClient } from "~/hooks/use-is-client";

import { useRoomStatus } from "~/hooks/use-room-status";
import { LoadingState } from "~/components/shared/LoadingState";
import { RoomStatusTrend } from "./RoomStatusTrend";

type RoomStatusProps = {
	roomId: string;
	isRunning?: boolean;
	className?: string;
	children?: ReactNode;
};

export function RoomStatus({
	roomId,
	isRunning,
	className,
	children,
}: RoomStatusProps) {
	const { data: status, isLoading, lastKnown } = useRoomStatus(roomId);
	const isClient = useIsClient();
	const showSpinner = isClient && isLoading;
	const hasFreshStatus = Boolean(status && status.state !== "unknown");
	const state = hasFreshStatus
		? (status?.state ?? "unknown")
		: (lastKnown?.state ?? status?.state ?? "unknown");
	const usingLastKnown = !hasFreshStatus && Boolean(lastKnown);

	const statusClassName = clsx(
		"inline-flex items-center px-3 py-1 text-sm rounded-full",
		{
			"bg-green-100 text-green-800": state === "available",
			"bg-red-100 text-red-800": state === "full",
			"bg-gray-100 text-gray-800": state === "unknown" || showSpinner,
		},
		className,
	);

	const isHallwayTrack = hasFreshStatus && status?.state === "full";

	return (
		<div>
			<div className="flex flex-wrap items-center justify-between gap-2 mb-2">
				<h2 className="text-xl font-semibold">Room Status</h2>
				{children}
			</div>
			<div className="flex items-center gap-3">
				<div className={statusClassName}>
					<span className="capitalize">
						{showSpinner ? (
							<LoadingState type="spinner" size="sm" variant="inline" />
						) : (
							state
						)}
					</span>
				</div>
				<RoomStatusTrend roomId={roomId} />
			</div>
			{usingLastKnown && lastKnown && (
				<p className="mt-1 text-xs text-muted-foreground">
					Last known status from{" "}
					{new Date(lastKnown.checkedAt).toLocaleTimeString([], {
						hour: "2-digit",
						minute: "2-digit",
					})}{" "}
					— live status unavailable right now.
				</p>
			)}
			{!isRunning ? (
				<p className="text-sm text-muted-foreground mt-2">
					This room is not running right now. Please check back later.
				</p>
			) : isHallwayTrack ? (
				<p className="text-sm text-muted-foreground mt-2">
					Looks like this room likely doesn't have space right now. You can
					watch the stream as part of the hallway track instead. It's actually a
					really great place to have a few conversations.
				</p>
			) : null}
		</div>
	);
}
