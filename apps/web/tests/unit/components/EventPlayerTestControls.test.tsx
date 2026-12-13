import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { EventPlayerTestControls } from "~/components/Event/EventPlayer/EventPlayerTestControls";

describe("EventPlayerTestControls", () => {
	it("reports time, stream and recording changes to the page", () => {
		const onPresetChange = vi.fn();
		const onHasRoomStreamChange = vi.fn();
		const onHasRecordingChange = vi.fn();

		render(
			<EventPlayerTestControls
				presetId="live"
				onPresetChange={onPresetChange}
				hasRoomStream={true}
				onHasRoomStreamChange={onHasRoomStreamChange}
				hasRecording={false}
				onHasRecordingChange={onHasRecordingChange}
			/>,
		);

		fireEvent.change(screen.getByLabelText("Time"), {
			target: { value: "after-end" },
		});
		expect(onPresetChange).toHaveBeenCalledWith("after-end");

		fireEvent.change(screen.getByLabelText("Room stream"), {
			target: { value: "none" },
		});
		expect(onHasRoomStreamChange).toHaveBeenCalledWith(false);

		fireEvent.change(screen.getByLabelText("Recording"), {
			target: { value: "available" },
		});
		expect(onHasRecordingChange).toHaveBeenCalledWith(true);
	});
});
