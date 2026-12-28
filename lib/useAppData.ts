"use client";

/**
 * useAppData.ts — The React hook that gives pages their data.
 *
 * The job is simple:
 * 1. When a page opens, load data from localStorage.
 * 2. Whenever data changes (task ticked, new goal...), save it back.
 *
 * Every page uses this hook, so data looks the same everywhere.
 * "loaded" exists so the first render does not flash an empty screen.
 */

import { useEffect, useState } from "react";
import { AppData, EMPTY_DATA } from "./types";
import { DATA_CHANGED_EVENT, loadData, saveData } from "./store";

export function useAppData() {
  const [data, setData] = useState<AppData>(EMPTY_DATA);
  const [loaded, setLoaded] = useState(false);

  // Load data once when the page opens, then stay in sync:
  // whenever any part of the app saves (e.g. Settings renames the
  // assistant), reload so the nav/footer/pages show the new name
  // immediately, without a page refresh.
  useEffect(() => {
    setData(loadData());
    setLoaded(true);
    const reload = () => setData(loadData());
    window.addEventListener(DATA_CHANGED_EVENT, reload);
    window.addEventListener("storage", reload); // changes from other tabs
    return () => {
      window.removeEventListener(DATA_CHANGED_EVENT, reload);
      window.removeEventListener("storage", reload);
    };
  }, []);

  /**
   * The single way to change data.
   * Example: update((d) => ({ ...d, goals: [...d.goals, newGoal] }))
   */
  function update(change: (old: AppData) => AppData) {
    setData((old) => {
      const next = change(old);
      saveData(next);
      return next;
    });
  }

  return { data, update, loaded };
}
