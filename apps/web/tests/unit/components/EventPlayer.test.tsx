import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createRef } from "react";

import { EventPlayer } from "~/components/Event/EventPlayer";

const playerModule = vi.hoisted(() => ({
	usePlayer: vi.fn(),
}));

vi.mock("~/contexts/PlayerContext", () => playerModule);

const usePlayerMock = vi.mocked(playerModule.usePlayer);

const onlineModule = vi.hoisted(() => ({
	useOnlineStatus: vi.fn(),
}));

vi.mock("~/hooks/use-online-status", () => onlineModule);

const useOnlineStatusMock = vi.mocked(onlineModule.useOnlineStatus);

const baseEvent = {
	id: "event-1",
	title: "A source code exhibition",
	type: "devroom",
	startTime: "15:30",
	duration: "00:30",
	links: [],
	streams: [],
};

function renderPlayer(logoUrl?: string) {
	return render(
		<EventPlayer
			event={{ ...baseEvent, logoUrl } as any}
			conference={{} as any}
		/>,
	);
}

const roomStream = {
	href: "https://stream.example/ub2147.m3u8",
	title: "Stream",
	type: "application/vnd.apple.mpegurl",
};

const streamedConference = {
	days: ["2024-02-03"],
	time_zone_name: "UTC",
} as any;

function renderPlayerAt(
	referenceTime: string,
	eventOverrides: Record<string, unknown> = {},
) {
	const loadEvent = vi.fn();
	const play = vi.fn();
	usePlayerMock.mockReturnValue({
		videoRef: createRef<HTMLVideoElement>(),
		currentEvent: null,
		portalTarget: null,
		isPlaying: false,
		isLive: false,
		setPortalTarget: vi.fn(),
		loadEvent,
		play,
	} as any);

	const result = render(
		<EventPlayer
			event={
				{
					...baseEvent,
					day: "1",
					room: "UB2.147",
					streams: [roomStream],
					...eventOverrides,
				} as any
			}
			conference={streamedConference}
			referenceTime={new Date(referenceTime)}
			year={2027}
		/>,
	);

	return { loadEvent, play, ...result };
}

describe("EventPlayer", () => {
	beforeEach(() => {
		usePlayerMock.mockReset();
		useOnlineStatusMock.mockReset();
		useOnlineStatusMock.mockReturnValue(true);
		usePlayerMock.mockReturnValue({
			videoRef: createRef<HTMLVideoElement>(),
			currentEvent: null,
			portalTarget: null,
			isPlaying: false,
			setPortalTarget: vi.fn(),
			loadEvent: vi.fn(),
			play: vi.fn(),
		} as any);
	});

	it("shows the event logo in the player", () => {
		const { container } = renderPlayer("https://example.com/logo.png");

		expect(
			container.querySelector('img[src="https://example.com/logo.png"]'),
		).toBeInTheDocument();
	});

	it("falls back to the featured image without a logo", () => {
		renderPlayer();

		expect(
			screen.getByAltText("A picture of a devroom at FOSDEM 2024"),
		).toBeInTheDocument();
	});

	it("does not show a non-https logo", () => {
		const { container } = renderPlayer("http://example.com/logo.png");

		expect(
			container.querySelector('img[src="http://example.com/logo.png"]'),
		).not.toBeInTheDocument();
		expect(
			screen.getByAltText("A picture of a devroom at FOSDEM 2024"),
		).toBeInTheDocument();
	});

	it("offers the room stream before this talk starts, labelled as the room stream", () => {
		const { loadEvent } = renderPlayerAt("2024-02-03T14:00:00Z");

		const roomStreamButton = screen.getByRole("button", {
			name: /watch ub2\.147 stream/i,
		});
		expect(roomStreamButton).toBeInTheDocument();
		expect(screen.getByText(/may not be this talk/i)).toBeInTheDocument();
		expect(screen.queryByText("Play Video")).not.toBeInTheDocument();

		fireEvent.click(roomStreamButton);

		expect(loadEvent).toHaveBeenCalledWith(
			expect.objectContaining({ id: "event-1" }),
			2027,
			roomStream.href,
			true,
		);
	});

	it("labels playback as watching the room live while this talk is live", () => {
		renderPlayerAt("2024-02-03T15:45:00Z");

		expect(
			screen.getByRole("button", { name: /watch live in ub2\.147/i }),
		).toBeInTheDocument();
		expect(screen.queryByText("Play Video")).not.toBeInTheDocument();
	});

	it("still offers the room stream after this talk ends without a recording", () => {
		renderPlayerAt("2024-02-03T16:30:00Z");

		expect(screen.getByText(/no recording yet/i)).toBeInTheDocument();
		expect(
			screen.getByRole("button", {
				name: /watch ub2\.147 stream/i,
			}),
		).toBeInTheDocument();
	});

	it("does not offer a room stream when the room has no stream", () => {
		renderPlayerAt("2024-02-03T14:00:00Z", { streams: [] });

		expect(
			screen.queryByRole("button", { name: /watch ub2\.147 stream/i }),
		).not.toBeInTheDocument();
	});
});
