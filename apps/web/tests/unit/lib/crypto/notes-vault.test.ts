import { describe, expect, it } from "vitest";

import {
	createRecoveryCode,
	decodeVaultTransfer,
	decryptNoteText,
	encodeVaultTransfer,
	encryptNoteText,
	generateDeviceKey,
	generateVaultKey,
	getEncryptedNoteKeyId,
	isEncryptedNote,
	isValidWrappedVaultKey,
	normalizeRecoveryCode,
	parseEncryptedNote,
	unwrapVaultKeyWithDeviceKey,
	unwrapVaultKeyWithRecoveryCode,
	wrapVaultKeyWithDeviceKey,
	wrapVaultKeyWithRecoveryCode,
} from "~/lib/crypto/notes-vault";

describe("note envelopes", () => {
	it("round-trips plaintext including unicode", async () => {
		const { keyId, keyBytes } = generateVaultKey();
		const envelope = await encryptNoteText(
			keyBytes,
			keyId,
			"Great talk — see https://example.com 🎉",
		);
		expect(isEncryptedNote(envelope)).toBe(true);
		expect(getEncryptedNoteKeyId(envelope)).toBe(keyId);
		await expect(decryptNoteText(keyBytes, envelope)).resolves.toBe(
			"Great talk — see https://example.com 🎉",
		);
	});

	it("uses a fresh IV per note", async () => {
		const { keyId, keyBytes } = generateVaultKey();
		const first = await encryptNoteText(keyBytes, keyId, "same text");
		const second = await encryptNoteText(keyBytes, keyId, "same text");
		expect(first).not.toBe(second);
	});

	it("rejects decryption with the wrong key", async () => {
		const vault = generateVaultKey();
		const other = generateVaultKey();
		const envelope = await encryptNoteText(
			vault.keyBytes,
			vault.keyId,
			"secret",
		);
		await expect(decryptNoteText(other.keyBytes, envelope)).rejects.toThrow();
	});

	it("rejects tampered ciphertext", async () => {
		const { keyId, keyBytes } = generateVaultKey();
		const envelope = await encryptNoteText(keyBytes, keyId, "secret");
		const ciphertextStart = envelope.lastIndexOf(".") + 1;
		const index = ciphertextStart + 2;
		const tampered =
			envelope.slice(0, index) +
			(envelope[index] === "A" ? "B" : "A") +
			envelope.slice(index + 1);
		await expect(decryptNoteText(keyBytes, tampered)).rejects.toThrow();
	});

	it("does not treat plaintext or malformed values as envelopes", () => {
		expect(isEncryptedNote("just a note")).toBe(false);
		expect(parseEncryptedNote("just a note")).toBeNull();
		expect(parseEncryptedNote("rif.notes.v1.nope")).toBeNull();
		expect(getEncryptedNoteKeyId("rif.notes.v1.nope")).toBeNull();
	});
});

describe("recovery code wrapping", () => {
	it("wraps and unwraps the vault key", async () => {
		const { keyBytes } = generateVaultKey();
		const code = createRecoveryCode();
		const wrapped = await wrapVaultKeyWithRecoveryCode(keyBytes, code);
		expect(isValidWrappedVaultKey(wrapped)).toBe(true);
		await expect(
			unwrapVaultKeyWithRecoveryCode(wrapped, code),
		).resolves.toEqual(keyBytes);
	});

	it("accepts codes with different case, dashes and spaces", async () => {
		const { keyBytes } = generateVaultKey();
		const code = createRecoveryCode();
		const wrapped = await wrapVaultKeyWithRecoveryCode(keyBytes, code);
		const messy = ` ${code.toLowerCase().replaceAll("-", " ")} `;
		await expect(
			unwrapVaultKeyWithRecoveryCode(wrapped, messy),
		).resolves.toEqual(keyBytes);
	});

	it("rejects a wrong recovery code", async () => {
		const { keyBytes } = generateVaultKey();
		const wrapped = await wrapVaultKeyWithRecoveryCode(
			keyBytes,
			createRecoveryCode(),
		);
		await expect(
			unwrapVaultKeyWithRecoveryCode(wrapped, createRecoveryCode()),
		).rejects.toThrow();
	});

	it("formats codes as eight groups of four characters", () => {
		const code = createRecoveryCode();
		expect(code).toMatch(/^([0-9A-Z]{4}-){7}[0-9A-Z]{4}$/);
		expect(normalizeRecoveryCode(code)).toHaveLength(32);
	});

	it("rejects malformed recovery codes", async () => {
		const { keyBytes } = generateVaultKey();
		const wrapped = await wrapVaultKeyWithRecoveryCode(
			keyBytes,
			createRecoveryCode(),
		);
		await expect(
			unwrapVaultKeyWithRecoveryCode(wrapped, "too-short"),
		).rejects.toThrow();
	});
});

describe("transfer payloads", () => {
	it("round-trips key id and key bytes", () => {
		const { keyId, keyBytes } = generateVaultKey();
		const payload = encodeVaultTransfer(keyId, keyBytes);
		expect(decodeVaultTransfer(` ${payload} `)).toEqual({ keyId, keyBytes });
	});

	it("rejects invalid payloads", () => {
		expect(() => decodeVaultTransfer("rif.transfer.v1.bad")).toThrow();
		expect(() => decodeVaultTransfer("something else")).toThrow();
	});
});

describe("device wrapping", () => {
	it("wraps and unwraps with a device key", async () => {
		const { keyBytes } = generateVaultKey();
		const deviceKey = await generateDeviceKey();
		const wrapped = await wrapVaultKeyWithDeviceKey(deviceKey, keyBytes);
		await expect(
			unwrapVaultKeyWithDeviceKey(deviceKey, wrapped.iv, wrapped.ciphertext),
		).resolves.toEqual(keyBytes);
	});

	it("rejects unwrapping with a different device key", async () => {
		const { keyBytes } = generateVaultKey();
		const wrapped = await wrapVaultKeyWithDeviceKey(
			await generateDeviceKey(),
			keyBytes,
		);
		await expect(
			unwrapVaultKeyWithDeviceKey(
				await generateDeviceKey(),
				wrapped.iv,
				wrapped.ciphertext,
			),
		).rejects.toThrow();
	});
});
