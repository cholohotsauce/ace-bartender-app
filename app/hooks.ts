"use client";

import { useCallback, useEffect, useState, useSyncExternalStore, type Dispatch, type SetStateAction } from "react";

// Favorites and recents live in localStorage. A tiny store outside React keeps every
// component in sync and lets the server render with an empty list.
const EMPTY: string[] = [];
const values = new Map<string, string[]>();
const listeners = new Map<string, Set<() => void>>();

function readList(key: string, known: Map<string, unknown>): string[] {
  let value = values.get(key);
  if (!value) {
    try {
      const raw = JSON.parse(localStorage.getItem(key) ?? "[]");
      value = Array.isArray(raw) ? raw.filter((n): n is string => typeof n === "string" && known.has(n)) : [];
    } catch {
      value = []; // private mode or bad data: start empty
    }
    values.set(key, value);
  }
  return value;
}

function writeList(key: string, value: string[]) {
  values.set(key, value);
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
  listeners.get(key)?.forEach((fn) => fn());
}

function subscribeList(key: string, fn: () => void) {
  if (!listeners.has(key)) listeners.set(key, new Set());
  listeners.get(key)!.add(fn);
  return () => {
    listeners.get(key)?.delete(fn);
  };
}

/** A list of drink names kept in this browser, dropping names no longer on the menu. */
export function useStoredList(key: string, known: Map<string, unknown>): [string[], Dispatch<SetStateAction<string[]>>] {
  const subscribe = useCallback((fn: () => void) => subscribeList(key, fn), [key]);
  const read = useCallback(() => readList(key, known), [key, known]);
  const list = useSyncExternalStore(subscribe, read, () => EMPTY);
  const set: Dispatch<SetStateAction<string[]>> = useCallback(
    (action) => writeList(key, typeof action === "function" ? action(readList(key, known)) : action),
    [key, known],
  );
  return [list, set];
}

/**
 * How far the on-screen keyboard covers the bottom of the page, so the search bar can sit on top of it.
 * iOS doesn't resize the page for the keyboard; it only shrinks the visual viewport.
 */
export function useKeyboardOffset(): number {
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => {
      const covered = window.innerHeight - vv.height - vv.offsetTop;
      setOffset(covered > 80 ? Math.round(covered) : 0);
    };
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    update();
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);
  return offset;
}

/** Keeps the screen on while a recipe is open, where the browser allows it. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const request = () =>
      navigator.wakeLock
        .request("screen")
        .then((l) => {
          if (cancelled) l.release();
          else lock = l;
        })
        .catch(() => {});
    request();
    // The lock drops when the app goes to the background; take it again on return.
    const onVisible = () => document.visibilityState === "visible" && request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      lock?.release().catch(() => {});
    };
  }, [active]);
}
