export const ROUTES = [
  { id: "board", label: "Takeout Board", hash: "#/board" },
  { id: "footprint", label: "Footprint Grid", hash: "#/footprint" },
  { id: "card", label: "Attack Card", hash: "#/card" },
  { id: "timeline", label: "Trigger Timeline", hash: "#/timeline" },
  { id: "competitor", label: "Competitor View", hash: "#/competitor" },
  { id: "defense", label: "Defense Mode", hash: "#/defense" },
  { id: "manager", label: "Manager Summary", hash: "#/manager" },
  { id: "settings", label: "Settings", hash: "#/settings" },
] as const;

export type RouteId = (typeof ROUTES)[number]["id"];

export function routeFromHash(hash: string): RouteId | null {
  const match = ROUTES.find((route) => route.hash === hash);
  return match ? match.id : null;
}
