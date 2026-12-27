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

export interface AppLocation {
  route: RouteId;
  playId: string | null;
}

export function parseLocation(hash: string): AppLocation | null {
  const body = hash.replace(/^#\/?/, "");
  if (body === "") return { route: "board", playId: null };
  const [name, extra] = body.split("/");
  const route = ROUTES.find((item) => item.id === name);
  if (!route || !name) return null;
  return { route: route.id, playId: route.id === "card" && extra ? decodeURIComponent(extra) : null };
}

export function routeFromHash(hash: string): RouteId | null {
  return parseLocation(hash)?.route ?? null;
}
