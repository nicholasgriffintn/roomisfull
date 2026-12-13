import { isWebUrl } from "@roomisfull/conference/utils/guards";

export interface MarkdownPart {
	text: string;
	offset: number;
	style?: "bold" | "italic" | "code";
	href?: string;
}

const link = /\[([^\]\n]{1,500})\]\(([^\s()]{1,2048})\)/;
const automaticLink = /<(https?:\/\/[^\s<>]{1,2048})>/;
const inlineCode = /`([^`\n]+)`/;
const strong = /\*\*([^*\n]+)\*\*/;
const emphasis = /\*([^*\n]+)\*/;

const tokens = new RegExp(
	[link, automaticLink, inlineCode, strong, emphasis]
		.map((pattern) => pattern.source)
		.join("|"),
	"gi",
);

export function inlineMarkdown(text: string) {
	const parts: MarkdownPart[] = [];
	let position = 0;

	for (const match of text.matchAll(tokens)) {
		const [source, label, target, autoLink, code, bold, italic] = match;
		const offset = match.index;

		if (position < offset) {
			parts.push({ text: text.slice(position, offset), offset: position });
		}

		const url = target ?? autoLink;

		if (url) {
			parts.push({
				text: label ?? autoLink,
				offset,
				href: isWebUrl(url) ? url : undefined,
			});
		} else if (code) {
			parts.push({ text: code, offset, style: "code" });
		} else if (bold) {
			parts.push({ text: bold, offset, style: "bold" });
		} else {
			parts.push({ text: italic, offset, style: "italic" });
		}

		position = offset + source.length;
	}

	if (position < text.length) {
		parts.push({ text: text.slice(position), offset: position });
	}

	return parts;
}

interface Block {
	kind: "paragraph" | "heading" | "ul" | "ol" | "code";
	lines: { text: string; number: number }[];
	line: number;
}

function blockKind(marker?: string): Block["kind"] {
	if (!marker) {
		return "paragraph";
	}

	if (marker.startsWith("#")) {
		return "heading";
	}

	return marker.endsWith(".") ? "ol" : "ul";
}

export function markdownBlocks(text: string) {
	const blocks: Block[] = [];
	let current: Block | undefined;

	for (const [line, content] of text.split(/\r?\n/).entries()) {
		const trimmed = content.trim();

		if (trimmed.startsWith("```")) {
			if (current?.kind === "code") {
				current = undefined;
			} else {
				current = { kind: "code", lines: [], line };
				blocks.push(current);
			}

			continue;
		}

		if (current?.kind === "code") {
			current.lines.push({ text: content, number: line });
			continue;
		}

		if (!trimmed) {
			current = undefined;
			continue;
		}

		const prefix = /^(#{1,6}|[-+*]|\d+\.)\s+/.exec(trimmed);
		const kind = blockKind(prefix?.[1]);

		if (current?.kind !== kind || kind === "heading") {
			current = { kind, lines: [], line };
			blocks.push(current);
		}

		current.lines.push({
			text: trimmed.slice(prefix?.[0].length ?? 0),
			number: line,
		});
	}

	return blocks;
}
