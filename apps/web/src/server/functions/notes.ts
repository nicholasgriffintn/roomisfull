import { createServerFn } from "@tanstack/react-start";

import { getAuthUser } from "~/server/lib/auth-middleware";
import { ok, err, type Result } from "~/server/lib/result";
import {
	findNotesByUserAndEvent,
	findNoteById,
	createNote as createNoteRepo,
	updateNote as updateNoteRepo,
	deleteNote as deleteNoteRepo,
} from "~/server/repositories/note-repository";
import type { Note } from "~/server/db/schema";

export const getNotes = createServerFn({
	method: "GET",
})
	.validator((data: { year: number; eventId: string }) => data)
	.handler(async (ctx): Promise<Note[]> => {
		const { year, eventId } = ctx.data;

		const user = await getAuthUser();
		if (!user) {
			return [];
		}

		return findNotesByUserAndEvent(user.id, Number(year), eventId);
	});

export const createNote = createServerFn({
	method: "POST",
})
	.validator(
		(data: { year: number; eventId: string; note: string; time?: number }) =>
			data,
	)
	.handler(async (ctx): Promise<Result<boolean>> => {
		const { year, eventId, note, time } = ctx.data;

		if (!note) {
			return err("Note content is required");
		}

		const user = await getAuthUser();
		if (!user) {
			return err("User not found");
		}

		try {
			await createNoteRepo(user.id, Number(year), eventId, note, time);
			return ok(true);
		} catch (error) {
			console.error(error);
			return err("Failed to save note");
		}
	});

export const createNoteFromForm = createServerFn({
	method: "POST",
})
	.validator((data: FormData) => {
		if (!(data instanceof FormData)) {
			throw new Error("Invalid! FormData is required");
		}

		const year = data.get("year");
		const eventId = data.get("eventId");
		const note = data.get("note")?.toString();
		const time = data.get("time");
		const returnTo = data.get("returnTo");

		if (!year || !eventId || !note?.trim()) {
			throw new Error("Invalid request");
		}

		const parsedTime = time !== null && time !== "" ? Number(time) : undefined;

		return {
			year: Number(year),
			eventId: eventId.toString(),
			note,
			time:
				parsedTime !== undefined && !Number.isNaN(parsedTime)
					? parsedTime
					: undefined,
			returnTo: returnTo?.toString(),
		};
	})
	.handler(async (ctx): Promise<Response> => {
		const { year, eventId, note, time, returnTo } = ctx.data;
		const user = await getAuthUser();

		if (!user) {
			return new Response(null, {
				status: 303,
				headers: {
					Location: "/signin",
				},
			});
		}

		try {
			await createNoteRepo(user.id, Number(year), eventId, note, time);
		} catch (error) {
			console.error(error);
		}

		return new Response(null, {
			status: 303,
			headers: {
				Location:
					returnTo?.startsWith("/") && !returnTo.startsWith("//")
						? returnTo
						: "/",
			},
		});
	});

export const updateNote = createServerFn({
	method: "POST",
})
	.validator((data: { id: number; updates: Record<string, unknown> }) => data)
	.handler(async (ctx): Promise<Result<boolean>> => {
		const { id, updates } = ctx.data;

		const allowedFields = ["note", "time"] as const;
		type AllowedField = (typeof allowedFields)[number];
		const safeUpdates: Partial<Pick<Note, AllowedField>> = {};

		for (const [key, value] of Object.entries(updates ?? {})) {
			if (allowedFields.includes(key as AllowedField)) {
				if (key === "note" && typeof value !== "string") {
					return err(`Invalid type for ${key}: expected string`);
				}
				if (key === "time" && value !== null && typeof value !== "number") {
					return err(`Invalid type for ${key}: expected number or null`);
				}
				(safeUpdates as Record<string, unknown>)[key] = value;
			}
		}

		if (Object.keys(safeUpdates).length === 0) {
			return err("No valid note fields to update");
		}

		const user = await getAuthUser();
		if (!user) {
			return err("User not found");
		}

		const existingNote = await findNoteById(id, user.id);
		if (!existingNote) {
			return err("Note not found");
		}

		try {
			await updateNoteRepo(id, safeUpdates);
			return ok(true);
		} catch (error) {
			console.error(error);
			return err("Failed to update note");
		}
	});

export const deleteNote = createServerFn({
	method: "POST",
})
	.validator((data: { id: number }) => data)
	.handler(async (ctx): Promise<Result<boolean>> => {
		const { id } = ctx.data;

		const user = await getAuthUser();
		if (!user) {
			return err("User not found");
		}

		const existingNote = await findNoteById(id, user.id);
		if (!existingNote) {
			return err("Note not found");
		}

		try {
			await deleteNoteRepo(id);
			return ok(true);
		} catch (error) {
			console.error(error);
			return err("Failed to delete note");
		}
	});
