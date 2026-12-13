function decodeBase64(base64: string) {
	if (typeof atob === "function") {
		return atob(base64);
	}
	if (typeof Buffer !== "undefined") {
		return Buffer.from(base64, "base64").toString("binary");
	}
	throw new Error("Base64 decoding is not supported in this environment.");
}

export function bytesToBase64Url(bytes: Uint8Array<ArrayBufferLike>): string {
	if (typeof btoa === "function") {
		let binary = "";
		const chunkSize = 0x8000;
		for (let i = 0; i < bytes.length; i += chunkSize) {
			binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
		}
		return btoa(binary)
			.replace(/\+/g, "-")
			.replace(/\//g, "_")
			.replace(/=+$/, "");
	}
	if (typeof Buffer !== "undefined") {
		return Buffer.from(bytes)
			.toString("base64")
			.replace(/\+/g, "-")
			.replace(/\//g, "_")
			.replace(/=+$/, "");
	}
	throw new Error("Base64 encoding is not supported in this environment.");
}

export function base64UrlToBytes(base64Url: string): Uint8Array<ArrayBuffer> {
	return urlBase64ToUint8Array(base64Url);
}

export function urlBase64ToUint8Array(
	base64String: string,
): Uint8Array<ArrayBuffer> {
	const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
	const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");

	const rawData = decodeBase64(base64);
	const outputArray = new Uint8Array(rawData.length);

	for (let i = 0; i < rawData.length; i += 1) {
		outputArray[i] = rawData.charCodeAt(i);
	}

	return outputArray;
}
