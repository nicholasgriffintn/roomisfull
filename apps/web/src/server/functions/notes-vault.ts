import { createServerFn } from "@tanstack/react-start";

import {
	isValidVaultKeyId,
	isValidWrappedVaultKey,
} from "~/lib/crypto/notes-vault";
import { getAuthUser } from "~/server/lib/auth-middleware";
import { ok, err, type Result } from "~/server/lib/result";
import { updateUser } from "~/server/repositories/user-repository";

export interface NotesVaultRecord {
	keyId: string;
	wrappedKey: string;
}

export const getNotesVault = createServerFn({
	method: "GET",
}).handler(async (): Promise<NotesVaultRecord | null> => {
	const user = await getAuthUser();
	const keyId = user?.notes_vault_key_id;
	const wrappedKey = user?.notes_vault_wrapped_key;
	if (!keyId || !wrappedKey) {
		return null;
	}
	return { keyId, wrappedKey };
});

export const setNotesVault = createServerFn({
	method: "POST",
})
	.validator((data: { keyId: string; wrappedKey: string }) => {
		if (
			!isValidVaultKeyId(data.keyId) ||
			!isValidWrappedVaultKey(data.wrappedKey)
		) {
			throw new Error("Invalid notes vault");
		}
		return data;
	})
	.handler(async (ctx): Promise<Result<boolean>> => {
		const user = await getAuthUser();
		if (!user) {
			return err("User not found");
		}

		try {
			await updateUser(user.id, {
				notes_vault_key_id: ctx.data.keyId,
				notes_vault_wrapped_key: ctx.data.wrappedKey,
			});
			return ok(true);
		} catch {
			console.error("Failed to store notes vault");
			return err("Failed to store notes vault");
		}
	});
