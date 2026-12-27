import type { RouteId } from "../routes";
import { ROUTES } from "../routes";
import { useWorkspace } from "../state/WorkspaceContext";

const COPY: Record<Exclude<RouteId, "settings">, { lead: string; next: string }> = {
  board: {
    lead: "The takeout board will group open plays into Attack Now, Develop, and Plant the Flag, and it will mark stalled plays.",
    next: "Next, open Settings and load the fictional sample accounts, or set the score cutoffs you want to keep. This board is not built yet. The app will not change the vulnerability, access, or prize numbers you enter.",
  },
  footprint: {
    lead: "The footprint grid will show each account’s technology areas, who holds them, and whether that intel is stale.",
    next: "Next, use Settings to load samples or keep your vendor list current. Footprint rows are stored with your other data. This grid is not built yet.",
  },
  card: {
    lead: "An attack card will open one play: the score, the cost of staying put, the challenger insight, why we might lose, MEDDPICC, and the next move.",
    next: "Next, the rules for moving a play to Active are already in the app. The card page itself is not built yet.",
  },
  timeline: {
    lead: "The timeline will list triggers and contract end dates, and highlight anything inside your trigger window.",
    next: "Next, set that window in Settings if the default of 120 days is not the one you want. The timeline is not built yet.",
  },
  competitor: {
    lead: "The competitor view will show notes on who else is in an account and when that note was last checked.",
    next: "Next, competitor notes are stored with your data, including a last-verified date. This view is not built yet.",
  },
  defense: {
    lead: "Defense mode will show where we already hold a position and what is worth protecting.",
    next: "Next, Defense Mode will use the Cisco name in your vendor list to show where that footprint is held. This view is not built yet, and no logo is shown.",
  },
  manager: {
    lead: "The manager summary will roll up bands, stalled plays, and upcoming triggers.",
    next: "Next, nothing on this page is sent anywhere. Data stays in this browser. The summary is not built yet.",
  },
};

export function PlaceholderPage({ route }: { route: Exclude<RouteId, "settings"> }) {
  const { data } = useWorkspace();
  const title = ROUTES.find((item) => item.id === route)?.label ?? "OPTKO";
  const copy = COPY[route];

  return (
    <article className="max-w-2xl">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-4 text-base leading-7">{copy.lead}</p>
      <p className="mt-3 text-base leading-7">{copy.next}</p>
      <p className="mt-6 text-sm leading-6 text-stone-700 dark:text-stone-300">
        Saved in this browser: {data.accounts.length} accounts, {data.plays.length} plays,{" "}
        {data.positions.length} footprint rows.
      </p>
      <p className="mt-4">
        <a
          href="#/settings"
          className="inline-flex rounded-md bg-pine px-3 py-2 text-sm font-semibold text-white"
        >
          Go to Settings
        </a>
      </p>
    </article>
  );
}
