import { Fragment } from "react";
import { inlineMarkdown, markdownBlocks } from "~/utils/markdown";
import { sanitiseString } from "~/utils/sanitise";

function InlineText({ text }: { text: string }) {
	return inlineMarkdown(text).map((part) => {
		if (part.href) {
			return (
				<a
					key={part.offset}
					href={part.href}
					className="underline"
					target="_blank"
					rel="noopener noreferrer"
				>
					{part.text}
				</a>
			);
		}

		if (part.style === "code") {
			return <code key={part.offset}>{part.text}</code>;
		}

		if (part.style === "bold") {
			return <strong key={part.offset}>{part.text}</strong>;
		}

		if (part.style === "italic") {
			return <em key={part.offset}>{part.text}</em>;
		}

		return <Fragment key={part.offset}>{part.text}</Fragment>;
	});
}

export function ScheduleText({
	text,
	markdown,
}: {
	text: string;
	markdown: boolean;
}) {
	if (!markdown) {
		return sanitiseString(text);
	}

	return (
		<div className="space-y-3 break-words">
			{markdownBlocks(text).map(({ kind, lines, line }) => {
				if (kind === "code") {
					return (
						<pre className="overflow-x-auto" key={line}>
							<code>{lines.map((item) => item.text).join("\n")}</code>
						</pre>
					);
				}

				if (kind === "ul" || kind === "ol") {
					const List = kind;

					return (
						<List
							key={line}
							className={kind === "ul" ? "list-disc pl-6" : "list-decimal pl-6"}
						>
							{lines.map((item) => (
								<li key={item.number}>
									<InlineText text={item.text} />
								</li>
							))}
						</List>
					);
				}

				const Tag = kind === "heading" ? "h3" : "p";

				return (
					<Tag key={line}>
						<InlineText text={lines.map((item) => item.text).join(" ")} />
					</Tag>
				);
			})}
		</div>
	);
}
