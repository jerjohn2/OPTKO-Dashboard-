import { useEffect, useState } from "react";
import { backupIsDue } from "../lib/alerts";
import { todayLocal } from "../lib/dates";
import { ROUTES, parseLocation, type RouteId } from "../routes";
import { useWorkspace } from "../state/WorkspaceContext";
import { AttackCardPage } from "../pages/AttackCardPage";
import { BoardPage } from "../pages/BoardPage";
import { CompetitorPage } from "../pages/CompetitorPage";
import { DefensePage } from "../pages/DefensePage";
import { FootprintPage } from "../pages/FootprintPage";
import { PlaceholderPage } from "../pages/PlaceholderPage";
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

  useEffect(() => {
    document.title = `${current?.label ?? "OPTKO"} · OPTKO`;
  }, [current?.label]);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className="app-shell mx-auto grid min-h-screen max-w-[1440px] md:grid-cols-[15.5rem_minmax(0,1fr)]">
        <aside className="no-print bg-pine text-white md:min-h-screen">
          <div className="px-5 py-6">
            <p className="text-lg font-semibold tracking-wide">OPTKO</p>
            <p className="mt-1 text-sm text-white/80">Takeout workspace</p>
          </div>
          <nav aria-label="Primary">
            <ul className="flex gap-1 overflow-x-auto px-3 pb-4 md:block md:px-3">
              {ROUTES.map((item) => {
                const selected = item.id === route;
                return (
                  <li key={item.id}>
                    <a
                      href={item.hash}
                      aria-current={selected ? "page" : undefined}
                      className={`block whitespace-nowrap rounded-md px-3 py-2 text-sm focus-visible:outline-white ${
                        selected ? "bg-white/15 font-semibold" : "hover:bg-white/10"
                      }`}
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
          {backupDue ? (
            <p className="px-5 pb-6 text-sm text-white/90">
              <a className="underline focus-visible:outline-white" href="#/settings">
                Backup reminder
              </a>
            </p>
          ) : null}
        </aside>
        <main id="main" className="px-5 py-8 md:px-10" tabIndex={-1}>
          {storageError ? (
            <p role="alert" className="mb-6 rounded-md border border-amber-700/40 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
              {storageError}
            </p>
          ) : null}
          {!ready || !current ? (
            <p>Opening the workspace saved in this browser…</p>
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
            <PlaceholderPage route={current.id} />
          )}
        </main>
      </div>
    </>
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
