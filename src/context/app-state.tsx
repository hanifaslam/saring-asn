"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { Formation } from "@/types/formation";

const BOOKMARKS_KEY = "saringasn:bookmarks:v1";
const COMPARE_KEY = "saringasn:compare:v1";
const STORAGE_EVENT = "saringasn:storage";
export const MAX_COMPARE_ITEMS = 3;

export interface ToastMessage {
  id: number;
  message: string;
  tone: "default" | "success" | "warning";
}

interface AppStateContextValue {
  bookmarks: Formation[];
  compareList: Formation[];
  hydrated: boolean;
  isBookmarksOpen: boolean;
  setBookmarksOpen: (open: boolean) => void;
  isBookmarked: (id: string) => boolean;
  toggleBookmark: (formation: Formation) => void;
  removeBookmark: (id: string) => void;
  clearBookmarks: () => void;
  isInCompare: (id: string) => boolean;
  toggleCompare: (formation: Formation) => void;
  addToCompare: (formation: Formation) => boolean;
  removeFromCompare: (id: string) => void;
  clearCompare: () => void;
  replaceCompareList: (items: Formation[]) => void;
  toast: ToastMessage | null;
  showToast: (message: string, tone?: ToastMessage["tone"]) => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

const EMPTY_LIST: Formation[] = [];
const EMPTY_JSON = "[]";

function subscribeStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(STORAGE_EVENT, callback);
  };
}

function readRawStorage(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? EMPTY_JSON;
  } catch {
    return EMPTY_JSON;
  }
}

function writeStorage(key: string, items: Formation[]) {
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
    window.dispatchEvent(new Event(STORAGE_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

function parseFormationList(raw: string): Formation[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as Formation[]) : EMPTY_LIST;
  } catch {
    return EMPTY_LIST;
  }
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const rawBookmarks = useSyncExternalStore(
    subscribeStorage,
    () => readRawStorage(BOOKMARKS_KEY),
    () => EMPTY_JSON
  );

  const rawCompare = useSyncExternalStore(
    subscribeStorage,
    () => readRawStorage(COMPARE_KEY),
    () => EMPTY_JSON
  );

  const bookmarks = useMemo(
    () => parseFormationList(rawBookmarks),
    [rawBookmarks]
  );

  const compareList = useMemo(
    () => parseFormationList(rawCompare).slice(0, MAX_COMPARE_ITEMS),
    [rawCompare]
  );

  const [isBookmarksOpen, setBookmarksOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (message: string, tone: ToastMessage["tone"] = "default") => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setToast({ id: Date.now(), message, tone });
      toastTimerRef.current = setTimeout(() => {
        setToast(null);
      }, 2800);
    },
    []
  );

  const isBookmarked = useCallback(
    (id: string) => bookmarks.some((item) => item.id === id),
    [bookmarks]
  );

  const toggleBookmark = useCallback(
    (formation: Formation) => {
      const current = parseFormationList(readRawStorage(BOOKMARKS_KEY));
      const exists = current.some((item) => item.id === formation.id);
      if (exists) {
        writeStorage(
          BOOKMARKS_KEY,
          current.filter((item) => item.id !== formation.id)
        );
        showToast("Dihapus dari daftar tersimpan");
      } else {
        writeStorage(BOOKMARKS_KEY, [formation, ...current]);
        showToast("Disimpan ke daftar tersimpan", "success");
      }
    },
    [showToast]
  );

  const removeBookmark = useCallback(
    (id: string) => {
      const current = parseFormationList(readRawStorage(BOOKMARKS_KEY));
      writeStorage(
        BOOKMARKS_KEY,
        current.filter((item) => item.id !== id)
      );
      showToast("Formasi dihapus dari tersimpan");
    },
    [showToast]
  );

  const clearBookmarks = useCallback(() => {
    writeStorage(BOOKMARKS_KEY, []);
    showToast("Semua daftar tersimpan dibersihkan");
  }, [showToast]);

  const isInCompare = useCallback(
    (id: string) => compareList.some((item) => item.id === id),
    [compareList]
  );

  const toggleCompare = useCallback(
    (formation: Formation) => {
      const current = parseFormationList(readRawStorage(COMPARE_KEY)).slice(
        0,
        MAX_COMPARE_ITEMS
      );
      const exists = current.some((item) => item.id === formation.id);
      if (exists) {
        writeStorage(
          COMPARE_KEY,
          current.filter((item) => item.id !== formation.id)
        );
        showToast("Dihapus dari perbandingan");
        return;
      }
      if (current.length >= MAX_COMPARE_ITEMS) {
        showToast(
          `Maksimal ${MAX_COMPARE_ITEMS} formasi untuk dibandingkan sekaligus`,
          "warning"
        );
        return;
      }
      const next = [...current, formation];
      writeStorage(COMPARE_KEY, next);
      showToast(
        `Ditambahkan ke perbandingan (${next.length}/${MAX_COMPARE_ITEMS})`,
        "success"
      );
    },
    [showToast]
  );

  const addToCompare = useCallback(
    (formation: Formation) => {
      const current = parseFormationList(readRawStorage(COMPARE_KEY)).slice(
        0,
        MAX_COMPARE_ITEMS
      );
      if (current.some((item) => item.id === formation.id)) return true;
      if (current.length >= MAX_COMPARE_ITEMS) {
        showToast(
          `Maksimal ${MAX_COMPARE_ITEMS} formasi untuk dibandingkan`,
          "warning"
        );
        return false;
      }
      writeStorage(COMPARE_KEY, [...current, formation]);
      return true;
    },
    [showToast]
  );

  const removeFromCompare = useCallback((id: string) => {
    const current = parseFormationList(readRawStorage(COMPARE_KEY));
    writeStorage(
      COMPARE_KEY,
      current.filter((item) => item.id !== id)
    );
  }, []);

  const clearCompare = useCallback(() => {
    writeStorage(COMPARE_KEY, []);
    showToast("Daftar perbandingan dibersihkan");
  }, [showToast]);

  const replaceCompareList = useCallback((items: Formation[]) => {
    writeStorage(COMPARE_KEY, items.slice(0, MAX_COMPARE_ITEMS));
  }, []);

  const value = useMemo<AppStateContextValue>(
    () => ({
      bookmarks,
      compareList,
      hydrated,
      isBookmarksOpen,
      setBookmarksOpen,
      isBookmarked,
      toggleBookmark,
      removeBookmark,
      clearBookmarks,
      isInCompare,
      toggleCompare,
      addToCompare,
      removeFromCompare,
      clearCompare,
      replaceCompareList,
      toast,
      showToast,
    }),
    [
      bookmarks,
      compareList,
      hydrated,
      isBookmarksOpen,
      isBookmarked,
      toggleBookmark,
      removeBookmark,
      clearBookmarks,
      isInCompare,
      toggleCompare,
      addToCompare,
      removeFromCompare,
      clearCompare,
      replaceCompareList,
      toast,
      showToast,
    ]
  );

  return (
    <AppStateContext.Provider value={value}>
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-24 lg:top-18 right-3 left-3 sm:left-auto sm:right-4 z-[80] sm:max-w-sm pointer-events-none flex justify-center sm:justify-end"
        >
          <div
            className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-lg backdrop-blur-md ${
              toast.tone === "success"
                ? "border-blue-200 bg-white text-slate-800"
                : toast.tone === "warning"
                  ? "border-orange-200 bg-orange-50 text-orange-900"
                  : "border-slate-200 bg-white text-slate-700"
            }`}
          >
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                toast.tone === "success"
                  ? "bg-blue-600"
                  : toast.tone === "warning"
                    ? "bg-orange-500"
                    : "bg-slate-400"
              }`}
            />
            <span>{toast.message}</span>
          </div>
        </div>
      )}
    </AppStateContext.Provider>
  );
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error("useAppState must be used within AppStateProvider");
  }
  return ctx;
}
