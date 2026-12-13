import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
	enableSync,
	disableSync,
	isSyncEnabled,
	getLocalBookmarks,
	saveLocalBookmark,
	updateLocalBookmark,
	removeLocalBookmark,
	getLocalNotes,
	saveLocalNote,
	updateLocalNote,
	removeLocalNote,
	getSyncQueue,
	addToSyncQueue,
	removeFromSyncQueue,
} from "~/lib/localStorage";

type StoreName = "bookmarks" | "notes" | "sync_queue";

interface FakeIDBContext {
	stores: Record<StoreName, Map<IDBValidKey, any>>;
}

function createRequest<T>(executor: () => T): IDBRequest<T> {
	const request = {} as IDBRequest<T>;
	queueMicrotask(() => {
		try {
			const result = executor();
			(request as any).result = result;
			request.onsuccess?.({ target: request } as unknown as Event);
		} catch (error) {
			(request as any).error = error;
			request.onerror?.({ target: request } as unknown as Event);
		}
	});
	return request;
}

class FakeObjectStore {
	constructor(private store: Map<IDBValidKey, any>) {}

	getAll() {
		return createRequest(() => Array.from(this.store.values()));
	}

	get(key: IDBValidKey) {
		return createRequest(() => this.store.get(key));
	}

	put(value: any) {
		const id = value.id ?? crypto.randomUUID();
		this.store.set(id, value);
		return createRequest(() => value);
	}

	delete(key: IDBValidKey) {
		this.store.delete(key);
		return createRequest(() => undefined);
	}
}

class FakeDatabase {
	constructor(private context: FakeIDBContext) {}

	get objectStoreNames() {
		const ctx = this.context;
		return {
			contains: (name: string) => ctx.stores[name as StoreName] !== undefined,
			item: (index: number) => Object.keys(ctx.stores)[index] ?? null,
			get length() {
				return Object.keys(ctx.stores).length;
			},
		} as unknown as DOMStringList;
	}

	createObjectStore(name: string) {
		const storeName = name as StoreName;
		if (!this.context.stores[storeName]) {
			this.context.stores[storeName] = new Map();
		}
		return new FakeObjectStore(this.context.stores[storeName]);
	}

	transaction() {
		const transaction: {
			oncomplete?: () => void;
			objectStore: (name: StoreName) => FakeObjectStore;
		} = {
			objectStore: (name) => new FakeObjectStore(this.context.stores[name]),
		};
		setTimeout(() => transaction.oncomplete?.(), 0);
		return transaction;
	}
}

class FakeIndexedDBFactory {
	constructor(private db: FakeDatabase) {}

	open() {
		const request = {} as IDBOpenDBRequest;
		queueMicrotask(() => {
			(request as any).result = this.db as unknown as IDBDatabase;
			// @ts-ignore
			request.onupgradeneeded?.({ target: request });
			// @ts-ignore
			request.onsuccess?.({ target: request });
		});
		return request;
	}
}

let context: FakeIDBContext;

function setupIndexedDb() {
	context = {
		stores: {
			bookmarks: new Map(),
			notes: new Map(),
			sync_queue: new Map(),
		},
	};

	const factory = new FakeIndexedDBFactory(new FakeDatabase(context));
	Object.defineProperty(globalThis, "indexedDB", {
		value: factory,
		configurable: true,
	});
}

beforeEach(() => {
	setupIndexedDb();
	vi.useFakeTimers({ toFake: ["Date"] });
	vi.setSystemTime(new Date("2024-02-03T10:00:00Z"));
});

afterEach(() => {
	vi.useRealTimers();
});

describe("local storage helpers", () => {
	it("toggles sync flags via localStorage", () => {
		expect(isSyncEnabled()).toBe(false);
		enableSync();
		expect(isSyncEnabled()).toBe(true);
		disableSync();
		expect(isSyncEnabled()).toBe(false);
	});

	it("saves, updates, filters, and removes local bookmarks", async () => {
		enableSync();
		const bookmark = await saveLocalBookmark(
			{
				year: 2024,
				slug: "event",
				type: "talk",
				status: "favourited",
			},
			false,
		);

		const all = await getLocalBookmarks();
		expect(all).toHaveLength(1);

		const filtered = await getLocalBookmarks(2023);
		expect(filtered).toHaveLength(0);

		const updated = await updateLocalBookmark(bookmark.id, {
			status: "unfavourited",
		});
		expect(updated?.status).toBe("unfavourited");

		const deleted = await removeLocalBookmark(bookmark.id);
		expect(deleted).toBe(true);

		const queue = await getSyncQueue();
		const bookmarkEntry = queue.filter(
			(q) => q.type === "bookmark" && q.id === bookmark.id,
		);
		expect(bookmarkEntry).toHaveLength(1);
		expect(bookmarkEntry[0]?.action).toBe("delete");
	});

	it("retains the latest offline edit after repeated changes and a late acknowledgement", async () => {
		enableSync();
		const bookmark = await saveLocalBookmark({
			year: 2027,
			slug: "slow",
			status: "favourited",
			type: "event",
		});
		const original = (await getSyncQueue()).find(
			(item) => item.id === bookmark.id,
		);
		for (let priority = 1; priority <= 12; priority++) {
			await updateLocalBookmark(bookmark.id, { priority });
		}
		await removeFromSyncQueue(bookmark.id, original?.revision);
		expect(
			(await getSyncQueue()).find((item) => item.id === bookmark.id)?.data
				.priority,
		).toBe(12);
	});

	it("saves, updates, and removes local notes", async () => {
		enableSync();
		const note = await saveLocalNote(
			{
				year: 2024,
				slug: "event",
				note: "Remember this",
				time: 120,
			},
			false,
		);

		const notes = await getLocalNotes();
		expect(notes).toHaveLength(1);

		const updated = await updateLocalNote(note.id, {
			note: "New note",
		});
		expect(updated?.note).toBe("New note");

		const removed = await removeLocalNote(note.id);
		expect(removed).toBe(true);

		const queue = await getSyncQueue();
		const noteEntries = queue.filter(
			(q) => q.type === "note" && q.id === note.id,
		);
		expect(noteEntries).toHaveLength(1);
		expect(noteEntries[0]?.action).toBe("delete");
	});

	it("manages the sync queue", async () => {
		await addToSyncQueue({
			id: "queue-item",
			type: "bookmark",
			action: "create",
			data: {},
			timestamp: new Date().toISOString(),
		});

		const queue = await getSyncQueue();
		expect(queue.some((item) => item.id === "queue-item")).toBe(true);

		await removeFromSyncQueue("queue-item");
		const afterRemoval = await getSyncQueue();
		expect(afterRemoval.some((item) => item.id === "queue-item")).toBe(false);
	});

	it("filters out invalid notes when retrieving", async () => {
		const validNote = await saveLocalNote({
			year: 2024,
			slug: "valid-event",
			note: "Valid note",
			time: 100,
		});

		const invalidNote = {
			id: "invalid-note",
			year: null as any,
			slug: "",
			note: "",
			created_at: new Date().toISOString(),
			updated_at: new Date().toISOString(),
		};

		context.stores.notes.set(invalidNote.id, invalidNote);

		const notes = await getLocalNotes();

		expect(notes.some((n) => n.id === validNote.id)).toBe(true);
		expect(notes.some((n) => n.id === invalidNote.id)).toBe(false);
	});

	it("handles errors during invalid note cleanup gracefully", async () => {
		const consoleWarnSpy = vi
			.spyOn(console, "warn")
			.mockImplementation(() => {});

		const validNote = await saveLocalNote({
			year: 2024,
			slug: "valid-event",
			note: "Valid note",
			time: 100,
		});

		const invalidNote = {
			id: "invalid-note",
			year: null as any,
			slug: "",
			note: "",
			created_at: new Date().toISOString(),
			updated_at: new Date().toISOString(),
		};

		context.stores.notes.set(invalidNote.id, invalidNote);

		const originalDelete = context.stores.notes.delete.bind(
			context.stores.notes,
		);
		context.stores.notes.delete = vi.fn(() => {
			throw new Error("Storage quota exceeded");
		});

		const notes = await getLocalNotes();

		expect(notes.some((n) => n.id === validNote.id)).toBe(true);

		await vi.runAllTimersAsync();

		context.stores.notes.delete = originalDelete;
		consoleWarnSpy.mockRestore();
	});
});

describe("notes vault at rest", () => {
	let vaultStorage: typeof import("~/lib/localStorage");

	beforeEach(async () => {
		vaultStorage = await import("~/lib/localStorage");
	});

	it("stores ciphertext in IndexedDB and the sync queue, reads back plaintext", async () => {
		const {
			createNotesVault,
			enableSync,
			saveLocalNote: save,
			getLocalNotes: getNotes,
			getSyncQueue,
		} = vaultStorage;
		enableSync();
		const created = await createNotesVault();
		expect(created.recoveryCode).toBeTruthy();
		expect(created.wrappedForServer).toContain("rif.wrap.v1.");

		const saved = await save(
			{ year: 2024, slug: "event-1", note: "secret note text" },
			false,
		);
		expect(saved.note).toBe("secret note text");

		const rawStored = context.stores.notes.get(saved.id);
		expect(rawStored.note).toMatch(/^rif\.notes\.v1\./);
		expect(rawStored.note).not.toContain("secret note text");

		const queueItems = await getSyncQueue();
		expect(queueItems).toHaveLength(1);
		expect(queueItems[0].data.content).toMatch(/^rif\.notes\.v1\./);

		const notes = await getNotes(2024);
		expect(notes).toHaveLength(1);
		expect(notes[0].note).toBe("secret note text");
	});

	it("migrates plaintext notes saved before the vault existed", async () => {
		const { createNotesVault, getLocalNotes: getNotes } = vaultStorage;
		const legacy = {
			id: "2024_legacy-event_1",
			year: 2024,
			slug: "legacy-event",
			note: "written before encryption",
			created_at: new Date().toISOString(),
			updated_at: new Date().toISOString(),
		};
		context.stores.notes.set(legacy.id, legacy);

		await createNotesVault();

		expect(context.stores.notes.get(legacy.id)?.note).toMatch(
			/^rif\.notes\.v1\./,
		);
		const notes = await getNotes(2024);
		expect(notes.find((note) => note.id === legacy.id)?.note).toBe(
			"written before encryption",
		);
	});

	it("restores access with the recovery code after locking", async () => {
		const {
			createNotesVault,
			saveLocalNote: save,
			getLocalNotes: getNotes,
			lockNotesVault,
			importNotesVaultFromRecoveryCode,
		} = vaultStorage;
		const created = await createNotesVault();
		const saved = await save({
			year: 2025,
			slug: "event-2",
			note: "recovery check",
		});
		expect(context.stores.notes.get(saved.id)?.note).toMatch(
			/^rif\.notes\.v1\./,
		);

		lockNotesVault();
		await importNotesVaultFromRecoveryCode(
			created.recoveryCode,
			created.wrappedForServer,
			created.keyId,
		);

		const notes = await getNotes(2025);
		expect(notes.find((note) => note.id === saved.id)?.note).toBe(
			"recovery check",
		);
	});

	it("imports a vault from a transfer payload", async () => {
		const {
			createNotesVault,
			saveLocalNote: save,
			getLocalNotes: getNotes,
			lockNotesVault,
			importNotesVaultFromTransfer,
		} = vaultStorage;
		const created = await createNotesVault();
		lockNotesVault();
		await importNotesVaultFromTransfer(created.transferPayload);

		const saved = await save({
			year: 2026,
			slug: "event-3",
			note: "transfer check",
		});
		expect(context.stores.notes.get(saved.id)?.note).toMatch(
			new RegExp(`^rif\\.notes\\.v1\\.${created.keyId}\\.`),
		);
		const notes = await getNotes(2026);
		expect(notes[0]?.note).toBe("transfer check");
	});
});
