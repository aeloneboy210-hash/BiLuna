"use client";

import { useState } from "react";
import {
  finishRegisterAction,
  registerPageAction,
  startRegisterUpdateAction,
  updateAlertsAction,
} from "@/lib/dgda/actions";
import type { Dictionary } from "@/lib/i18n/dictionaries";

type T = Dictionary["official"]["admin"];
const button =
  "inline-flex min-h-11 items-center justify-center rounded-full border border-brand bg-surface px-4 text-sm font-semibold text-brand hover:bg-soft disabled:opacity-60";

/** The owner's Update buttons for the official copies. The register is fetched page by page from here, so each step is short. */
export function OfficialDataCard({
  t,
  rows,
}: {
  t: T;
  rows: { register: string; alerts: string };
}) {
  const [regMsg, setRegMsg] = useState<string | null>(null);
  const [alertMsg, setAlertMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState<"register" | "alerts" | null>(null);

  const updateRegister = async () => {
    setBusy("register");
    setRegMsg(t.keepOpen);
    try {
      const start = await startRegisterUpdateAction();
      if (!start.ok) throw new Error("start");
      for (let p = 1; p <= start.pages; p++) {
        setRegMsg(
          `${t.working.replace("{p}", String(p)).replace("{n}", String(start.pages))} — ${t.keepOpen}`,
        );
        let n: number | null = null;
        for (let attempt = 0; attempt < 3 && n === null; attempt++)
          n = await registerPageAction(p, start.started);
        if (n === null) throw new Error("page");
      }
      const total = await finishRegisterAction(
        start.started,
        start.total,
        start.updated,
      );
      if (total === "incomplete") setRegMsg(t.incomplete);
      else if (total === null) throw new Error("finish");
      else setRegMsg(t.done.replace("{n}", String(total)));
    } catch {
      setRegMsg(t.failed);
    }
    setBusy(null);
  };

  const updateAlerts = async () => {
    setBusy("alerts");
    setAlertMsg(t.workingAlerts);
    const n = await updateAlertsAction().catch(() => null);
    setAlertMsg(n === null ? t.failed : t.done.replace("{n}", String(n)));
    setBusy(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4">
        <p className="font-semibold text-ink">{t.registerRow}</p>
        <p className="text-sm text-body">{rows.register}</p>
        <button
          type="button"
          disabled={busy !== null}
          onClick={updateRegister}
          className={`${button} self-start`}
        >
          {t.updateRegister}
        </button>
        {regMsg ? (
          <p aria-live="polite" className="text-sm font-semibold text-ink">
            {regMsg}
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4">
        <p className="font-semibold text-ink">{t.alertsRow}</p>
        <p className="text-sm text-body">{rows.alerts}</p>
        <button
          type="button"
          disabled={busy !== null}
          onClick={updateAlerts}
          className={`${button} self-start`}
        >
          {t.updateAlerts}
        </button>
        {alertMsg ? (
          <p aria-live="polite" className="text-sm font-semibold text-ink">
            {alertMsg}
          </p>
        ) : null}
      </div>
    </div>
  );
}
