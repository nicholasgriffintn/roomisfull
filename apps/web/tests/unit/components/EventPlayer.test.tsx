import { render, screen } from "@testing-library/react";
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
});
