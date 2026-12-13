"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";

import { isEncryptedNote } from "~/lib/crypto/notes-vault";
import {
	createNotesVault,
	decryptNoteContent,
	encryptNoteContent,
	ensureNotesVaultUnlocked,
	getNotesVaultBackupSecrets,
	importNotesVaultFromRecoveryCode,
	importNotesVaultFromTransfer,
} from "~/lib/localStorage";
import { getAllNotes, updateNote } from "~/server/functions/notes";
import { getNotesVault, setNotesVault } from "~/server/functions/notes-vault";

export type NotesVaultStatus =
	"loading" | "off" | "device-only" | "active" | "locked" | "mismatch";

const DEVICE_VAULT_QUERY_KEY = ["notes-vault-device"] as const;
const SERVER_VAULT_QUERY_KEY = ["notes-vault-server"] as const;

let autoEnableAttempted = false;
let sharedRecoveryCode: string | null = null;

const RECOVERY_NOTICE_KEY = "notes-recovery-code-notice";

function readRecoveryNotice(): string | null {
	try {
		return sharedRecoveryCode ?? sessionStorage.getItem(RECOVERY_NOTICE_KEY);
	} catch {
		return sharedRecoveryCode;
	}
}

function writeRecoveryNotice(code: string): void {
	sharedRecoveryCode = code;
	try {
		sessionStorage.setItem(RECOVERY_NOTICE_KEY, code);
	} catch {
		// sessionStorage unavailable; in-memory notice still shows this session
	}
}

function clearRecoveryNotice(): void {
	sharedRecoveryCode = null;
	try {
		sessionStorage.removeItem(RECOVERY_NOTICE_KEY);
	} catch {
		// ignore
	}
}

export function useNotesVault(options: { autoEnable?: boolean } = {}) {
	const { autoEnable = false } = options;
	const queryClient = useQueryClient();
	const getVaultFromServer = useServerFn(getNotesVault);
	const setVaultOnServer = useServerFn(setNotesVault);
	const getAllNotesFromServer = useServerFn(getAllNotes);
	const updateNoteOnServer = useServerFn(updateNote);

	const deviceQuery = useQuery({
		queryKey: DEVICE_VAULT_QUERY_KEY,
		queryFn: async () => {
			const vault = await ensureNotesVaultUnlocked();
			return vault ? { keyId: vault.keyId } : null;
		},
		staleTime: 60 * 1000,
	});
	const serverQuery = useQuery({
		queryKey: SERVER_VAULT_QUERY_KEY,
		queryFn: () => getVaultFromServer(),
		staleTime: 60 * 1000,
	});

	const refresh = useCallback(async () => {
		await Promise.all([
			queryClient.invalidateQueries({ queryKey: DEVICE_VAULT_QUERY_KEY }),
			queryClient.invalidateQueries({ queryKey: SERVER_VAULT_QUERY_KEY }),
		]);
	}, [queryClient]);

	const deviceKeyId = deviceQuery.data?.keyId ?? null;
	const serverVault = serverQuery.data ?? null;
	let status: NotesVaultStatus = "loading";
	if (!deviceQuery.isLoading && !serverQuery.isLoading) {
		if (deviceKeyId && serverVault) {
			status = deviceKeyId === serverVault.keyId ? "active" : "mismatch";
		} else if (deviceKeyId) {
			status = "device-only";
		} else if (serverVault) {
			status = "locked";
		} else {
			status = "off";
		}
	}

	const [recoveryCode, setRecoveryCode] = useState<string | null>(
		readRecoveryNotice,
	);

	useEffect(() => {
		const notice = readRecoveryNotice();
		if (notice && status !== "loading") {
			setRecoveryCode(notice);
		}
	}, [status]);

	useEffect(() => {
		if (!autoEnable || status !== "off" || autoEnableAttempted) {
			return;
		}
		autoEnableAttempted = true;
		void (async () => {
			try {
				const created = await createNotesVault();
				const response = await setVaultOnServer({
					data: { keyId: created.keyId, wrappedKey: created.wrappedForServer },
				});
				if (!response.success) {
					throw new Error(response.error);
				}
				writeRecoveryNotice(created.recoveryCode);
				setRecoveryCode(created.recoveryCode);
				await refresh();
			} catch {
				await refresh();
			}
		})();
	}, [autoEnable, status, setVaultOnServer, refresh]);

	const dismissRecoveryCode = useCallback(() => {
		clearRecoveryNotice();
		setRecoveryCode(null);
	}, []);

	const beginEnable = useCallback(async () => {
		const created = await createNotesVault();
		await refresh();
		return created;
	}, [refresh]);

	const confirmEnable = useCallback(
		async (keyId: string, wrappedKey: string) => {
			const response = await setVaultOnServer({
				data: { keyId, wrappedKey },
			});
			if (!response.success) {
				throw new Error(response.error);
			}
			await refresh();
		},
		[refresh, setVaultOnServer],
	);

	const importWithCode = useCallback(
		async (recoveryCode: string) => {
			const server = await getVaultFromServer();
			if (!server) {
				throw new Error("No encrypted notes backup found for this account");
			}
			await importNotesVaultFromRecoveryCode(
				recoveryCode,
				server.wrappedKey,
				server.keyId,
			);
			await refresh();
		},
		[getVaultFromServer, refresh],
	);

	const importWithTransfer = useCallback(
		async (payload: string) => {
			await importNotesVaultFromTransfer(payload);
			await refresh();
		},
		[refresh],
	);

	const createBackupSecrets = useCallback(async () => {
		const secrets = await getNotesVaultBackupSecrets();
		if (!secrets) {
			throw new Error("Notes encryption is not set up on this device");
		}
		return secrets;
	}, []);

	const migrateLegacyNotes = useCallback(async (): Promise<number> => {
		const notes = await getAllNotesFromServer();
		let migrated = 0;
		for (const note of notes) {
			if (isEncryptedNote(note.note)) {
				continue;
			}
			const response = await updateNoteOnServer({
				data: {
					id: note.id,
					updates: { note: await encryptNoteContent(note.note) },
				},
			});
			if (!response.success) {
				throw new Error(response.error);
			}
			migrated += 1;
		}
		return migrated;
	}, [getAllNotesFromServer, updateNoteOnServer]);

	const exportNotes = useCallback(async (): Promise<{
		exported: number;
		locked: number;
	}> => {
		const notes = await getAllNotesFromServer();
		let locked = 0;
		const exported = await Promise.all(
			notes.map(async (note) => {
				const decrypted = await decryptNoteContent(note.note);
				if (isEncryptedNote(decrypted)) {
					locked += 1;
				}
				return {
					year: note.year,
					slug: note.slug,
					time: note.time,
					created_at: note.created_at,
					note: decrypted,
					encrypted: isEncryptedNote(decrypted),
				};
			}),
		);
		const payload = JSON.stringify(
			{ exportedAt: new Date().toISOString(), notes: exported },
			null,
			2,
		);
		const url = URL.createObjectURL(
			new Blob([payload], { type: "application/json" }),
		);
		const link = document.createElement("a");
		link.href = url;
		link.download = "roomisfull-notes.json";
		link.click();
		URL.revokeObjectURL(url);
		return { exported: exported.length, locked };
	}, [getAllNotesFromServer]);

	return {
		status,
		keyId: deviceKeyId,
		serverKeyId: serverVault?.keyId ?? null,
		recoveryCode,
		dismissRecoveryCode,
		refresh,
		beginEnable,
		confirmEnable,
		importWithCode,
		importWithTransfer,
		createBackupSecrets,
		migrateLegacyNotes,
		exportNotes,
	};
}
