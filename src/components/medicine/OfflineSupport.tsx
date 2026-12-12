"use client";

import { useContext, useEffect, useState } from "react";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { dhakaDay } from "@/lib/medicine/logic";
import { parseQueue, QUEUE_KEY, type QueuedDose } from "@/lib/medicine/offline";
import { MedicineHandlersContext } from "./MedicineClient";

type T = Dictionary["medicine"]["offline"];

const readQueue = (): QueuedDose[] => {
  try {
    return parseQueue(window.localStorage.getItem(QUEUE_KEY));
  } catch {
    return [];
  }
};
const writeQueue = (q: QueuedDose[]) => {
  try {
    if (q.length) window.localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
    else window.localStorage.removeItem(QUEUE_KEY);
  } catch {
    // Storage unavailable: taps simply are not kept.
  }
};

/**
 * Turns on offline use for the real Medicine page (the helper file only keeps /patient/medicine), shows when the
 * phone is offline, and sends dose taps that waited on this phone once it is back online.
 */
export function OfflineSupport({
  t,
  pageDay,
  savedAt,
  register,
}: {
  t: T;
  pageDay: string;
  savedAt: string;
  register: boolean;
}) {
  const { recordDose } = useContext(MedicineHandlersContext);
  const [online, setOnline] = useState(true);
  const [waiting, setWaiting] = useState(0);
  const [sent, setSent] = useState(0);

  useEffect(() => {
    if (register && "serviceWorker" in navigator)
      navigator.serviceWorker.register("/medicine-sw.js").catch(() => {});

    async function flush() {
      const queue = readQueue();
      if (!queue.length || !navigator.onLine) return setWaiting(queue.length);
      const left: QueuedDose[] = [];
      let ok = 0;
      for (const q of queue) {
        try {
          if (await recordDose(q.medicineId, q.day, q.slot, q.status)) ok += 1;
          // Refused (for example too old): dropped, it cannot be saved.
        } catch {
          left.push(q);
        }
      }
      writeQueue(left);
      setWaiting(left.length);
      if (ok) setSent(ok);
    }
    const update = () => {
      setOnline(navigator.onLine);
      setWaiting(readQueue().length);
      if (navigator.onLine) void flush();
    };
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    window.addEventListener("biluna-dose-queued", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      window.removeEventListener("biluna-dose-queued", update);
    };
  }, [recordDose, register]);

  const stale = pageDay !== dhakaDay();
  if (online && !waiting && !sent) return null;
  return (
    <div
      role="status"
      className={`rounded-2xl border px-4 py-3 text-sm ${online ? "border-ok/40 bg-ok/10 text-ink" : "border-warn/40 bg-warn/10 text-ink"}`}
    >
      {!online ? (
        <p className="font-bold">{t.offline.replace("{time}", savedAt)}</p>
      ) : null}
      {!online ? (
        <p>{stale ? t.stale.replace("{date}", pageDay) : t.taps}</p>
      ) : null}
      {waiting ? (
        <p className="font-semibold">
          {t.waiting.replace("{n}", String(waiting))}
        </p>
      ) : null}
      {online && sent ? (
        <p className="font-semibold text-ok">
          ✓ {t.sent.replace("{n}", String(sent))}
        </p>
      ) : null}
    </div>
  );
}

/** For sign-out: forget the saved Medicine page and any waiting taps on this phone. */
export function clearOfflineCopy() {
  try {
    window.localStorage.removeItem(QUEUE_KEY);
  } catch {
    // Nothing to clear.
  }
  navigator.serviceWorker?.controller?.postMessage("biluna-clear");
  if ("caches" in window) void caches.delete("biluna-medicine-v1");
}
