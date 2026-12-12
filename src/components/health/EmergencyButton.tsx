"use client";

import { useRef } from "react";
import { Icon } from "@/components/ui/Icon";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { EmergencyCard } from "./EmergencyCard";

/**
 * The red Emergency button in the patient's top bar. It opens the emergency card at once: no typing and
 * no AI involved, so it works even when the chat or the model is down.
 */
export function EmergencyButton({
  label,
  t,
}: {
  label: string;
  t: Dictionary["health"]["danger"];
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        aria-haspopup="dialog"
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-danger px-4 text-sm font-bold text-surface shadow-sm hover:opacity-90"
      >
        <Icon name="alert" className="h-4 w-4" />
        {label}
      </button>
      <dialog
        ref={ref}
        aria-label={t.sosTitle}
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close();
        }}
        className="m-auto w-[calc(100%-1.5rem)] max-w-lg rounded-3xl bg-surface p-3 backdrop:bg-ink/50 sm:p-4"
      >
        <div className="flex flex-col gap-3">
          <EmergencyCard kind="sos" t={t} />
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="min-h-11 self-end rounded-full border border-line px-5 text-sm font-semibold text-body hover:bg-soft"
          >
            {t.close}
          </button>
        </div>
      </dialog>
    </>
  );
}
