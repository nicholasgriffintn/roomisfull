import { createServerFn } from "@tanstack/react-start";

import { getAuthUser } from "~/server/lib/auth-middleware";
import { ok, err, type Result } from "~/server/lib/result";
import { updateUser } from "~/server/repositories/user-repository";

function validateVisibility(visibility: string) {
	if (!["private", "public"].includes(visibility)) {
		throw new Error("Invalid value");
	}
	return visibility;
}

export const changeYearInReviewVisibility = createServerFn({
	method: "POST",
})
	.validator((data: { visibility: string }) => ({
		visibility: validateVisibility(data.visibility),
	}))
	.handler(async (ctx): Promise<Result<boolean> | null> => {
		const user = await getAuthUser();
		if (!user) {
			return null;
		}

		try {
			await updateUser(user.id, {
				year_in_review_visibility: ctx.data.visibility,
			});
			return ok(true);
		} catch (error) {
			console.error(error);
			return err("Failed to update visibility");
		}
	});

export const changeBookmarksVisibility = createServerFn({
	method: "POST",
})
	.validator((data: { visibility: string }) => ({
		visibility: validateVisibility(data.visibility),
	}))
	.handler(async (ctx): Promise<Result<boolean> | null> => {
		const user = await getAuthUser();
		if (!user) {
			return null;
		}

		try {
			await updateUser(user.id, {
				bookmarks_visibility: ctx.data.visibility,
			});
			return ok(true);
		} catch (error) {
			console.error(error);
			return err("Failed to update visibility");
		}
	});
