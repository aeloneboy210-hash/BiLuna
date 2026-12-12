"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  readPrescriptionAction,
  type ReadRxState,
} from "@/app/(portal)/patient/medicine/actions";
import {
  RX_HANDOFF_KEY,
  type RxHandoff,
} from "@/components/medicine/PrescriptionImport";
import { Icon } from "@/components/ui/Icon";
import type { Attachment } from "@/lib/health/attachment";
import type { Dictionary } from "@/lib/i18n/dictionaries";
export { readsPrescription } from "@/lib/medicine/prescription";

/**
 * Under a reply that explained an uploaded prescription: make medicine reminders from the same photo, which the
 * browser still holds (it was never saved). BiLuna reads it into a list and opens the Medicine page to check and save.
 */
export function RxFromChat({
  file,
  t,
  lab,
}: {
  file: Attachment;
  t: Dictionary["medicine"]["rx"];
  lab?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<
    keyof Dictionary["medicine"]["rx"]["errors"] | null
  >(null);

  async function go() {
    setBusy(true);
    setError(null);
    let res: ReadRxState;
    try {
      res = lab
        ? await fetch("/lab/medicine/rx", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ file }),
          }).then((r) => (r.ok ? r.json() : { ok: false, error: "error" }))
        : await readPrescriptionAction(file);
    } catch {
      res = { ok: false, error: "error" };
    }
    if (!res.ok) {
      setBusy(false);
      return setError(res.error);
    }
    const handoff: RxHandoff = {
      drafts: res.drafts,
      unreadable: res.unreadable,
      at: Date.now(),
    };
    try {
      window.sessionStorage.setItem(RX_HANDOFF_KEY, JSON.stringify(handoff));
    } catch {
      setBusy(false);
      return setError("error");
    }
    router.push(lab ? "/lab/medicine#rx" : "/patient/medicine#rx");
  }

  return (
    <div className="mt-2 flex flex-col gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={go}
        className="inline-flex min-h-11 items-center gap-2 self-start rounded-full bg-brand px-4 text-sm font-semibold text-on-brand hover:bg-aqua disabled:opacity-60"
      >
        <Icon name="bell" className="h-4 w-4" />
        {busy ? t.reading : t.fromChat}
      </button>
      <p className="text-xs text-muted">{t.fromChatNote}</p>
      {error ? (
        <p role="alert" className="text-xs font-semibold text-warn">
          {t.errors[error]}
        </p>
      ) : null}
    </div>
  );
}
