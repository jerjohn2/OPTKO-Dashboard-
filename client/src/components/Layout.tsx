import { useEffect, useState, type ReactNode } from "react";
import { backupIsDue, isOpenPlay } from "../lib/alerts";
import { todayLocal } from "../lib/dates";
import { ROUTES, parseLocation, type RouteId } from "../routes";
import { useWorkspace } from "../state/WorkspaceContext";
import { AttackCardPage } from "../pages/AttackCardPage";
import { BoardPage } from "../pages/BoardPage";
import { CompetitorPage } from "../pages/CompetitorPage";
import { DefensePage } from "../pages/DefensePage";
import { FootprintPage } from "../pages/FootprintPage";
import { ManagerPage } from "../pages/ManagerPage";
import { TimelinePage } from "../pages/TimelinePage";
import { SettingsPage } from "../pages/SettingsPage";

export function Layout() {
  const route = useRoute();
  const { ready, storageError, data } = useWorkspace();
  const current = ROUTES.find((item) => item.id === route) ?? ROUTES[0];
  const backupDue = backupIsDue(
    data.lastBackupDate,
    todayLocal(),
    data.settings.thresholds.backupReminderDays,
  );
  const openPlays = data.plays.filter((play) => isOpenPlay(play.status)).length;

  useEffect(() => {
    document.title = `${current?.label ?? "OPTKO"} · OPTKO`;
  }, [current?.label]);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className="app-shell flex min-h-screen flex-col md:flex-row">
        <aside className="no-print flex shrink-0 flex-col border-b border-[#cddae6] bg-[#dfeef6] text-[#122033] md:sticky md:top-0 md:h-screen md:w-[252px] md:border-r md:border-b-0">
          <div className="flex items-center gap-2.5 px-3.5 pt-4 pb-2">
            <Mark />
            <div>
              <p className="text-sm font-bold tracking-tight">OPTKO</p>
              <p className="text-xs text-[#5c6e82]">Takeout workspace</p>
            </div>
          </div>
          <p className="px-3.5 pt-3 pb-1.5 text-[11px] font-bold tracking-[0.08em] text-[#6b7c90]">WORKSPACE</p>
          <nav aria-label="Primary" className="min-h-0 md:flex-1 md:overflow-auto">
            <ul className="flex gap-1 overflow-x-auto px-2 pb-3 md:block">
              {ROUTES.map((item) => {
                const selected = item.id === route;
                return (
                  <li key={item.id}>
                    <a
                      href={item.hash}
                      aria-current={selected ? "page" : undefined}
                      className={`flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-[13px] whitespace-nowrap focus-visible:outline-[#1a6eb5] ${
                        selected ? "bg-[#d4e4f2] font-semibold" : "hover:bg-[rgba(26,110,181,0.08)]"
                      }`}
                    >
                      <NavIcon id={item.id} />
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="px-3.5 pt-1 pb-4">
            {backupDue ? (
              <a className="mb-2 block rounded-lg px-2 py-1.5 text-xs font-semibold text-[#1a6eb5] hover:bg-[rgba(18,32,51,0.05)]" href="#/settings">
                Backup is due
              </a>
            ) : null}
            <div className="rounded-xl border border-[#d3e0ea] bg-white px-3 py-3">
              <p className="text-xs font-semibold text-[#334155]">Open plays</p>
              <p className="mt-0.5 text-[1.7rem] leading-none font-bold tracking-[-0.04em] text-[#0f172a]">{openPlays}</p>
              <p className="mt-1 text-[11.5px] leading-snug text-[#64748b]">Parked, won, and lost stay off the board.</p>
            </div>
          </div>
        </aside>
        <main id="main" className="min-w-0 flex-1 px-4 py-5 md:px-7 md:py-6" tabIndex={-1}>
          {storageError ? (
            <p role="alert" className="mb-6 rounded-xl border border-amber-700/30 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
              {storageError}
            </p>
          ) : null}
          {!ready || !current ? (
            <p className="text-sm text-slate-500">Opening the workspace saved in this browser…</p>
          ) : current.id === "board" ? (
            <BoardPage />
          ) : current.id === "settings" ? (
            <SettingsPage />
          ) : current.id === "footprint" ? (
            <FootprintPage />
          ) : current.id === "card" ? (
            <AttackCardPage />
          ) : current.id === "timeline" ? (
            <TimelinePage />
          ) : current.id === "competitor" ? (
            <CompetitorPage />
          ) : current.id === "defense" ? (
            <DefensePage />
          ) : (
            <ManagerPage />
          )}
        </main>
      </div>
    </>
  );
}

function Mark() {
  return (
    <svg className="h-[34px] w-[34px] shrink-0" viewBox="0 0 34 34" aria-hidden="true">
      <rect width="34" height="34" rx="8" fill="#1a6eb5" />
      <path d="M8 22.5h4.2V11.5H8v11Zm6.9 0h4.2v-7.2h-4.2v7.2Zm6.9 0H26V14.2h-4.2v8.3Z" fill="white" />
    </svg>
  );
}

function NavIcon({ id }: { id: RouteId }) {
  const common = { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.6, "aria-hidden": true };
  const paths: Record<RouteId, ReactNode> = {
    board: <path d="M2.5 3.5h4v4h-4v-4Zm7 0h4v4h-4v-4Zm-7 6h4v4h-4v-4Zm7 1.2h4M11.5 12.5h2.5" />,
    footprint: <path d="M3 3.5h10M3 8h10M3 12.5h10M5.5 2.2v11.6M10.5 2.2v11.6" />,
    card: <path d="M3 3.2h10v9.6H3V3.2Zm0 3h10M6 9.2h4" />,
    timeline: <path d="M3 8h10M5 8v2.2M8 8V5.2M11 8v3" />,
    competitor: <path d="M8 3.2 9.4 6h2.9L10 7.8l.7 2.8L8 8.9 5.3 10.6 6 7.8 3.7 6h2.9L8 3.2Z" />,
    defense: <path d="M8 2.4 12.8 4.2v3.6c0 3-2 4.8-4.8 5.8-2.8-1-4.8-2.8-4.8-5.8V4.2L8 2.4Z" />,
    manager: <path d="M3 12.5V8.2M6.5 12.5V4.5M10 12.5V6.8M13.2 12.5V3.2" />,
    settings: <path d="M8 6.1a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8ZM8 2.6v1.4M8 12v1.4M3.2 4.6l1.1.8M11.7 10.6l1.1.8M2.6 8h1.4M12 8h1.4M3.2 11.4l1.1-.8M11.7 5.4l1.1-.8" />,
  };
  return (
    <svg {...common} className="shrink-0 text-[#1a6eb5]">
      {paths[id]}
    </svg>
  );
}

function useRoute(): RouteId {
  const [route, setRoute] = useState<RouteId>(() => parseLocation(window.location.hash)?.route ?? "board");

  useEffect(() => {
    function sync() {
      const next = parseLocation(window.location.hash);
      if (!next) {
        window.history.replaceState(null, "", "#/board");
        setRoute("board");
        return;
      }
      setRoute(next.route);
    }
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  return route;
}
