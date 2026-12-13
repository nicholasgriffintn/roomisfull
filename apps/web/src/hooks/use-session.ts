"use client";

import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { getSession } from "~/server/functions/session";
import { sessionQueryKeys } from "~/lib/query-keys";

export function useSession() {
	const getSessionDataFromServer = useServerFn(getSession);

	return useQuery<Awaited<ReturnType<typeof getSession>>>({
		queryKey: sessionQueryKeys.auth,
		networkMode: "online",
		retry: false,
		refetchInterval: (query) =>
			query.state.status === "error" ? 30000 : false,
		refetchOnReconnect: "always",
		queryFn: async ({ signal }) => {
			const user = await getSessionDataFromServer({
				signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
			});
			return user ?? null;
		},
	});
}
