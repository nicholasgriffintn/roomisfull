import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, beforeEach, vi } from "vitest";
import { createRef } from "react";

import { EventNotes } from "~/components/Event/EventNotes";

const notesModule = vi.hoisted(() => ({
	useNotes: vi.fn(),
}));

vi.mock("~/hooks/use-notes", () => notesModule);

vi.mock("~/hooks/use-notes-vault", () => ({
	useNotesVault: () => ({
		recoveryCode: null,
		dismissRecoveryCode: vi.fn(),
	}),
}));

const useNotesMock = vi.mocked(notesModule.useNotes);

const toastMock = vi.fn();

vi.mock("~/hooks/use-toast", () => ({
	toast: (...args: unknown[]) => toastMock(...args),
}));

const playerModule = vi.hoisted(() => ({
	usePlayer: vi.fn(),
}));

vi.mock("~/contexts/PlayerContext", () => playerModule);

const usePlayerMock = vi.mocked(playerModule.usePlayer);

const isClientModule = vi.hoisted(() => ({
	useIsClient: vi.fn(() => true),
}));

vi.mock("~/hooks/use-is-client", () => isClientModule);

const useIsClientMock = vi.mocked(isClientModule.useIsClient);

const authSnapshotModule = vi.hoisted(() => ({
	useAuthSnapshot: vi.fn(() => ({ user: { id: 1 } })),
}));

vi.mock("~/contexts/AuthSnapshotContext", () => authSnapshotModule);

const useAuthSnapshotMock = vi.mocked(authSnapshotModule.useAuthSnapshot);

vi.mock("@tanstack/react-router", async () => {
	const React = await import("react");
	void React;
	return {
		Link: ({ children }: any) =>
			React.createElement("a", { href: "/profile" }, children),
		useRouterState: ({
			select,
		}: {
			select: (state: {
				location: { pathname: string; search: string };
			}) => string;
		}) =>
			select({
				location: { pathname: "/event/event-1", search: "?year=2024" },
			}),
	};
});

vi.mock("~/server/functions/notes", () => ({
	createNoteFromForm: { url: "/_server/createNoteFromForm" },
}));

const baseEvent = {
	id: "event-1",
} as any;

describe("EventNotes", () => {
	beforeEach(() => {
		useNotesMock.mockReset();
		toastMock.mockReset();
		usePlayerMock.mockReset();
		useIsClientMock.mockReset();
		useIsClientMock.mockReturnValue(true);
		useAuthSnapshotMock.mockReset();
		useAuthSnapshotMock.mockReturnValue({ user: { id: 1 } } as any);
		useNotesMock.mockReturnValue({
			notes: [
				{
					id: "note-1",
					note: "Remember this",
					created_at: new Date().toISOString(),
					time: 120,
				},
			],
			loading: false,
			create: vi.fn(),
		});
	});

	it("plays video when clicking on timestamps", () => {
		const videoRef = createRef<HTMLVideoElement>();
		const play = vi.fn();
		videoRef.current = { currentTime: 0, play } as unknown as HTMLVideoElement;

		usePlayerMock.mockReturnValue({
			videoRef,
		} as any);

		render(<EventNotes year={2024} event={baseEvent} isMobile={false} />);

		const timestampButton = screen.getByRole("button", { name: /@/i });
		fireEvent.click(timestampButton);

		expect(videoRef.current?.currentTime).toBe(120);
		expect(play).toHaveBeenCalled();
	});

	it("saves a new note and notifies the user", () => {
		const createMock = vi.fn();
		useNotesMock.mockReturnValue({
			notes: [],
			loading: false,
			create: createMock,
		});

		const videoRef = createRef<HTMLVideoElement>();
		videoRef.current = { currentTime: 10, play: vi.fn() } as any;

		usePlayerMock.mockReturnValue({
			videoRef,
		} as any);

		render(<EventNotes year={2024} event={baseEvent} isMobile={false} />);

		const textarea = screen.getByLabelText(/Add a note/i);
		fireEvent.change(textarea, { target: { value: "New note" } });
		const saveButton = screen.getByRole("button", { name: /save/i });
		fireEvent.click(saveButton);

		expect(createMock).toHaveBeenCalledWith(
			expect.objectContaining({
				note: "New note",
			}),
		);
		expect(toastMock).toHaveBeenCalledWith(
			expect.objectContaining({ title: "Note saved" }),
		);
	});

	it("renders a working form with server notes when JavaScript is disabled", () => {
		useIsClientMock.mockReturnValue(false);
		usePlayerMock.mockReturnValue({
			videoRef: createRef<HTMLVideoElement>(),
		} as any);

		const { container } = render(
			<EventNotes
				year={2024}
				event={baseEvent}
				isMobile={false}
				serverNotes={[
					{
						id: 7,
						user_id: 1,
						note: "Server-side note",
						time: 120,
						year: 2024,
						slug: "event-1",
						created_at: new Date().toISOString(),
						updated_at: new Date().toISOString(),
					},
				]}
			/>,
		);

		expect(screen.getByText("Server-side note")).toBeInTheDocument();

		const form = container.querySelector("form");
		expect(form).not.toBeNull();
		expect(form).toHaveAttribute("method", "post");
		expect(form).toHaveAttribute("action", "/_server/createNoteFromForm");
		expect(container.querySelector('textarea[name="note"]')).not.toBeNull();
		expect(container.querySelector('input[name="eventId"]')).toHaveValue(
			"event-1",
		);
		expect(screen.getByRole("button", { name: /save/i })).toBeEnabled();
	});

	it("disables the no-JavaScript form when signed out", () => {
		useIsClientMock.mockReturnValue(false);
		useAuthSnapshotMock.mockReturnValue({ user: null } as any);
		usePlayerMock.mockReturnValue({
			videoRef: createRef<HTMLVideoElement>(),
		} as any);

		render(<EventNotes year={2024} event={baseEvent} isMobile={false} />);

		expect(screen.getByRole("button", { name: /save/i })).toBeDisabled();
		expect(screen.getByText(/Sign in to save notes/i)).toBeInTheDocument();
	});
});
