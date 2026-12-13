import { createServerFn } from "@tanstack/react-start";

import { getAuthUser } from "~/server/lib/auth-middleware";
import { validateYear } from "~/server/lib/bookmark-utils";
import { ok, err, type Result } from "~/server/lib/result";
import {
	findBookmarksByUserAndStatus,
	findBookmarksByUserAndYear,
	findBookmark,
	upsertBookmark,
	updateBookmark as updateBookmarkRepo,
	deleteBookmark as deleteBookmarkRepo,
} from "~/server/repositories/bookmark-repository";
import { findUserByUsername } from "~/server/repositories/user-repository";
import type { Bookmark } from "~/server/db/schema";

export const getBookmarks = createServerFn({
	method: "GET",
})
	.validator(
		(data: {
			year: number;
			status: "favourited" | "unfavourited";
			expectedUserId?: number;
		}) => data,
	)
	.handler(async (ctx): Promise<Bookmark[]> => {
		const { year, status } = ctx.data;
		const yearNum = validateYear(year);

		const user = await getAuthUser();
		if (
			ctx.data.expectedUserId !== undefined &&
			user?.id !== ctx.data.expectedUserId
		) {
			throw new Error("Session changed");
		}
		if (!user) {
			return [];
		}

		return findBookmarksByUserAndStatus(user.id, yearNum, status);
	});

export const getEventBookmark = createServerFn({
	method: "GET",
})
	.validator((data: { year: number; slug: string }) => data)
	.handler(async (ctx): Promise<Bookmark | null> => {
		const { year, slug } = ctx.data;
		const yearNum = validateYear(year);

		const user = await getAuthUser();
		if (!user) {
			return null;
		}

		const bookmark = await findBookmark(user.id, yearNum, slug);
		return bookmark ?? null;
	});

export const createBookmark = createServerFn({
	method: "POST",
})
	.validator(
		(data: {
			year: number;
			type: string;
			slug: string;
			status: string;
			returnTo?: string;
			expectedUserId?: number;
		}) => data,
	)
	.handler(async (ctx): Promise<Result<boolean> | Response | null> => {
		const { year, type, slug, status, returnTo } = ctx.data;

		if (!type || !slug || !status) {
			throw new Error("Invalid request");
		}

		const user = await getAuthUser();
		if (
			ctx.data.expectedUserId !== undefined &&
			user?.id !== ctx.data.expectedUserId
		) {
			return err("Session changed", 401);
		}
		if (!user) {
			if (returnTo?.startsWith("/") && !returnTo.startsWith("//")) {
				return new Response(null, {
					status: 303,
					headers: {
						Location: returnTo,
					},
				});
			}
			return new Response(null, {
				status: 303,
				headers: {
					Location: "/signin",
				},
			});
		}

		try {
			const yearNum = validateYear(year);
			await upsertBookmark(user.id, yearNum, type, slug, status);

			if (returnTo?.startsWith("/") && !returnTo.startsWith("//")) {
				return new Response(null, {
					status: 303,
					headers: {
						Location: returnTo,
					},
				});
			}

			return ok(true);
		} catch (error) {
			console.error(error);

			if (returnTo?.startsWith("/") && !returnTo.startsWith("//")) {
				return new Response(null, {
					status: 303,
					headers: {
						Location: returnTo,
					},
				});
			}

			return err("Failed to save bookmark");
		}
	});

export const createBookmarkFromForm = createServerFn({
	method: "POST",
})
	.validator((data: FormData) => {
		if (!(data instanceof FormData)) {
			throw new Error("Invalid! FormData is required");
		}

		const year = data.get("year");
		const type = data.get("type");
		const slug = data.get("slug");
		const status = data.get("status");
		const returnTo = data.get("returnTo");

		if (!year || !type || !slug || !status) {
			throw new Error("Invalid request");
		}

		return {
			year: Number(year),
			type: type.toString(),
			slug: slug.toString(),
			status: status.toString(),
			returnTo: returnTo?.toString(),
		};
	})
	.handler(async (ctx): Promise<Response> => {
		const { year, type, slug, status, returnTo } = ctx.data;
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
			const yearNum = validateYear(year);
			await upsertBookmark(user.id, yearNum, type, slug, status);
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

export const updateBookmark = createServerFn({
	method: "POST",
})
	.validator((data: { id: string; updates: Record<string, unknown> }) => data)
	.handler(async (ctx): Promise<Result<boolean> | null> => {
		const { id, updates } = ctx.data;

		const allowedFields = [
			"status",
			"priority",
			"last_notification_sent_at",
			"watch_later",
			"watch_status",
			"watch_progress_seconds",
			"playback_speed",
			"last_watched_at",
			"attended",
			"attended_at",
			"attended_in_person",
		] as const;
		type AllowedField = (typeof allowedFields)[number];
		const safeUpdates: Partial<Pick<Bookmark, AllowedField>> = {};

		const stringFields = new Set<AllowedField>([
			"status",
			"watch_status",
			"playback_speed",
		]);
		const nullableStringFields = new Set<AllowedField>([
			"last_notification_sent_at",
			"last_watched_at",
			"attended_at",
		]);
		const booleanFields = new Set<AllowedField>([
			"watch_later",
			"attended",
			"attended_in_person",
		]);
		const numberFields = new Set<AllowedField>([
			"priority",
			"watch_progress_seconds",
		]);
		const watchStatuses = new Set(["unwatched", "watching", "watched"]);

		for (const [key, value] of Object.entries(updates ?? {})) {
			if (!allowedFields.includes(key as AllowedField)) {
				continue;
			}
			const field = key as AllowedField;
			if (
				stringFields.has(field) &&
				value !== null &&
				typeof value !== "string"
			) {
				return err(`Invalid type for ${key}: expected string`);
			}
			if (field === "status" && value === null) {
				return err(`Invalid type for ${key}: expected string`);
			}
			if (
				field === "watch_status" &&
				typeof value === "string" &&
				!watchStatuses.has(value)
			) {
				return err(`Invalid value for ${key}`);
			}
			if (
				nullableStringFields.has(field) &&
				value !== null &&
				typeof value !== "string"
			) {
				return err(`Invalid type for ${key}: expected ISO date string or null`);
			}
			if (
				booleanFields.has(field) &&
				value !== null &&
				typeof value !== "boolean"
			) {
				return err(`Invalid type for ${key}: expected boolean`);
			}
			if (
				numberFields.has(field) &&
				value !== null &&
				typeof value !== "number"
			) {
				return err(`Invalid type for ${key}: expected number or null`);
			}
			(safeUpdates as Record<string, unknown>)[key] = value;
		}

		if (Object.keys(safeUpdates).length === 0) {
			return err("No valid bookmark fields to update");
		}

		const user = await getAuthUser();
		if (!user) {
			return null;
		}

		try {
			const updated = await updateBookmarkRepo(id, user.id, safeUpdates);
			if (!updated) {
				return err("Bookmark not found", 404);
			}
			return ok(true);
		} catch (error) {
			console.error(error);
			return err("Failed to update bookmark");
		}
	});

export const getUserBookmarks = createServerFn({
	method: "GET",
})
	.validator((data: { year: number; userId: string }) => data)
	.handler(async (ctx): Promise<Bookmark[]> => {
		const { year, userId } = ctx.data;

		if (!userId) {
			return [];
		}

		const yearNum = validateYear(year);
		const user = await findUserByUsername(userId);
		if (!user) {
			return [];
		}

		if (user.bookmarks_visibility === "private") {
			return [];
		}

		return findBookmarksByUserAndYear(user.id, yearNum);
	});

export const deleteBookmark = createServerFn({
	method: "POST",
})
	.validator((data: { id: string }) => data)
	.handler(async (ctx): Promise<Result<boolean> | null> => {
		const { id } = ctx.data;

		const user = await getAuthUser();
		if (!user) {
			return null;
		}

		try {
			const deleted = await deleteBookmarkRepo(id, user.id);
			if (!deleted) {
				return err("Bookmark not found", 404);
			}
			return ok(true);
		} catch (error) {
			console.error(error);
			return err("Failed to delete bookmark");
		}
	});
