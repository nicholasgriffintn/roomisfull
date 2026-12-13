import { conferenceConfig } from "@roomisfull/conference";
const DB_NAME = conferenceConfig.storage.offlineDatabase;
const DB_VERSION = 2;

import { registerBackgroundSync } from "./backgroundSync/register";
import { isValidNote } from "./type-guards";
import {
	createRecoveryCode,
	decryptNoteText,
	decodeVaultTransfer,
	encryptNoteText,
	generateDeviceKey,
	generateVaultKey,
	getEncryptedNoteKeyId,
	isEncryptedNote,
	unwrapVaultKeyWithDeviceKey,
	unwrapVaultKeyWithRecoveryCode,
	wrapVaultKeyWithDeviceKey,
	wrapVaultKeyWithRecoveryCode,
	encodeVaultTransfer,
} from "./crypto/notes-vault";
import { base64UrlToBytes, bytesToBase64Url } from "./base64";

const STORE_NAMES = {
	BOOKMARKS: "bookmarks",
	NOTES: "notes",
	SYNC_QUEUE: "sync_queue",
	META: "meta",
} as const;

const SYNC_ENABLED_KEY = conferenceConfig.storage.syncKey;

type StoreName = (typeof STORE_NAMES)[keyof typeof STORE_NAMES];

let dbPromise: Promise<IDBDatabase | null> | null = null;

function getIndexedDBFactory(): IDBFactory | undefined {
	if (typeof globalThis === "undefined") {
		return undefined;
	}

	const globalRef = globalThis as typeof globalThis & {
		indexedDB?: IDBFactory;
	};

	return globalRef.indexedDB;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
	return new Promise((resolve, reject) => {
		request.onsuccess = () => resolve(request.result);
		request.onerror = () =>
			reject(request.error ?? new Error("IndexedDB request failed"));
	});
}

async function openDatabase(): Promise<IDBDatabase | null> {
	const indexedDBFactory = getIndexedDBFactory();
	if (!indexedDBFactory) {
		console.warn("IndexedDB is not supported in this environment.");
		return null;
	}

	if (!dbPromise) {
		dbPromise = new Promise<IDBDatabase | null>((resolve, reject) => {
			const request = indexedDBFactory.open(DB_NAME, DB_VERSION);

			request.onupgradeneeded = () => {
				const db = request.result;
				if (!db.objectStoreNames.contains(STORE_NAMES.BOOKMARKS)) {
					db.createObjectStore(STORE_NAMES.BOOKMARKS, { keyPath: "id" });
				}
				if (!db.objectStoreNames.contains(STORE_NAMES.NOTES)) {
					db.createObjectStore(STORE_NAMES.NOTES, { keyPath: "id" });
				}
				if (!db.objectStoreNames.contains(STORE_NAMES.SYNC_QUEUE)) {
					db.createObjectStore(STORE_NAMES.SYNC_QUEUE, { keyPath: "id" });
				}
				if (!db.objectStoreNames.contains(STORE_NAMES.META)) {
					db.createObjectStore(STORE_NAMES.META, { keyPath: "id" });
				}
			};

			request.onsuccess = () => resolve(request.result);
			request.onerror = () =>
				reject(request.error ?? new Error("Failed to open IndexedDB"));
			request.onblocked = () => {
				const error = new Error("IndexedDB_BLOCKED");
				console.warn(
					"IndexedDB upgrade blocked. Please close other tabs using this app.",
				);
				if (typeof window !== "undefined") {
					window.dispatchEvent(
						new CustomEvent("indexeddb-blocked", {
							detail: {
								message: "Please close other tabs to enable offline features",
							},
						}),
					);
				}
				reject(error);
			};
		}).catch((error) => {
			console.error("Failed to open IndexedDB database:", error);
			dbPromise = null;
			return null;
		});
	}

	return dbPromise;
}

async function getAllFromStore<T>(storeName: StoreName): Promise<T[]> {
	const db = await openDatabase();

	if (!db) {
		return [];
	}

	const transaction = db.transaction(storeName, "readonly");
	const store = transaction.objectStore(storeName);
	const request = store.getAll();

	try {
		const result = await requestToPromise<T[]>(request);
		return Array.isArray(result) ? result : [];
	} catch (error) {
		console.error(`Error reading from ${storeName}:`, error);
		return [];
	}
}

async function getFromStore<T>(
	storeName: StoreName,
	key: IDBValidKey,
): Promise<T | null> {
	const db = await openDatabase();

	if (!db) {
		return null;
	}

	const transaction = db.transaction(storeName, "readonly");
	const store = transaction.objectStore(storeName);
	const request = store.get(key);

	try {
		const result = await requestToPromise<T | undefined>(request);
		return result ?? null;
	} catch (error) {
		console.error(`Error reading record from ${storeName}:`, error);
		return null;
	}
}

async function putInStore<T>(storeName: StoreName, value: T): Promise<void> {
	const db = await openDatabase();
	if (!db) {
		throw new Error("IndexedDB is not available.");
	}

	const transaction = db.transaction(storeName, "readwrite");
	const store = transaction.objectStore(storeName);
	const request = store.put(value);

	await requestToPromise(request);
}

async function deleteFromStore(
	storeName: StoreName,
	key: IDBValidKey,
): Promise<void> {
	const db = await openDatabase();
	if (!db) {
		throw new Error("IndexedDB is not available.");
	}

	const transaction = db.transaction(storeName, "readwrite");
	const store = transaction.objectStore(storeName);
	const request = store.delete(key);

	await requestToPromise(request);
}

function isQuotaExceededError(error: unknown): boolean {
	return (
		error instanceof DOMException &&
		(error.name === "QuotaExceededError" ||
			error.name === "NS_ERROR_DOM_QUOTA_REACHED")
	);
}

function handleStorageError(error: unknown, operation: string): never {
	if (isQuotaExceededError(error)) {
		console.error(
			`Storage quota exceeded while ${operation}. Consider clearing old data.`,
		);
		throw new Error(
			"Storage quota exceeded. Please clear some bookmarks or notes to free up space.",
		);
	}

	console.error(`Error ${operation}:`, error);
	if (error instanceof Error) {
		throw error;
	}
	throw new Error(String(error));
}

function validateNoteInput(
	note: Partial<Omit<LocalNote, "id" | "created_at" | "updated_at">>,
): asserts note is Omit<LocalNote, "id" | "created_at" | "updated_at"> {
	if (typeof note.year !== "number" || Number.isNaN(note.year)) {
		throw new Error("Local note must include a numeric year");
	}

	if (!note.slug) {
		throw new Error("Local note must include a slug");
	}

	if (typeof note.note !== "string") {
		throw new Error("Local note content is required");
	}
}

const VAULT_DEVICE_KEY_META = "notesVaultDeviceKey";
const VAULT_WRAPPED_META = "notesVaultWrapped";

interface MetaRecord<T> {
	id: string;
	value: T;
}

interface StoredWrappedVault {
	keyId: string;
	iv: string;
	ciphertext: string;
}

interface UnlockedVault {
	keyId: string;
	keyBytes: Uint8Array<ArrayBuffer>;
}

let unlockedVault: UnlockedVault | null = null;
let vaultInitPromise: Promise<UnlockedVault | null> | null = null;
let localMigrationPromise: Promise<void> | null = null;

async function getMetaValue<T>(id: string): Promise<T | null> {
	const record = await getFromStore<MetaRecord<T>>(STORE_NAMES.META, id);
	return record?.value ?? null;
}

async function setMetaValue<T>(id: string, value: T): Promise<void> {
	await putInStore<MetaRecord<T>>(STORE_NAMES.META, { id, value });
}

async function getOrCreateDeviceKey(): Promise<CryptoKey> {
	const existing = await getMetaValue<CryptoKey>(VAULT_DEVICE_KEY_META);
	if (existing && typeof existing === "object") {
		return existing;
	}
	const deviceKey = await generateDeviceKey();
	await setMetaValue(VAULT_DEVICE_KEY_META, deviceKey);
	return deviceKey;
}

async function storeVaultForDevice(
	keyId: string,
	keyBytes: Uint8Array<ArrayBuffer>,
): Promise<void> {
	const deviceKey = await getOrCreateDeviceKey();
	const wrapped = await wrapVaultKeyWithDeviceKey(deviceKey, keyBytes);
	await setMetaValue<StoredWrappedVault>(VAULT_WRAPPED_META, {
		keyId,
		iv: bytesToBase64Url(wrapped.iv),
		ciphertext: bytesToBase64Url(wrapped.ciphertext),
	});
	unlockedVault = { keyId, keyBytes: new Uint8Array(keyBytes) };
}

async function encryptExistingLocalNotes(): Promise<void> {
	if (!unlockedVault) {
		return;
	}
	const notes = await getAllFromStore<LocalNote>(STORE_NAMES.NOTES);
	for (const note of notes) {
		if (!isEncryptedNote(note.note)) {
			const encrypted = await encryptNoteText(
				unlockedVault.keyBytes,
				unlockedVault.keyId,
				note.note,
			);
			await putInStore(STORE_NAMES.NOTES, { ...note, note: encrypted });
		}
	}
	const queue = await getAllFromStore<SyncQueueItem>(STORE_NAMES.SYNC_QUEUE);
	for (const item of queue) {
		if (item.type !== "note" || typeof item.data?.content !== "string") {
			continue;
		}
		if (!isEncryptedNote(item.data.content)) {
			const encrypted = await encryptNoteText(
				unlockedVault.keyBytes,
				unlockedVault.keyId,
				item.data.content,
			);
			await putInStore(STORE_NAMES.SYNC_QUEUE, {
				...item,
				data: { ...item.data, content: encrypted, note: encrypted },
			});
		}
	}
}

function migrateLocalNotesOnce(): Promise<void> {
	if (!localMigrationPromise) {
		localMigrationPromise = encryptExistingLocalNotes().catch((error) => {
			localMigrationPromise = null;
			console.error("Failed to encrypt existing local notes:", error);
		});
	}
	return localMigrationPromise;
}

export async function ensureNotesVaultUnlocked(): Promise<UnlockedVault | null> {
	if (unlockedVault) {
		return unlockedVault;
	}
	if (!vaultInitPromise) {
		vaultInitPromise = (async () => {
			try {
				const [deviceKey, wrapped] = await Promise.all([
					getMetaValue<CryptoKey>(VAULT_DEVICE_KEY_META),
					getMetaValue<StoredWrappedVault>(VAULT_WRAPPED_META),
				]);
				if (
					!deviceKey ||
					!wrapped?.keyId ||
					!wrapped.iv ||
					!wrapped.ciphertext
				) {
					return null;
				}
				const keyBytes = await unwrapVaultKeyWithDeviceKey(
					deviceKey,
					base64UrlToBytes(wrapped.iv),
					base64UrlToBytes(wrapped.ciphertext),
				);
				unlockedVault = { keyId: wrapped.keyId, keyBytes };
				await migrateLocalNotesOnce();
				return unlockedVault;
			} catch (error) {
				console.error("Failed to unlock notes vault:", error);
				return null;
			} finally {
				vaultInitPromise = null;
			}
		})();
	}
	return vaultInitPromise;
}

export function getUnlockedNotesVault(): UnlockedVault | null {
	return unlockedVault;
}

export function lockNotesVault(): void {
	if (unlockedVault) {
		unlockedVault.keyBytes.fill(0);
		unlockedVault = null;
		localMigrationPromise = null;
	}
}

export async function createNotesVault(): Promise<{
	keyId: string;
	recoveryCode: string;
	wrappedForServer: string;
	transferPayload: string;
}> {
	const { keyId, keyBytes } = generateVaultKey();
	const recoveryCode = createRecoveryCode();
	const wrappedForServer = await wrapVaultKeyWithRecoveryCode(
		keyBytes,
		recoveryCode,
	);
	await storeVaultForDevice(keyId, keyBytes);
	await encryptExistingLocalNotes();
	return {
		keyId,
		recoveryCode,
		wrappedForServer,
		transferPayload: encodeVaultTransfer(keyId, keyBytes),
	};
}

export async function importNotesVaultFromRecoveryCode(
	recoveryCode: string,
	wrappedForServer: string,
	expectedKeyId: string,
): Promise<void> {
	const keyBytes = await unwrapVaultKeyWithRecoveryCode(
		wrappedForServer,
		recoveryCode,
	);
	await storeVaultForDevice(expectedKeyId, keyBytes);
	await encryptExistingLocalNotes();
}

export async function importNotesVaultFromTransfer(
	payload: string,
): Promise<void> {
	const { keyId, keyBytes } = decodeVaultTransfer(payload);
	await storeVaultForDevice(keyId, keyBytes);
	await encryptExistingLocalNotes();
}

export async function getNotesVaultBackupSecrets(): Promise<{
	transferPayload: string;
	newRecoveryCode: string;
	wrappedForServer: string;
} | null> {
	const vault = await ensureNotesVaultUnlocked();
	if (!vault) {
		return null;
	}
	const newRecoveryCode = createRecoveryCode();
	const wrappedForServer = await wrapVaultKeyWithRecoveryCode(
		vault.keyBytes,
		newRecoveryCode,
	);
	return {
		transferPayload: encodeVaultTransfer(vault.keyId, vault.keyBytes),
		newRecoveryCode,
		wrappedForServer,
	};
}

export async function encryptNoteContent(plaintext: string): Promise<string> {
	if (isEncryptedNote(plaintext)) {
		return plaintext;
	}
	const vault = await ensureNotesVaultUnlocked();
	if (!vault) {
		return plaintext;
	}
	return encryptNoteText(vault.keyBytes, vault.keyId, plaintext);
}

export async function decryptNoteContent(value: string): Promise<string> {
	if (!isEncryptedNote(value)) {
		return value;
	}
	const vault = await ensureNotesVaultUnlocked();
	if (!vault || getEncryptedNoteKeyId(value) !== vault.keyId) {
		return value;
	}
	try {
		return await decryptNoteText(vault.keyBytes, value);
	} catch {
		return value;
	}
}

export function enableSync(): void {
	try {
		localStorage.setItem(SYNC_ENABLED_KEY, "true");
	} catch (error) {
		console.error("Error enabling sync:", error);
	}
}

export function disableSync(): void {
	try {
		localStorage.setItem(SYNC_ENABLED_KEY, "false");
	} catch (error) {
		console.error("Error disabling sync:", error);
	}
}

export function isSyncEnabled(): boolean {
	try {
		return localStorage.getItem(SYNC_ENABLED_KEY) === "true";
	} catch {
		return false;
	}
}

export interface LocalBookmark {
	id: string;
	year: number;
	slug: string;
	type: string;
	status: string;
	watch_later?: boolean | null;
	watch_status?: string | null;
	watch_progress_seconds?: number | null;
	playback_speed?: string | null;
	last_watched_at?: string | null;
	attended?: boolean | null;
	attended_at?: string | null;
	attended_in_person?: boolean | null;
	created_at: string;
	updated_at?: string | null;
	user_id?: number | null;
	priority?: number | null;
	last_notification_sent_at?: string | null;
	serverId?: string;
}

export interface LocalNote {
	id: string;
	year: number;
	slug: string;
	note: string;
	time?: number | null;
	created_at: string;
	updated_at: string;
	serverId?: number;
}

export interface SyncQueueItem {
	revision?: string;
	id: string;
	type: "bookmark" | "note";
	action: "create" | "update" | "delete";
	data: any;
	timestamp: string;
	retryCount?: number;
	lastAttempt?: string;
}

export async function getLocalBookmarks(
	year?: number,
): Promise<LocalBookmark[]> {
	try {
		const bookmarks = await getAllFromStore<LocalBookmark>(
			STORE_NAMES.BOOKMARKS,
		);
		return year ? bookmarks.filter((b) => b.year === year) : bookmarks;
	} catch (error) {
		console.error("Error reading local bookmarks:", error);
		return [];
	}
}

export async function findLocalBookmark(
	year: number,
	bookmarkId: string,
): Promise<LocalBookmark | undefined> {
	const bookmarks = await getLocalBookmarks(year);
	return bookmarks.find(
		(bookmark) =>
			bookmark.id === bookmarkId || bookmark.serverId === bookmarkId,
	);
}

async function changeBookmark(
	id: string,
	action: SyncQueueItem["action"],
	change: (existing?: LocalBookmark) => LocalBookmark | null,
	skipSync = false,
	fallback?: LocalBookmark,
) {
	const db = await openDatabase();
	if (!db) {
		throw new Error("IndexedDB is not available.");
	}
	const transaction = db.transaction(
		[STORE_NAMES.BOOKMARKS, STORE_NAMES.SYNC_QUEUE],
		"readwrite",
	);
	const bookmarks = transaction.objectStore(STORE_NAMES.BOOKMARKS);
	const queue = transaction.objectStore(STORE_NAMES.SYNC_QUEUE);
	const [existing, pending] = await Promise.all([
		requestToPromise<LocalBookmark | undefined>(bookmarks.get(id)),
		requestToPromise<SyncQueueItem | undefined>(queue.get(id)),
	]);
	if (skipSync && pending) {
		return existing ?? null;
	}
	const next = change(existing);
	const data = next ?? existing ?? fallback;
	if (!data) {
		return null;
	}
	const entry: SyncQueueItem = {
		id,
		type: "bookmark",
		action,
		data,
		timestamp: new Date().toISOString(),
		revision: crypto.randomUUID(),
	};
	const committed = new Promise<void>((resolve, reject) => {
		transaction.oncomplete = () => resolve();
		transaction.onabort = () =>
			reject(transaction.error ?? new Error("Bookmark save aborted"));
	});
	if (next) {
		bookmarks.put(next);
	} else {
		bookmarks.delete(id);
	}
	if (!skipSync && isSyncEnabled()) {
		queue.put(entry);
	}
	await committed;
	return data;
}

export async function saveLocalBookmark(
	bookmark: Omit<LocalBookmark, "id" | "created_at" | "updated_at">,
	skipSync?: boolean,
): Promise<LocalBookmark> {
	const id = `${bookmark.year}_${bookmark.slug}`;
	const now = new Date().toISOString();
	try {
		const saved = await changeBookmark(
			id,
			"create",
			(existing) => ({
				...existing,
				...bookmark,
				id,
				created_at: existing?.created_at ?? now,
				updated_at: now,
			}),
			skipSync,
		);
		if (!saved) {
			throw new Error("Bookmark removed while syncing");
		}
		return saved;
	} catch (error) {
		handleStorageError(error, "saving local bookmark");
	}
}

export function updateLocalBookmark(
	id: string,
	updates: Partial<LocalBookmark>,
	skipSync?: boolean,
) {
	return changeBookmark(
		id,
		"update",
		(existing) =>
			existing
				? {
						...existing,
						...updates,
						id,
						updated_at: new Date().toISOString(),
					}
				: null,
		skipSync,
	);
}

export async function removeLocalBookmark(
	id: string,
	skipSync?: boolean,
	fallback?: Pick<LocalBookmark, "year" | "slug" | "type" | "status">,
): Promise<boolean> {
	return Boolean(
		await changeBookmark(
			id,
			"delete",
			() => null,
			skipSync,
			fallback
				? { ...fallback, id, created_at: new Date().toISOString() }
				: undefined,
		),
	);
}

export async function getLocalNotes(year?: number): Promise<LocalNote[]> {
	try {
		const notes = await getAllFromStore<LocalNote>(STORE_NAMES.NOTES);
		const partitioned = notes.reduce(
			(acc, note) => {
				if (isValidNote(note)) {
					acc.valid.push(note);
				} else {
					acc.invalid.push(note);
				}
				return acc;
			},
			{ valid: [] as LocalNote[], invalid: [] as LocalNote[] },
		);
		const { valid: validNotes, invalid: invalidNotes } = partitioned;

		if (invalidNotes.length > 0) {
			try {
				await Promise.allSettled(
					invalidNotes.map((note) =>
						deleteFromStore(STORE_NAMES.NOTES, note.id),
					),
				);
			} catch (error) {
				console.warn("Failed to clean invalid local notes:", error);
			}
		}

		const decrypted = await Promise.all(
			validNotes.map(async (note) => ({
				...note,
				note: await decryptNoteContent(note.note),
			})),
		);
		return year ? decrypted.filter((n) => n.year === year) : decrypted;
	} catch (error) {
		console.error("Error reading local notes:", error);
		return [];
	}
}

export async function saveLocalNote(
	note: Omit<LocalNote, "id" | "created_at" | "updated_at">,
	skipSync?: boolean,
): Promise<LocalNote> {
	validateNoteInput(note);
	const now = new Date().toISOString();
	const id = `${note.year}_${note.slug}_${Date.now()}`;

	const newNote: LocalNote = {
		id,
		...note,
		created_at: now,
		updated_at: now,
	};
	const storedNote: LocalNote = {
		...newNote,
		note: await encryptNoteContent(newNote.note),
	};

	try {
		await putInStore(STORE_NAMES.NOTES, storedNote);

		if (isSyncEnabled() && !skipSync) {
			await addToSyncQueue({
				id,
				type: "note",
				action: "create",
				data: { ...storedNote, content: storedNote.note },
				timestamp: now,
			});
		}

		return newNote;
	} catch (error) {
		handleStorageError(error, "saving local note");
	}
}

export async function updateLocalNote(
	id: string,
	updates: Partial<LocalNote>,
	skipSync?: boolean,
): Promise<LocalNote | null> {
	try {
		const existing = await getFromStore<LocalNote>(STORE_NAMES.NOTES, id);

		if (!existing) {
			return null;
		}

		const storedNote: LocalNote = {
			...existing,
			...updates,
			note:
				updates.note !== undefined
					? await encryptNoteContent(updates.note)
					: existing.note,
			updated_at: new Date().toISOString(),
		};

		validateNoteInput(storedNote);

		await putInStore(STORE_NAMES.NOTES, storedNote);

		if (isSyncEnabled() && !skipSync) {
			await addToSyncQueue({
				id,
				type: "note",
				action: "update",
				data: { ...storedNote, content: storedNote.note },
				timestamp: storedNote.updated_at ?? new Date().toISOString(),
			});
		}

		return {
			...storedNote,
			note: await decryptNoteContent(storedNote.note),
		};
	} catch (error) {
		console.error("Error updating local note:", error);
		return null;
	}
}

export async function removeLocalNote(
	id: string,
	skipSync?: boolean,
): Promise<boolean> {
	try {
		const existing = await getFromStore<LocalNote>(STORE_NAMES.NOTES, id);

		if (!existing) {
			return false;
		}

		await deleteFromStore(STORE_NAMES.NOTES, id);

		if (isSyncEnabled() && !skipSync) {
			await addToSyncQueue({
				id,
				type: "note",
				action: "delete",
				data: { id, serverId: existing.serverId },
				timestamp: new Date().toISOString(),
			});
		}

		return true;
	} catch (error) {
		console.error("Error removing local note:", error);
		return false;
	}
}

export async function getSyncQueue(): Promise<SyncQueueItem[]> {
	try {
		return await getAllFromStore<SyncQueueItem>(STORE_NAMES.SYNC_QUEUE);
	} catch (error) {
		console.error("Error reading sync queue:", error);
		return [];
	}
}

export async function addToSyncQueue(item: SyncQueueItem): Promise<void> {
	try {
		const existingItem = await getFromStore<SyncQueueItem>(
			STORE_NAMES.SYNC_QUEUE,
			item.id,
		);
		const queueItem: SyncQueueItem = {
			...item,
			revision: crypto.randomUUID(),
			retryCount: existingItem ? (existingItem.retryCount ?? 0) + 1 : 0,
			lastAttempt: new Date().toISOString(),
		};
		await putInStore(STORE_NAMES.SYNC_QUEUE, queueItem);
		registerBackgroundSync();
	} catch (error) {
		console.error("Error adding to sync queue:", error);
	}
}

export async function removeFromSyncQueue(
	id: string,
	revision?: string,
): Promise<void> {
	const db = await openDatabase();
	if (!db) {
		throw new Error("IndexedDB is not available.");
	}
	const store = db
		.transaction(STORE_NAMES.SYNC_QUEUE, "readwrite")
		.objectStore(STORE_NAMES.SYNC_QUEUE);
	if (revision) {
		const current = await requestToPromise<SyncQueueItem | undefined>(
			store.get(id),
		);
		if (current?.revision !== revision) {
			return;
		}
	}
	await requestToPromise(store.delete(id));
}

export async function queueUnsyncedBookmarksForSync(): Promise<number> {
	if (!isSyncEnabled()) {
		return 0;
	}
	const db = await openDatabase();
	if (!db) {
		return 0;
	}
	const transaction = db.transaction(
		[STORE_NAMES.BOOKMARKS, STORE_NAMES.SYNC_QUEUE],
		"readwrite",
	);
	const queue = transaction.objectStore(STORE_NAMES.SYNC_QUEUE);
	const [bookmarks, pending] = await Promise.all([
		requestToPromise<LocalBookmark[]>(
			transaction.objectStore(STORE_NAMES.BOOKMARKS).getAll(),
		),
		requestToPromise<SyncQueueItem[]>(queue.getAll()),
	]);
	const queuedIds = new Set(pending.map((item) => item.id));
	const writes = bookmarks
		.filter(
			(bookmark) =>
				!bookmark.serverId &&
				bookmark.status === "favourited" &&
				!queuedIds.has(bookmark.id),
		)
		.map((bookmark) =>
			requestToPromise(
				queue.put({
					id: bookmark.id,
					type: "bookmark",
					action: "create",
					data: bookmark,
					timestamp: new Date().toISOString(),
					revision: crypto.randomUUID(),
				} satisfies SyncQueueItem),
			),
		);
	await Promise.all(writes);
	return writes.length;
}
