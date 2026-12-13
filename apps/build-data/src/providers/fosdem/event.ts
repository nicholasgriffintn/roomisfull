import { memoize } from "../../utils/memoize";
import type { ProcessedEvent, Stream } from "../../types";
import { constants } from "./constants";

export const getRoomName = memoize((name: string) =>
	name.startsWith("D.") ? `${name} (online)` : name,
);

export const getLinkType = memoize((url: string) => {
	if (url.endsWith(".mp4")) {
		return "video/mp4";
	}

	if (url.endsWith(".webm")) {
		return "video/webm";
	}

	return null;
});

export const getStatus = memoize((title: string): ProcessedEvent["status"] => {
	const lowerTitle = title.toLowerCase();

	if (lowerTitle.includes("canceled")) {
		return "canceled";
	}

	if (lowerTitle.includes("amendment")) {
		return "amendment";
	}

	return "running";
});

export function buildStreamInfo(roomName: string): Stream[] {
	const isLiveRoom = !["B.", "I.", "S."].some((prefix) =>
		roomName.startsWith(prefix),
	);

	if (!isLiveRoom) {
		return [];
	}

	const normalizedRoom = roomName.toLowerCase().replace(/\./g, "");

	return [
		{
			href: constants.STREAM_LINK.replace("${ROOM_ID}", normalizedRoom),
			title: "Stream",
			type: "application/vnd.apple.mpegurl",
		},
	];
}

export function buildChatInfo(roomName: string): string | null {
	if (!/^[A-Z]\./.test(roomName)) {
		return null;
	}

	return constants.CHAT_LINK.replace("${ROOM_ID}", roomName.substring(2));
}
