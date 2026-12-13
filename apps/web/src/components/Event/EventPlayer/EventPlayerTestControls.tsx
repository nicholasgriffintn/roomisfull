"use client";

import {
	eventPlayerTimePresets,
	type EventPlayerTimePresetId,
} from "~/data/test-data";

const selectClassName =
	"mt-1 block h-8 w-full rounded-md border border-input bg-background px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

type EventPlayerTestControlsProps = {
	presetId: EventPlayerTimePresetId;
	onPresetChange: (presetId: EventPlayerTimePresetId) => void;
	hasRoomStream: boolean;
	onHasRoomStreamChange: (hasRoomStream: boolean) => void;
	hasRecording: boolean;
	onHasRecordingChange: (hasRecording: boolean) => void;
};

export function EventPlayerTestControls({
	presetId,
	onPresetChange,
	hasRoomStream,
	onHasRoomStreamChange,
	hasRecording,
	onHasRecordingChange,
}: EventPlayerTestControlsProps) {
	return (
		<div className="flex flex-wrap items-end gap-x-4 gap-y-2 rounded-md border border-dashed border-border bg-muted/50 p-3">
			<span className="pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
				Test
			</span>
			<label
				htmlFor="event-player-time"
				className="min-w-40 flex-1 text-xs font-medium text-muted-foreground sm:flex-none"
			>
				Time
				<select
					id="event-player-time"
					className={selectClassName}
					value={presetId}
					onChange={(e) =>
						onPresetChange(e.target.value as EventPlayerTimePresetId)
					}
				>
					{eventPlayerTimePresets.map((candidate) => (
						<option key={candidate.id} value={candidate.id}>
							{candidate.label}
						</option>
					))}
				</select>
			</label>

			<label
				htmlFor="event-player-stream"
				className="min-w-40 flex-1 text-xs font-medium text-muted-foreground sm:flex-none"
			>
				Room stream
				<select
					id="event-player-stream"
					className={selectClassName}
					value={hasRoomStream ? "available" : "none"}
					onChange={(e) =>
						onHasRoomStreamChange(e.target.value === "available")
					}
				>
					<option value="available">Available</option>
					<option value="none">None</option>
				</select>
			</label>

			<label
				htmlFor="event-player-recording"
				className="min-w-40 flex-1 text-xs font-medium text-muted-foreground sm:flex-none"
			>
				Recording
				<select
					id="event-player-recording"
					className={selectClassName}
					value={hasRecording ? "available" : "none"}
					onChange={(e) => onHasRecordingChange(e.target.value === "available")}
				>
					<option value="none">None</option>
					<option value="available">Available</option>
				</select>
			</label>
		</div>
	);
}
