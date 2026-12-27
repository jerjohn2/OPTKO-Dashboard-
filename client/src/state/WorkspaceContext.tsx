import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Theme, WorkspaceData } from "../types";
import { createIndexedDbStore, createMemoryStore, UnreadableWorkspaceError, type WorkspaceStore } from "../lib/storage";
import { createEmptyWorkspace } from "../lib/workspace";

interface WorkspaceContextValue {
  ready: boolean;
  storageError: string | null;
  data: WorkspaceData;
  update: (recipe: (current: WorkspaceData) => WorkspaceData) => void;
  replaceAll: (next: WorkspaceData) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function storedTheme(): Theme {
  try {
    const value = localStorage.getItem("optko-theme");
    if (value === "light" || value === "dark" || value === "system") return value;
  } catch {
    /* Private mode can block storage. */
  }
  return "system";
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<WorkspaceData>(() => {
    const empty = createEmptyWorkspace();
    return { ...empty, settings: { ...empty.settings, theme: storedTheme() } };
  });
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const storeRef = useRef<WorkspaceStore>(createMemoryStore());
  const allowSave = useRef(false);

  useEffect(() => {
    const store = createIndexedDbStore();
    storeRef.current = store;
    let cancelled = false;
    store
      .load()
      .then((existing) => {
        if (cancelled) return;
        if (existing) setData(existing);
        allowSave.current = true;
        setReady(true);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof UnreadableWorkspaceError) {
          allowSave.current = false;
          setStorageError(
            `${error.message} Loading samples, importing a backup, or clearing data will replace it. Nothing has been deleted yet.`,
          );
        } else {
          storeRef.current = createMemoryStore();
          allowSave.current = true;
          const message = error instanceof Error ? error.message : "Local storage is unavailable.";
          setStorageError(`${message} You can keep working in this tab, but a reload will not bring the changes back.`);
        }
        setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready || !allowSave.current) return;
    const store = storeRef.current;
    const handle = window.setTimeout(() => {
      void store.save(data).catch((error: unknown) => {
        setStorageError(error instanceof Error ? error.message : "Could not save.");
      });
    }, 150);
    return () => window.clearTimeout(handle);
  }, [data, ready]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    function apply() {
      const theme = data.settings.theme;
      const dark = theme === "dark" || (theme === "system" && media.matches);
      document.documentElement.classList.toggle("dark", dark);
      try {
        localStorage.setItem("optko-theme", theme);
      } catch {
        /* Ignore when storage is blocked. */
      }
    }
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [data.settings.theme]);

  const update = useCallback((recipe: (current: WorkspaceData) => WorkspaceData) => {
    setData((current) => recipe(current));
  }, []);

  const replaceAll = useCallback((next: WorkspaceData) => {
    allowSave.current = true;
    setStorageError(null);
    setData(next);
  }, []);

  const value = useMemo(
    () => ({ ready, storageError, data, update, replaceAll }),
    [ready, storageError, data, update, replaceAll],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("useWorkspace must be used inside WorkspaceProvider.");
  return value;
}
