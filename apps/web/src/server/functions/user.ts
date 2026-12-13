import { createServerFn } from "@tanstack/react-start";

import { findUserByUsername } from "~/server/repositories/user-repository";
import type { User } from "~/server/db/schema";

export const getUserDetails = createServerFn({
	method: "GET",
})
	.validator((data: { userId: string }) => data)
	.handler(async (ctx): Promise<User> => {
		const user = await findUserByUsername(ctx.data.userId);

		if (!user) {
			throw new Error("User not found");
		}

		// This endpoint is unauthenticated, so never expose the user's email.
		return { ...user, email: null };
	});
