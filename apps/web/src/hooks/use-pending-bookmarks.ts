import { useQuery } from "@tanstack/react-query";
import { getSyncQueue } from "~/lib/localStorage";
import { bookmarkQueryKeys } from "~/lib/query-keys";

export function usePendingBookmarks(year: number) {
	return useQuery({
		queryKey: [...bookmarkQueryKeys.local(year), "pending"],
		networkMode: "always",
		queryFn: async () => {
			const queue = await getSyncQueue();
			return new Set(
				queue
					.filter(
						(item) =>
							item.type === "bookmark" && item.id.startsWith(`${year}_`),
					)
					.map((item) => item.id),
			);
		},
		staleTime: 300000,
	}).data;
}
