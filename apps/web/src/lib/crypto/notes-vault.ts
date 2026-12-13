import { base64UrlToBytes, bytesToBase64Url } from "../base64";

export const ENCRYPTED_NOTE_PREFIX = "rif.notes.v1.";
export const MAX_NOTE_PLAINTEXT_BYTES = 256 * 1024;
export const MAX_NOTE_LENGTH = 400_000;

const WRAP_PREFIX = "rif.wrap.v1.";
const TRANSFER_PREFIX = "rif.transfer.v1.";
const VAULT_KEY_BYTES = 32;
const KEY_ID_BYTES = 8;
const IV_BYTES = 12;
const SALT_BYTES = 16;
const RECOVERY_CODE_BYTES = 20;
const PBKDF2_ITERATIONS = 600_000;
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;
const KEY_ID_PATTERN = /^[0-9a-f]{16}$/;
const BASE32_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export interface ParsedEncryptedNote {
	keyId: string;
	iv: Uint8Array<ArrayBuffer>;
	ciphertext: Uint8Array<ArrayBuffer>;
}

function toHex(bytes: Uint8Array<ArrayBuffer>): string {
	return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
		"",
	);
}

function randomBytes(length: number): Uint8Array<ArrayBuffer> {
	return crypto.getRandomValues(new Uint8Array(length));
}

async function importAesKey(
	keyBytes: Uint8Array<ArrayBuffer>,
): Promise<CryptoKey> {
	return crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, [
		"encrypt",
		"decrypt",
	]);
}

export function isValidVaultKeyId(value: string): boolean {
	return KEY_ID_PATTERN.test(value);
}

export function generateVaultKey(): {
	keyId: string;
	keyBytes: Uint8Array<ArrayBuffer>;
} {
	return {
		keyId: toHex(randomBytes(KEY_ID_BYTES)),
		keyBytes: randomBytes(VAULT_KEY_BYTES),
	};
}

export function isEncryptedNote(value: string): boolean {
	return value.startsWith(ENCRYPTED_NOTE_PREFIX);
}

export function parseEncryptedNote(value: string): ParsedEncryptedNote | null {
	if (!isEncryptedNote(value)) {
		return null;
	}
	const parts = value.slice(ENCRYPTED_NOTE_PREFIX.length).split(".");
	if (parts.length !== 3) {
		return null;
	}
	const [keyId, ivPart, ciphertextPart] = parts;
	if (
		!isValidVaultKeyId(keyId) ||
		!BASE64URL_PATTERN.test(ivPart) ||
		!BASE64URL_PATTERN.test(ciphertextPart)
	) {
		return null;
	}
	try {
		const iv = base64UrlToBytes(ivPart);
		const ciphertext = base64UrlToBytes(ciphertextPart);
		if (iv.length !== IV_BYTES || ciphertext.length === 0) {
			return null;
		}
		return { keyId, iv, ciphertext };
	} catch {
		return null;
	}
}

export function getEncryptedNoteKeyId(value: string): string | null {
	return parseEncryptedNote(value)?.keyId ?? null;
}

export async function encryptNoteText(
	keyBytes: Uint8Array<ArrayBuffer>,
	keyId: string,
	plaintext: string,
): Promise<string> {
	if (keyBytes.length !== VAULT_KEY_BYTES || !isValidVaultKeyId(keyId)) {
		throw new Error("Invalid notes encryption key");
	}
	const plaintextBytes = encoder.encode(plaintext);
	if (plaintextBytes.length > MAX_NOTE_PLAINTEXT_BYTES) {
		throw new Error("Note is too large to encrypt");
	}
	const key = await importAesKey(keyBytes);
	const iv = randomBytes(IV_BYTES);
	const ciphertext = new Uint8Array(
		await crypto.subtle.encrypt(
			{ name: "AES-GCM", iv, additionalData: encoder.encode(keyId) },
			key,
			plaintextBytes,
		),
	);
	return `${ENCRYPTED_NOTE_PREFIX}${keyId}.${bytesToBase64Url(iv)}.${bytesToBase64Url(ciphertext)}`;
}

export async function decryptNoteText(
	keyBytes: Uint8Array<ArrayBuffer>,
	envelope: string,
): Promise<string> {
	const parsed = parseEncryptedNote(envelope);
	if (!parsed || keyBytes.length !== VAULT_KEY_BYTES) {
		throw new Error("Encrypted note could not be decrypted");
	}
	const key = await importAesKey(keyBytes);
	const plaintext = await crypto.subtle.decrypt(
		{
			name: "AES-GCM",
			iv: parsed.iv,
			additionalData: encoder.encode(parsed.keyId),
		},
		key,
		parsed.ciphertext,
	);
	return decoder.decode(plaintext);
}

function bytesToBase32(bytes: Uint8Array<ArrayBuffer>): string {
	let bits = 0;
	let value = 0;
	let output = "";
	for (const byte of bytes) {
		value = (value << 8) | byte;
		bits += 8;
		while (bits >= 5) {
			output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
			bits -= 5;
		}
	}
	if (bits > 0) {
		output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
	}
	return output;
}

export function createRecoveryCode(): string {
	const encoded = bytesToBase32(randomBytes(RECOVERY_CODE_BYTES));
	const groups = encoded.match(/.{4}/g) ?? [];
	return groups.join("-");
}

export function normalizeRecoveryCode(input: string): string {
	return input.replace(/[\s-]+/g, "").toUpperCase();
}

async function deriveWrapKey(
	recoveryCode: string,
	salt: Uint8Array<ArrayBuffer>,
): Promise<CryptoKey> {
	const normalized = normalizeRecoveryCode(recoveryCode);
	if (normalized.length !== 32) {
		throw new Error("Invalid recovery code");
	}
	const material = await crypto.subtle.importKey(
		"raw",
		encoder.encode(normalized),
		"PBKDF2",
		false,
		["deriveKey"],
	);
	return crypto.subtle.deriveKey(
		{
			name: "PBKDF2",
			salt,
			iterations: PBKDF2_ITERATIONS,
			hash: "SHA-256",
		},
		material,
		{ name: "AES-GCM", length: 256 },
		false,
		["encrypt", "decrypt"],
	);
}

export async function wrapVaultKeyWithRecoveryCode(
	keyBytes: Uint8Array<ArrayBuffer>,
	recoveryCode: string,
): Promise<string> {
	if (keyBytes.length !== VAULT_KEY_BYTES) {
		throw new Error("Invalid notes encryption key");
	}
	const salt = randomBytes(SALT_BYTES);
	const key = await deriveWrapKey(recoveryCode, salt);
	const iv = randomBytes(IV_BYTES);
	const ciphertext = new Uint8Array(
		await crypto.subtle.encrypt(
			{ name: "AES-GCM", iv, additionalData: encoder.encode(WRAP_PREFIX) },
			key,
			keyBytes,
		),
	);
	return `${WRAP_PREFIX}${bytesToBase64Url(salt)}.${bytesToBase64Url(iv)}.${bytesToBase64Url(ciphertext)}`;
}

export function isValidWrappedVaultKey(value: string): boolean {
	if (!value.startsWith(WRAP_PREFIX) || value.length > 512) {
		return false;
	}
	const parts = value.slice(WRAP_PREFIX.length).split(".");
	return (
		parts.length === 3 && parts.every((part) => BASE64URL_PATTERN.test(part))
	);
}

export async function unwrapVaultKeyWithRecoveryCode(
	wrapped: string,
	recoveryCode: string,
): Promise<Uint8Array<ArrayBuffer>> {
	if (!isValidWrappedVaultKey(wrapped)) {
		throw new Error("Invalid wrapped notes key");
	}
	const [saltPart, ivPart, ciphertextPart] = wrapped
		.slice(WRAP_PREFIX.length)
		.split(".");
	const salt = base64UrlToBytes(saltPart);
	const iv = base64UrlToBytes(ivPart);
	const ciphertext = base64UrlToBytes(ciphertextPart);
	if (salt.length !== SALT_BYTES || iv.length !== IV_BYTES) {
		throw new Error("Invalid wrapped notes key");
	}
	const key = await deriveWrapKey(recoveryCode, salt);
	const keyBytes = new Uint8Array(
		await crypto.subtle.decrypt(
			{ name: "AES-GCM", iv, additionalData: encoder.encode(WRAP_PREFIX) },
			key,
			ciphertext,
		),
	);
	if (keyBytes.length !== VAULT_KEY_BYTES) {
		throw new Error("Invalid wrapped notes key");
	}
	return keyBytes;
}

export function encodeVaultTransfer(
	keyId: string,
	keyBytes: Uint8Array<ArrayBuffer>,
): string {
	if (keyBytes.length !== VAULT_KEY_BYTES || !isValidVaultKeyId(keyId)) {
		throw new Error("Invalid notes encryption key");
	}
	return `${TRANSFER_PREFIX}${keyId}.${bytesToBase64Url(keyBytes)}`;
}

export function decodeVaultTransfer(payload: string): {
	keyId: string;
	keyBytes: Uint8Array<ArrayBuffer>;
} {
	const trimmed = payload.trim();
	if (!trimmed.startsWith(TRANSFER_PREFIX)) {
		throw new Error("Invalid transfer code");
	}
	const parts = trimmed.slice(TRANSFER_PREFIX.length).split(".");
	if (parts.length !== 2) {
		throw new Error("Invalid transfer code");
	}
	const [keyId, keyPart] = parts;
	if (!isValidVaultKeyId(keyId) || !BASE64URL_PATTERN.test(keyPart)) {
		throw new Error("Invalid transfer code");
	}
	const keyBytes = base64UrlToBytes(keyPart);
	if (keyBytes.length !== VAULT_KEY_BYTES) {
		throw new Error("Invalid transfer code");
	}
	return { keyId, keyBytes };
}

export function generateDeviceKey(): Promise<CryptoKey> {
	return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, [
		"encrypt",
		"decrypt",
	]);
}

export async function wrapVaultKeyWithDeviceKey(
	deviceKey: CryptoKey,
	keyBytes: Uint8Array<ArrayBuffer>,
): Promise<{
	iv: Uint8Array<ArrayBuffer>;
	ciphertext: Uint8Array<ArrayBuffer>;
}> {
	const iv = randomBytes(IV_BYTES);
	const ciphertext = new Uint8Array(
		await crypto.subtle.encrypt(
			{ name: "AES-GCM", iv, additionalData: encoder.encode("rif.device.v1") },
			deviceKey,
			keyBytes,
		),
	);
	return { iv, ciphertext };
}

export async function unwrapVaultKeyWithDeviceKey(
	deviceKey: CryptoKey,
	iv: Uint8Array<ArrayBuffer>,
	ciphertext: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer>> {
	return new Uint8Array(
		await crypto.subtle.decrypt(
			{ name: "AES-GCM", iv, additionalData: encoder.encode("rif.device.v1") },
			deviceKey,
			ciphertext,
		),
	);
}
