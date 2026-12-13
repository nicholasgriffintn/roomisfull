import { createFileRoute, redirect } from "@tanstack/react-router";
import { validateRoomsSearch } from "~/lib/room-building";

export const Route = createFileRoute("/map/")({
	validateSearch: validateRoomsSearch,
	beforeLoad: ({ search }) => {
		throw redirect({ to: "/rooms", search, replace: true });
	},
});
