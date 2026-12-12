"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  fieldClass,
  primarySmall,
  secondarySmall,
} from "@/components/pharmacy/handlers";
import {
  confirmTwoStepAction,
  startTwoStepAction,
  turnOffTwoStepAction,
  verifyTwoStepAction,
} from "@/lib/security/actions";
import type { Dictionary } from "@/lib/i18n/dictionaries";

type T = Dictionary["security"];

function CodeField({
  t,
  value,
  onChange,
}: {
  t: T;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-semibold">
      {t.twoStep.code}
      <input
        className={`${fieldClass} max-w-48 text-center font-display text-xl tracking-[0.3em]`}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
      />
    </label>
  );
}

/** Turn two-step sign-in on (scan, then confirm a code) or off. */
export function TwoStep({ t, on, demo }: { t: T; on: boolean; demo: boolean }) {
  const router = useRouter();
  const [setup, setSetup] = useState<{
    factorId: string;
    qr: string;
    secret: string;
  } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const w = t.twoStep;

  if (demo) return <p className="text-sm text-body">{w.demo}</p>;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-body">{w.intro}</p>
      <p className={`text-sm font-bold ${on ? "text-ok" : "text-ink"}`}>
        {on ? w.on : w.off}
      </p>
      {done ? (
        <p className="text-sm font-semibold text-ok">{w.turnedOn}</p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      {on ? (
        <>
          <button
            type="button"
            className={`${secondarySmall} self-start`}
            disabled={busy}
            onClick={async () => {
              if (!window.confirm(w.confirmOff)) return;
              setBusy(true);
              const r = await turnOffTwoStepAction().catch(() => ({
                ok: false as const,
                error: "failed" as const,
              }));
              setBusy(false);
              if (r.ok) router.refresh();
              else setError(w.failed);
            }}
          >
            {w.turnOff}
          </button>
          <p className="text-xs text-body">{w.lost}</p>
        </>
      ) : setup ? (
        <form
          className="flex flex-col gap-3 rounded-2xl border border-line bg-ground p-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError(null);
            const r = await confirmTwoStepAction(setup.factorId, code).catch(
              () => ({ ok: false as const, error: "failed" as const }),
            );
            setBusy(false);
            if (r.ok) {
              setSetup(null);
              setDone(true);
              router.refresh();
            } else setError(r.error === "wrong" ? w.wrong : w.failed);
          }}
        >
          <p className="text-sm font-semibold text-ink">{w.step1}</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- a data URL made by the auth server, not a file */}
          <img
            src={setup.qr}
            alt=""
            width={180}
            height={180}
            className="rounded-xl border border-line bg-white p-2"
          />
          <p className="text-xs text-body">
            {w.manual}{" "}
            <code className="font-mono text-sm break-all text-ink select-all">
              {setup.secret}
            </code>
          </p>
          <p className="text-sm font-semibold text-ink">{w.step2}</p>
          <CodeField t={t} value={code} onChange={setCode} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={primarySmall} disabled={busy}>
              {w.confirm}
            </button>
            <button
              type="button"
              className={secondarySmall}
              onClick={() => setSetup(null)}
            >
              {w.cancel}
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          className={`${primarySmall} self-start`}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            const r = await startTwoStepAction().catch(() => ({
              ok: false as const,
              error: "failed" as const,
            }));
            setBusy(false);
            if (r.ok) setSetup(r);
            else setError(r.error === "demo" ? w.demo : w.failed);
          }}
        >
          {w.start}
        </button>
      )}
    </div>
  );
}

/** The code asked for after the password. */
export function VerifyCode({ t, next }: { t: T; next: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        const r = await verifyTwoStepAction(code).catch(() => ({
          ok: false as const,
          error: "failed" as const,
        }));
        setBusy(false);
        if (r.ok) {
          router.replace(next);
          router.refresh();
        } else
          setError(r.error === "wrong" ? t.twoStep.wrong : t.twoStep.failed);
      }}
    >
      <CodeField t={t} value={code} onChange={setCode} />
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        className={`${primarySmall} self-start`}
        disabled={busy}
      >
        {t.verify.go}
      </button>
    </form>
  );
}
