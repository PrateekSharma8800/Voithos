"use client";

/**
 * SyncManager.tsx — The quiet engine behind Phase 3 cloud sync.
 *
 * It renders nothing except one banner: when you log in for the
 * first time and this browser already has data but the cloud is
 * empty, it asks before uploading anything. Otherwise it works in
 * the background:
 *   login  -> cloud data loads (local copy backed up first)
 *   change -> debounced push to the cloud
 *   logout -> back to pure local mode, data stays on this device
 */

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/useAuth";
import { DATA_CHANGED_EVENT, loadData, saveData } from "@/lib/store";
import { hasData, loadCloudData, pushCloudData, LOCAL_BACKUP_KEY } from "@/lib/sync";
import { AppData } from "@/lib/types";

export default function SyncManager() {
  const { user } = useAuth();
  const [migration, setMigration] = useState<{ userId: string; local: AppData } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const readyForUser = useRef<string | null>(null); // user id whose cloud state is loaded
  const applyingCloud = useRef(false);
  const pushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // On login: load cloud state (or ask about migrating local data).
  useEffect(() => {
    if (!user) {
      readyForUser.current = null;
      setMigration(null);
      return;
    }
    if (readyForUser.current === user.id) return;
    let cancelled = false;
    (async () => {
      const cloud = await loadCloudData(user.id);
      if (cancelled) return;
      if (cloud === null) {
        setNotice("Cloud sync could not load your data. You are in local mode for now — nothing was changed.");
        return;
      }
      const local = loadData();
      if (!hasData(cloud) && hasData(local)) {
        // First login with existing local data: ask, never guess.
        setMigration({ userId: user.id, local });
        return;
      }
      // Cloud is the truth; keep the old local copy as a backup.
      if (hasData(local)) {
        window.localStorage.setItem(LOCAL_BACKUP_KEY, JSON.stringify(local));
      }
      applyingCloud.current = true;
      saveData(cloud);
      applyingCloud.current = false;
      readyForUser.current = user.id;
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  // After login, push every local change to the cloud (debounced).
  useEffect(() => {
    if (!user) return;
    const onChange = () => {
      if (applyingCloud.current || readyForUser.current !== user.id) return;
      if (pushTimer.current) clearTimeout(pushTimer.current);
      pushTimer.current = setTimeout(() => {
        pushCloudData(user.id, loadData(), user.email).then((ok) => {
          if (!ok) setNotice("Cloud save failed — your data is safe on this device and will retry on the next change.");
        });
      }, 1200);
    };
    window.addEventListener(DATA_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(DATA_CHANGED_EVENT, onChange);
  }, [user]);

  async function acceptMigration() {
    if (!migration) return;
    const ok = await pushCloudData(migration.userId, migration.local, user?.email);
    readyForUser.current = migration.userId;
    setMigration(null);
    setNotice(ok ? "Your data is now synced to your account." : "Upload failed — your data is still safe on this device.");
  }

  function declineMigration() {
    if (!migration) return;
    // Start fresh in the cloud, but keep the local copy as a backup.
    window.localStorage.setItem(LOCAL_BACKUP_KEY, JSON.stringify(migration.local));
    applyingCloud.current = true;
    saveData({ goals: [], tasks: [], checkins: [], settings: migration.local.settings });
    applyingCloud.current = false;
    readyForUser.current = migration.userId;
    setMigration(null);
    setNotice("Started fresh in the cloud. Your old local data is kept as a backup in this browser.");
  }

  if (!migration && !notice) return null;

  return (
    <div className="mx-auto max-w-5xl px-4 pt-4">
      <div className="flex flex-wrap items-center gap-3 rounded-3xl border border-cyan-300/25 bg-panel px-4 py-3 text-sm text-slate-200 shadow-[0_0_24px_-8px_rgba(34,211,238,0.5)]">
        {migration ? (
          <>
            <p className="min-w-0 flex-1">
              This browser already has Voithos data ({migration.local.goals.length} goal
              {migration.local.goals.length === 1 ? "" : "s"}), and your cloud account is empty.
              Upload this data to your account so it syncs across devices?
            </p>
            <button
              onClick={acceptMigration}
              className="rounded-full border border-cyan-300/40 bg-cyan-400/15 px-4 py-1.5 font-medium text-cyan-100 transition hover:bg-cyan-400/25"
            >
              Yes, upload my data
            </button>
            <button
              onClick={declineMigration}
              className="rounded-full border border-white/15 px-4 py-1.5 text-slate-300 transition hover:bg-white/5"
            >
              Start fresh
            </button>
          </>
        ) : (
          <>
            <p className="min-w-0 flex-1">{notice}</p>
            <button
              onClick={() => setNotice(null)}
              className="rounded-full border border-white/15 px-3 py-1 text-slate-300 transition hover:bg-white/5"
            >
              OK
            </button>
          </>
        )}
      </div>
    </div>
  );
}
