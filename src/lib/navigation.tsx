import { useCallback, useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { Link, useLocation } from "wouter";

// Back navigation for the whole app, on top of the browser history wouter already uses.
//
// - Every in-app navigation is numbered in history.state (__idx), so the app knows whether the
//   previous entry is one of its own pages or whether the person arrived on this page directly.
// - useBack / BackLink go back one entry (exactly what the browser's Back button does), and fall
//   back to a safe parent page only when there is nothing of ours to go back to.
// - useHistoryState keeps a page's tab, search, filters and page number in the current history
//   entry, so going Back to a list shows it as it was left, and a fresh visit starts clean.

type Slot = { __idx?: number; __ui?: Record<string, unknown> };
const slot = (): Slot => (window.history.state && typeof window.history.state === "object" ? window.history.state : {});

// Numbers each pushed entry one higher than the one it was pushed from; replace keeps its number.
// Wrapped once; wouter's own wrapper (which announces the change to the router) still runs.
const FLAG = "__navigationPatched";
const w = window as unknown as Record<string, boolean>;
if (!w[FLAG]) {
  w[FLAG] = true;
  const { pushState, replaceState } = window.history;
  window.history.pushState = function (state: unknown, title: string, url?: string | URL | null) {
    const base = state && typeof state === "object" ? state : {};
    return pushState.call(this, { ...base, __idx: (slot().__idx ?? 0) + 1 }, title, url);
  };
  window.history.replaceState = function (state: unknown, title: string, url?: string | URL | null) {
    const base = state && typeof state === "object" ? (state as Slot) : {};
    const keep = slot();
    // Page state belongs to the page it was saved on: replacing the entry with another URL drops it.
    const samePage = url == null || new URL(String(url), window.location.href).pathname === window.location.pathname;
    return replaceState.call(this, { ...base, __idx: keep.__idx ?? 0, __ui: base.__ui ?? (samePage ? keep.__ui : undefined) }, title, url);
  };
}

// True when the previous history entry is a page of this app.
export const canGoBack = () => (slot().__idx ?? 0) > 0;

// Goes back one entry, or to `fallback` (the page's parent) when the page was opened directly.
export function useBack(fallback: string) {
  const [, navigate] = useLocation();
  return useCallback(() => {
    if (canGoBack()) window.history.back();
    else navigate(fallback, { replace: true });
  }, [fallback, navigate]);
}

// A link that behaves as Back. Without history it is an ordinary link to `fallback`.
export function BackLink({ fallback, children, className, ...rest }: { fallback: string; children: ReactNode; className?: string; "data-testid"?: string }) {
  return (
    <Link
      {...rest}
      className={className}
      href={fallback}
      // With nothing to go back to, the parent page takes this entry's place instead of piling up history.
      replace={!canGoBack()}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        if (canGoBack()) { e.preventDefault(); window.history.back(); }
      }}
    >
      {children}
    </Link>
  );
}

// useState that is remembered in the current history entry (values must be JSON-safe). Going Back
// or Forward to the entry restores it; opening the page anew starts from `initial`.
export function useHistoryState<T>(key: string, initial: T | (() => T)) {
  const fresh = () => (typeof initial === "function" ? (initial as () => T)() : initial);
  const [value, setValue] = useState<T>(() => {
    const saved = slot().__ui?.[key];
    return saved !== undefined ? (saved as T) : fresh();
  });

  useEffect(() => {
    const ui = slot().__ui || {};
    if (JSON.stringify(ui[key]) === JSON.stringify(value)) return;
    window.history.replaceState({ ...slot(), __ui: { ...ui, [key]: value } }, "");
  }, [key, value]);

  // Back/Forward between two entries of the same page keeps this component mounted.
  useEffect(() => {
    const restore = () => {
      const saved = slot().__ui?.[key];
      setValue(saved !== undefined ? (saved as T) : fresh());
    };
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return [value, setValue] as const;
}
