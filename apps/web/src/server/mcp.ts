import {
	hostHeaderValidationResponse,
	localhostAllowedHostnames,
	localhostAllowedOrigins,
	originValidationResponse,
} from "@modelcontextprotocol/server";
import { deployment } from "@roomisfull/conference/deployment";

import { mcpHandler } from "~/server/mcp-tools";

const hostnames = [deployment.origin, ...deployment.aliases].map(
	(origin) => new URL(origin).hostname,
);
const allowedHosts = [
	...hostnames,
	...(import.meta.env.DEV ? localhostAllowedHostnames() : []),
];
const allowedOrigins = [
	...hostnames,
	...(import.meta.env.DEV ? localhostAllowedOrigins() : []),
];

export async function handleMcpRequest(
	request: Request,
): Promise<Response | undefined> {
	if (new URL(request.url).pathname !== "/mcp") {
		return;
	}
	if (!deployment.conference) {
		return new Response("No conference MCP service is configured", {
			status: 404,
			headers: { "Content-Type": "text/plain; charset=utf-8" },
		});
	}

	const rejected =
		hostHeaderValidationResponse(request, allowedHosts) ??
		originValidationResponse(request, allowedOrigins);
	return rejected ?? mcpHandler.fetch(request);
}
