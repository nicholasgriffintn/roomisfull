"use client";

import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";

import { conferenceConfig } from "@roomisfull/conference";
import { getRoomStatus } from "~/server/functions/room-status";
import { roomStatusQueryKeys } from "~/lib/query-keys";

export interface LastKnownRoomStatus {
	state: "full" | "available" | "unknown";
	checkedAt: string;
}

function readLastKnown(roomId: string): LastKnownRoomStatus | null {
	try {
		const raw = localStorage.getItem(`room-status:${roomId}`);
		if (!raw) {
			return null;
		}
		const parsed = JSON.parse(raw) as LastKnownRoomStatus;
		if (
			(parsed.state === "full" ||
				parsed.state === "available" ||
				parsed.state === "unknown") &&
			typeof parsed.checkedAt === "string"
		) {
			return parsed;
		}
		return null;
	} catch {
		return null;
	}
}

export function useRoomStatus(roomId: string) {
	const fetchRoomStatus = useServerFn(getRoomStatus);
	const [lastKnown, setLastKnown] = useState<LastKnownRoomStatus | null>(() =>
		typeof window === "undefined" ? null : readLastKnown(roomId),
	);

	const query = useQuery({
		enabled: Boolean(conferenceConfig.integrations.roomStatus),
		queryKey: roomStatusQueryKeys.status(roomId),
		queryFn: () => fetchRoomStatus({ data: { roomName: roomId } }),
		refetchInterval: 60000,
		staleTime: 1000 * 60 * 5,
	});

	useEffect(() => {
		if (query.data && query.data.state !== "unknown") {
			const entry: LastKnownRoomStatus = {
				state: query.data.state,
				checkedAt: new Date().toISOString(),
			};
			setLastKnown(entry);
			try {
				localStorage.setItem(`room-status:${roomId}`, JSON.stringify(entry));
			} catch {
				// Storage may be unavailable in private browsing.
			}
		}
	}, [query.data, roomId]);

	useEffect(() => {
		setLastKnown(readLastKnown(roomId));
	}, [roomId]);

	return { ...query, lastKnown };
}
