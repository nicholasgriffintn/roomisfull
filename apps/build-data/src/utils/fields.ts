import { isRecord, isWebUrl } from "@roomisfull/conference/utils/guards";

type Check = (value: unknown, path: string) => boolean;

export const isString = (value: unknown) => typeof value === "string";
export const isBoolean = (value: unknown) => typeof value === "boolean";

export function isCount(value: unknown) {
	return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

export function isDate(value: unknown) {
	return isString(value) && Number.isFinite(Date.parse(value));
}

export function isImageUrl(value: unknown) {
	return isWebUrl(value) && new URL(value).protocol === "https:";
}

export function optional(check: Check): Check {
	return (value, path) => value === undefined || check(value, path);
}

export function nullable(check: Check): Check {
	return (value, path) => value === null || check(value, path);
}

export function listOf(check: Check): Check {
	return (value, path) => {
		if (!Array.isArray(value)) {
			return false;
		}

		return value.every((item, index) => check(item, `${path}[${index}]`));
	};
}

export function recordOf(check: Check): Check {
	return (value, path) => {
		if (!isRecord(value)) {
			return false;
		}

		return Object.entries(value).every(([key, item]) =>
			check(item, `${path}.${key}`),
		);
	};
}

export function fields(checks: Record<string, Check>): Check {
	const entries = Object.entries(checks);

	return (value, path) => {
		if (!isRecord(value)) {
			return false;
		}

		for (const [key, check] of entries) {
			const field = `${path}.${key}`;

			if (!check(value[key], field)) {
				throw new Error(`Invalid normalised conference schedule at ${field}`);
			}
		}

		return true;
	};
}

export function requireReference(
	records: object,
	key: string | number,
	field: string,
) {
	if (!Object.hasOwn(records, key)) {
		throw new Error(`Unknown ${field}: ${key}`);
	}
}
