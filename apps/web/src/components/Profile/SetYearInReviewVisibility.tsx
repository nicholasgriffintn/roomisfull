import { Switch } from "~/components/ui/switch";
import { Label } from "~/components/ui/label";
import { useUserSettings } from "~/hooks/use-user-settings";

type SetYearInReviewVisibilityProps = {
	userId: string;
	yearInReviewVisibility: string;
};

export function SetYearInReviewVisibility({
	userId,
	yearInReviewVisibility,
}: SetYearInReviewVisibilityProps) {
	const { setYearInReviewVisibility } = useUserSettings({ userId });

	const handleVisibilityChange = (checked: boolean) => {
		setYearInReviewVisibility({
			visibility: checked ? "public" : "private",
		});
	};

	return (
		<div className="flex items-center justify-between py-4">
			<div className="space-y-0.5">
				<Label htmlFor="year-in-review-visibility">
					Year in Review Visibility
				</Label>
				<p className="text-sm text-muted-foreground">
					Show your year in review on your public profile
				</p>
			</div>
			<Switch
				id="year-in-review-visibility"
				checked={yearInReviewVisibility === "public"}
				onCheckedChange={handleVisibilityChange}
			/>
		</div>
	);
}
