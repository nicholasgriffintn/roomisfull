"use client";

import { useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Lock } from "lucide-react";

import type { Event } from "~/types/conference";
import type { Note } from "~/server/db/schema";
import { Button } from "~/components/ui/button";
import { useNotes } from "~/hooks/use-notes";
import { useIsClient } from "~/hooks/use-is-client";
import { useAuthSnapshot } from "~/contexts/AuthSnapshotContext";
import { Skeleton } from "~/components/ui/skeleton";
import { toast } from "~/hooks/use-toast";
import { formatDate, formatTime, createStandardDate } from "~/lib/dateTime";
import { usePlayer } from "~/contexts/PlayerContext";
import { createNoteFromForm } from "~/server/functions/notes";
import { buildProfileLink } from "~/lib/link-builder";
import { buildSearchParams } from "~/lib/url";
import { isEncryptedNote } from "~/lib/crypto/notes-vault";

type MergedNote = {
	id: string | number;
	year: number;
	slug: string;
	note: string;
	time?: number | null;
	created_at: string;
	updated_at: string | null;
	user_id?: number;
	isPending?: boolean;
	serverId?: number;
	existsOnServer?: boolean;
};

type EventNotesProps = {
	year: number;
	event: Event;
	isMobile?: boolean;
	serverNotes?: Note[];
};

export function EventNotes({
	year,
	event,
	isMobile,
	serverNotes,
}: EventNotesProps) {
	const { notes, loading, create } = useNotes({ year, event });
	const { videoRef } = usePlayer();
	const isClient = useIsClient();
	const { user: serverUser } = useAuthSnapshot();
	const returnTo = useRouterState({
		select: (state) => {
			const searchValue = state.location.search;
			if (searchValue) {
				return `${state.location.pathname}${buildSearchParams(searchValue)}`;
			}
			return state.location.pathname;
		},
	});
	const [note, setNote] = useState("");
	const [noteTime, setNoteTime] = useState<number | undefined>();

	const handleNoteChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
		const newValue = e.target.value;
		setNote(newValue);

		if (!note && !noteTime && newValue && videoRef.current) {
			setNoteTime(videoRef.current.currentTime);
		}

		if (newValue.trim() === "") {
			setNoteTime(undefined);
		}
	};

	const handleSave = () => {
		if (!note.trim()) {
			return;
		}

		const timestamp = createStandardDate(new Date()).getTime();

		create({
			note,
			time: noteTime,
			tempId: `temp-${timestamp}`,
		});
		setNote("");
		setNoteTime(undefined);

		toast({
			title: "Note saved",
			description:
				noteTime != null ? "Time link captured with your note." : undefined,
		});
	};

	const handleClickTime = (time: number) => {
		if (videoRef.current) {
			videoRef.current.currentTime = time;
			videoRef.current.play();
		} else {
			toast({
				title: "Video not found",
				description: "Please make sure that the video is loaded",
			});
		}
	};

	const hasLockedNotes = notes.some((note) => isEncryptedNote(note.note));
	const vaultOffHint =
		Boolean(serverUser?.id) &&
		!serverUser?.notes_vault_wrapped_key &&
		notes.length > 0;

	if (!isClient) {
		const vaultEnabled = Boolean(serverUser?.notes_vault_wrapped_key);
		const canSubmit = Boolean(serverUser?.id) && !vaultEnabled;

		return (
			<div className="flex flex-col h-full min-h-0">
				<div
					className={`flex-1 overflow-y-auto mb-4 ${
						isMobile
							? "min-h-[calc(100vh-250px)] max-h-[calc(100vh-250px)]"
							: "min-h-0"
					}`}
				>
					{serverNotes && serverNotes.length > 0 ? (
						<ul className="space-y-2">
							{serverNotes.map((serverNote) => (
								<li key={serverNote.id} className="bg-muted/30 rounded-lg p-3">
									<div className="flex flex-col gap-2">
										{isEncryptedNote(serverNote.note) ? (
											<p className="flex-1 flex items-center gap-2 text-muted-foreground">
												<Lock className="h-4 w-4 shrink-0" />
												Encrypted note — enable JavaScript and unlock notes
												encryption to read it.
											</p>
										) : (
											<p className="flex-1">{serverNote.note}</p>
										)}
										<div className="flex items-center gap-2 text-xs text-muted-foreground">
											<span>{formatDate(serverNote.created_at)}</span>
											{serverNote.time != null && (
												<>
													<span>•</span>
													<span>@{formatTime(serverNote.time)}</span>
												</>
											)}
										</div>
									</div>
								</li>
							))}
						</ul>
					) : (
						<p className="text-sm text-muted-foreground">
							No notes yet for this event.
						</p>
					)}
				</div>

				<div className="mt-auto">
					{vaultEnabled ? (
						<p className="text-xs text-muted-foreground">
							Notes encryption is on for your account, so notes can only be
							added with JavaScript enabled.
						</p>
					) : (
						<form method="post" action={createNoteFromForm.url}>
							<input type="hidden" name="year" value={year} />
							<input type="hidden" name="eventId" value={event.id} />
							<input type="hidden" name="returnTo" value={returnTo} />
							<textarea
								name="note"
								required
								className="w-full h-24 mb-2 p-2 rounded-md bg-background border placeholder:text-muted-foreground focus:ring-1 focus:ring-ring"
								placeholder="Start writing your new note here..."
								aria-label="Add a note for this event"
							/>
							<Button
								type="submit"
								className="w-full"
								disabled={!canSubmit}
								title={
									canSubmit
										? "Save note"
										: "Sign in to save notes for this event"
								}
								aria-label={`Save note for ${event.title}`}
							>
								Save
							</Button>
						</form>
					)}
					{!serverUser?.id && (
						<p className="mt-2 text-xs text-muted-foreground">
							Sign in to save notes for this event.
						</p>
					)}
				</div>
			</div>
		);
	}

	return (
		<div className="flex flex-col h-full min-h-0">
			<div
				className={`flex-1 overflow-y-auto mb-4 ${
					isMobile
						? "min-h-[calc(100vh-250px)] max-h-[calc(100vh-250px)]"
						: "min-h-0"
				}`}
			>
				{loading && (
					<Skeleton
						className={`h-full ${isMobile ? "min-h-[calc(100vh-250px)]" : ""}`}
					/>
				)}
				{hasLockedNotes && (
					<p className="mb-3 flex items-center gap-2 rounded-lg border p-3 text-sm text-muted-foreground">
						<Lock className="h-4 w-4 shrink-0" />
						<span>
							Some notes are encrypted and locked on this device.{" "}
							<Link {...buildProfileLink({ year })} className="underline">
								Unlock notes encryption in your profile
							</Link>
							.
						</span>
					</p>
				)}
				{vaultOffHint && !hasLockedNotes && (
					<p className="mb-3 text-xs text-muted-foreground">
						Your notes are not encrypted yet.{" "}
						<Link {...buildProfileLink({ year })} className="underline">
							Turn on notes encryption in your profile
						</Link>
						.
					</p>
				)}
				{!loading && notes && (
					<ul className="space-y-2">
						{notes.map((note: MergedNote) => (
							<li
								key={note.id}
								className={`bg-muted/30 rounded-lg p-3 transition-opacity ${note.isPending ? "opacity-50" : ""}`}
							>
								<div className="flex flex-col gap-2">
									{isEncryptedNote(note.note) ? (
										<p className="flex-1 flex items-center gap-2 text-muted-foreground">
											<Lock className="h-4 w-4 shrink-0" />
											Encrypted note
										</p>
									) : (
										<p className="flex-1">{note.note}</p>
									)}
									<div className="flex items-center gap-2 text-xs text-muted-foreground">
										<span>{formatDate(note.created_at)}</span>
										{note.time != null && (
											<>
												<span>•</span>
												<button
													type="button"
													className="bg-primary/10 px-2 py-1 rounded-md cursor-pointer hover:bg-primary/20"
													onClick={() => {
														handleClickTime(note.time ?? 0);
													}}
												>
													@{formatTime(note.time)}
												</button>
											</>
										)}
									</div>
								</div>
							</li>
						))}
					</ul>
				)}
			</div>

			<div className="mt-auto">
				<textarea
					className="w-full h-24 mb-2 p-2 rounded-md bg-background border placeholder:text-muted-foreground focus:ring-1 focus:ring-ring"
					placeholder="Start writing your new note here..."
					aria-label="Add a note for this event"
					value={note}
					onChange={handleNoteChange}
				/>
				<Button
					onClick={handleSave}
					className="w-full"
					disabled={!note.trim()}
					aria-label={`Save note for ${event.title}`}
				>
					Save
				</Button>
			</div>
		</div>
	);
}
