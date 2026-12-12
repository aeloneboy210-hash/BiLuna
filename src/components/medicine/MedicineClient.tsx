"use client";

import Link from "next/link";
import {
  createContext,
  useActionState,
  useContext,
  useOptimistic,
  useState,
  useTransition,
} from "react";
import {
  deleteMedicineAction,
  answerInviteAction,
  deletePurchaseAction,
  findPharmaciesAction,
  inviteHelperAction,
  recordDoseAction,
  readPrescriptionAction,
  removeHelperAction,
  restoreMedicinesAction,
  saveDraftsAction,
  searchPricesAction,
  packPricesAction,
  setUsernameAction,
  saveMedicineAction,
  savePurchaseAction,
  stopMedicineAction,
  type MedicineFormState,
  type HelperFormState,
  type PurchaseFormState,
  type ReadRxState,
  type UsernameFormState,
} from "@/app/(portal)/patient/medicine/actions";
import type { Attachment } from "@/lib/health/attachment";
import type { Draft } from "@/lib/medicine/prescription";
import type { PackPrice, PriceRow } from "@/lib/medicine/store";
import type { Pharmacy } from "@/lib/medicine/pharmacies";
import type { Restorable } from "@/lib/medicine/backup";
import { Icon } from "@/components/ui/Icon";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Alert } from "@/lib/dgda/logic";
import {
  officialCheck,
  OfficialCheckResult,
  type OfficialCheck,
} from "./Official";
import { brandsIn } from "@/lib/medicine/brands";
import {
  canQueue,
  enqueue,
  parseQueue,
  QUEUE_KEY,
} from "@/lib/medicine/offline";
import {
  authenticityCheck,
  dhakaDay,
  DOSE_STATUSES,
  PACK_CONCERNS,
  type AuthStatus,
  type DoseStatus,
  type Medicine,
} from "@/lib/medicine/logic";

type T = Dictionary["medicine"];

/** What the buttons do. Signed in: the server actions (real database). The no-sign-in demo swaps in browser-only versions. */
export type MedicineHandlers = {
  save: (prev: MedicineFormState, fd: FormData) => Promise<MedicineFormState>;
  recordDose: (
    medicineId: string,
    day: string,
    slot: string,
    status: DoseStatus,
  ) => Promise<boolean>;
  stop: (id: string, stopped: boolean) => Promise<boolean>;
  del: (id: string) => Promise<boolean>;
  savePurchase: (
    prev: PurchaseFormState,
    fd: FormData,
  ) => Promise<PurchaseFormState>;
  delPurchase: (id: string) => Promise<boolean>;
  /** Restores medicines read from a backup file; returns how many were added, or null if it failed. */
  restore: (items: Restorable[]) => Promise<number | null>;
  /** Reads a prescription photo into medicines ready to check and save. */
  readRx: (file: Attachment) => Promise<ReadRxState>;
  /** Saves the medicines the patient ticked; returns how many were saved. */
  saveDrafts: (drafts: Draft[]) => Promise<number | null>;
  /** Prices other BiLuna users recorded (at least 3 people), or null if the lookup failed. */
  prices: (q: string) => Promise<PriceRow[] | null>;
  /** Prices printed on the pack (MRP) from BiLuna's reference list, or null if the lookup failed. */
  packPrices: (q: string) => Promise<PackPrice[] | null>;
  inviteHelper: (
    prev: HelperFormState,
    fd: FormData,
  ) => Promise<HelperFormState>;
  setUsername: (
    prev: UsernameFormState,
    fd: FormData,
  ) => Promise<UsernameFormState>;
  /** Pharmacies near a position, from BiLuna's server. */
  pharmacies: (
    lat: number,
    lon: number,
    lang: "en" | "bn",
  ) => Promise<Pharmacy[] | null | "outside">;
  removeHelper: (id: string) => Promise<boolean>;
  answerInvite: (id: string, accept: boolean) => Promise<boolean>;
  /** Where "Ask BiLuna" questions open. */
  chat: string;
};
export const MedicineHandlersContext = createContext<MedicineHandlers>({
  save: saveMedicineAction,
  recordDose: recordDoseAction,
  stop: stopMedicineAction,
  del: deleteMedicineAction,
  savePurchase: savePurchaseAction,
  delPurchase: deletePurchaseAction,
  restore: restoreMedicinesAction,
  readRx: readPrescriptionAction,
  saveDrafts: saveDraftsAction,
  prices: searchPricesAction,
  packPrices: packPricesAction,
  inviteHelper: inviteHelperAction,
  setUsername: setUsernameAction,
  pharmacies: findPharmaciesAction,
  removeHelper: removeHelperAction,
  answerInvite: answerInviteAction,
  chat: "/patient",
});

export const inputClass =
  "min-h-11 w-full rounded-xl border border-field bg-surface px-3.5 text-[0.95rem] text-ink placeholder:text-muted";
const labelClass = "flex flex-col gap-1.5 text-sm font-semibold text-ink";
const smallButton =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors disabled:opacity-60";

const PATTERNS: Record<"morning" | "noon" | "night", string> = {
  morning: "08:00",
  noon: "14:00",
  night: "21:00",
};

/** Add a medicine, or edit one when `medicine` is given. The doctor's instruction is kept exactly as typed. */
export function MedicineForm({
  t,
  medicine,
  onDone,
}: {
  t: T;
  medicine?: Medicine;
  onDone?: () => void;
}) {
  const h = useContext(MedicineHandlersContext);
  const [state, formAction, saving] = useActionState<
    MedicineFormState,
    FormData
  >(
    async (prev, fd) => {
      const next = await h.save(prev, fd);
      if (next.status === "saved") onDone?.();
      return next;
    },
    { status: "idle", key: 0 },
  );
  const message =
    state.status === "saved"
      ? t.saved
      : state.status === "invalid"
        ? t.invalid
        : state.status === "limit"
          ? t.limit
          : state.status === "failed"
            ? t.saveFailed
            : null;

  return (
    <form
      key={medicine ? medicine.id : state.key}
      action={formAction}
      className="flex flex-col gap-4"
    >
      {medicine ? <input type="hidden" name="id" value={medicine.id} /> : null}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <NameAndIngredient t={t} medicine={medicine} />
        <label className={labelClass}>
          {t.fields.strength}
          <input
            name="strength"
            maxLength={40}
            defaultValue={medicine?.strength}
            placeholder={t.fields.strengthPh}
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          {t.fields.prescribedBy}
          <input
            name="prescribedBy"
            maxLength={80}
            defaultValue={medicine?.prescribedBy}
            placeholder={t.fields.prescribedByPh}
            className={inputClass}
          />
        </label>
      </div>
      <label className={labelClass}>
        {t.fields.instructions}
        <textarea
          name="instructions"
          maxLength={300}
          rows={2}
          defaultValue={medicine?.instructions}
          placeholder={t.fields.instructionsPh}
          className={`${inputClass} py-2.5`}
        />
      </label>
      <TimesField t={t} initial={medicine?.times ?? []} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          {t.fields.units}
          <input
            name="unitsPerDose"
            type="number"
            inputMode="decimal"
            min="0.25"
            max="50"
            step="0.25"
            defaultValue={medicine?.unitsPerDose ?? 1}
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          {t.fields.quantity}
          <input
            name="quantity"
            type="number"
            inputMode="decimal"
            min="0"
            max="10000"
            step="0.5"
            defaultValue={medicine?.quantity ?? ""}
            className={inputClass}
          />
          <span className="text-xs font-normal text-muted">
            {t.fields.quantityHint}
          </span>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className={`${smallButton} border-brand bg-brand px-6 text-on-brand hover:bg-aqua`}
        >
          {saving ? t.saving : t.save}
        </button>
        {onDone ? (
          <button
            type="button"
            onClick={onDone}
            className={`${smallButton} border-line bg-surface text-body hover:border-brand`}
          >
            {t.cancel}
          </button>
        ) : null}
        {message ? (
          <p
            role="status"
            className={`text-sm ${state.status === "saved" ? "text-ok" : "text-danger"}`}
          >
            {message}
          </p>
        ) : null}
      </div>
    </form>
  );
}

/** Name and active ingredient. A known Bangladeshi brand fills in its ingredient, to be checked on the pack. */
function NameAndIngredient({ t, medicine }: { t: T; medicine?: Medicine }) {
  const [ingredient, setIngredient] = useState(medicine?.ingredient ?? "");
  const [filled, setFilled] = useState(false);
  return (
    <>
      <label className={labelClass}>
        {t.fields.name}
        <input
          name="name"
          required
          maxLength={80}
          defaultValue={medicine?.name}
          placeholder={t.fields.namePh}
          onBlur={(e) => {
            const found = brandsIn(e.target.value)[0];
            if (found && !ingredient.trim()) {
              setIngredient(found.ingredient);
              setFilled(true);
            }
          }}
          className={inputClass}
        />
      </label>
      <label className={labelClass}>
        {t.fields.ingredient}
        <input
          name="ingredient"
          maxLength={80}
          value={ingredient}
          onChange={(e) => {
            setIngredient(e.target.value);
            setFilled(false);
          }}
          placeholder={t.fields.ingredientPh}
          className={inputClass}
        />
        {filled ? (
          <span className="text-xs font-normal text-brand">
            {t.fields.ingredientFilled}
          </span>
        ) : null}
      </label>
    </>
  );
}

/** Dose times: quick morning/noon/night buttons plus editable times, at most 6. */
function TimesField({ t, initial }: { t: T; initial: string[] }) {
  const [times, setTimes] = useState<string[]>(initial);
  function togglePattern(time: string) {
    setTimes((ts) =>
      ts.includes(time)
        ? ts.filter((x) => x !== time)
        : [...ts, time].sort().slice(0, 6),
    );
  }
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-semibold text-ink">
        {t.fields.times}
      </legend>
      <p className="text-xs text-muted">{t.fields.timesHint}</p>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(PATTERNS) as (keyof typeof PATTERNS)[]).map((p) => {
          const on = times.includes(PATTERNS[p]);
          return (
            <button
              key={p}
              type="button"
              aria-pressed={on}
              onClick={() => togglePattern(PATTERNS[p])}
              className={`${smallButton} ${on ? "border-brand bg-brand text-on-brand" : "border-line bg-surface text-body hover:border-brand"}`}
            >
              {t.patterns[p]} · {PATTERNS[p]}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {times.map((time, i) => (
          <span key={`${i}-${time}`} className="flex items-center gap-1">
            <input
              type="time"
              name="times"
              value={time}
              required
              aria-label={`${t.fields.times} ${i + 1}`}
              onChange={(e) =>
                setTimes((ts) =>
                  ts.map((x, j) => (j === i ? e.target.value : x)),
                )
              }
              className={`${inputClass} w-32`}
            />
            <button
              type="button"
              aria-label={t.fields.removeTime}
              onClick={() => setTimes((ts) => ts.filter((_, j) => j !== i))}
              className="flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-soft hover:text-danger"
            >
              <Icon name="trash" className="h-4 w-4" />
            </button>
          </span>
        ))}
        {times.length < 6 ? (
          <button
            type="button"
            onClick={() => setTimes((ts) => [...ts, "12:00"])}
            className={`${smallButton} border-dashed border-brand bg-surface text-brand hover:bg-soft`}
          >
            + {t.fields.addTime}
          </button>
        ) : null}
      </div>
    </fieldset>
  );
}

const STATUS_STYLE: Record<DoseStatus, string> = {
  taken: "border-ok bg-ok text-white",
  missed: "border-danger bg-danger text-white",
  skipped: "border-muted bg-muted text-white",
  later: "border-brand bg-brand text-on-brand",
};

/** Keeps a dose tap on this phone to send when back online (only for today's page). */
function queueDose(
  medicineId: string,
  day: string,
  slot: string,
  status: DoseStatus,
): boolean {
  if (!canQueue(day, dhakaDay())) return false;
  try {
    const q = enqueue(parseQueue(window.localStorage.getItem(QUEUE_KEY)), {
      medicineId,
      day,
      slot,
      status,
      at: Date.now(),
    });
    window.localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
    window.dispatchEvent(new Event("biluna-dose-queued"));
    return true;
  } catch {
    return false;
  }
}

/** The four buttons under one dose. The choice shows at once and is saved in the background. */
export function DoseButtons({
  t,
  medicineId,
  day,
  slot,
  status,
  label,
}: {
  t: T;
  medicineId: string;
  day: string;
  slot: string;
  status: DoseStatus | null;
  label: string;
}) {
  const h = useContext(MedicineHandlersContext);
  const [optimistic, setShown] = useOptimistic<DoseStatus | null>(status);
  const [failed, setFailed] = useState(false);
  // A tap made offline: kept on this phone and shown here until it is sent.
  const [queued, setQueued] = useState<DoseStatus | null>(null);
  const [, startTransition] = useTransition();
  const shown = queued ?? optimistic;

  function keepOffline(s: DoseStatus): boolean {
    const ok = queueDose(medicineId, day, slot, s);
    if (ok) setQueued(s);
    return ok;
  }

  function choose(s: DoseStatus) {
    setFailed(false);
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      if (!keepOffline(s)) setFailed(true);
      return;
    }
    startTransition(async () => {
      setShown(s);
      try {
        if (!(await h.recordDose(medicineId, day, slot, s))) setFailed(true);
        else setQueued(null);
      } catch {
        // The connection dropped while sending: keep the tap on this phone.
        if (!keepOffline(s)) setFailed(true);
      }
    });
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
        {DOSE_STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={shown === s}
            onClick={() => choose(s)}
            className={`${smallButton} min-w-[5.5rem] px-3 ${shown === s ? STATUS_STYLE[s] : "border-line bg-surface text-body hover:border-brand"}`}
          >
            {t.status[s]}
          </button>
        ))}
      </div>
      {failed ? (
        <p role="alert" className="text-xs text-danger">
          {t.saveFailed}
        </p>
      ) : null}
    </div>
  );
}

/** Edit, stop or delete one medicine. */
export function MedicineActions({
  t,
  medicine,
  askQuestion,
}: {
  t: T;
  medicine: Medicine;
  askQuestion: string;
}) {
  const h = useContext(MedicineHandlersContext);
  const askHref = `${h.chat}?q=${encodeURIComponent(askQuestion)}`;
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  const stopped = medicine.stoppedOn !== null;

  function run(confirmText: string | null, action: () => Promise<boolean>) {
    if (confirmText && !window.confirm(confirmText)) return;
    setFailed(false);
    startTransition(async () => {
      if (!(await action())) setFailed(true);
    });
  }

  if (editing)
    return (
      <MedicineForm
        t={t}
        medicine={medicine}
        onDone={() => setEditing(false)}
      />
    );

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {!stopped ? (
          <>
            <Link
              href={askHref}
              className={`${smallButton} border-brand bg-surface text-brand hover:bg-soft`}
            >
              <Icon name="chat" className="h-4 w-4" />
              {t.ask}
            </Link>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className={`${smallButton} border-line bg-surface text-body hover:border-brand`}
            >
              {t.edit}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                run(t.confirmStop, () => h.stop(medicine.id, true))
              }
              className={`${smallButton} border-line bg-surface text-body hover:border-brand`}
            >
              {t.stop}
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(null, () => h.stop(medicine.id, false))}
            className={`${smallButton} border-line bg-surface text-body hover:border-brand`}
          >
            {t.restart}
          </button>
        )}
        <button
          type="button"
          disabled={pending}
          onClick={() => run(t.confirmDelete, () => h.del(medicine.id))}
          className={`${smallButton} border-line bg-surface text-danger hover:border-danger`}
        >
          <Icon name="trash" className="h-4 w-4" />
          {t.del}
        </button>
      </div>
      {failed ? (
        <p role="alert" className="text-xs text-danger">
          {t.saveFailed}
        </p>
      ) : null}
    </div>
  );
}

const AUTH_STYLE: Record<AuthStatus, string> = {
  verified: "border-ok/40 bg-ok/10 text-ok",
  matched: "border-tint bg-tint text-brand",
  unavailable: "border-line bg-ground text-ink",
  suspicious: "border-danger/40 bg-danger/10 text-danger",
};

/** "Is my medicine genuine?" Runs in the browser; nothing typed here is sent or saved. */
export function AuthenticityCheck({
  t,
  today,
  official,
}: {
  t: T;
  today: string;
  official?: { t: Dictionary["official"]; alerts: Alert[] };
}) {
  const [result, setResult] = useState<ReturnType<
    typeof authenticityCheck
  > | null>(null);
  const [extra, setExtra] = useState<OfficialCheck | null>(null);
  const [checking, setChecking] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const get = (k: string) => String(fd.get(k) ?? "");
          const base = authenticityCheck(
            {
              regNo: get("regNo"),
              batch: get("batch"),
              expiry: get("expiry"),
              concerns: fd.getAll("concerns").map(String),
            },
            today,
          );
          setExtra(null);
          if (!official) {
            setResult(base);
            return;
          }
          setChecking(true);
          const found = await officialCheck(
            get("regNo"),
            get("packName"),
            get("batch"),
            official.alerts,
          );
          setChecking(false);
          setExtra(found);
          // A batch in a recall, or a DAR number registered for another medicine, is a reason for concern; a DAR number
          // found for this name is a data match only (never "verified").
          const concern = !!found?.recalled || !!found?.nameMismatch;
          const matched =
            !concern &&
            !!found?.darRows?.length &&
            base.status !== "suspicious";
          setResult({
            ...base,
            status: concern ? "suspicious" : matched ? "matched" : base.status,
          });
        }}
        className="flex flex-col gap-4"
      >
        {official ? (
          <label className={labelClass}>
            {official.t.dar.name}
            <input
              name="packName"
              maxLength={80}
              autoComplete="off"
              className={inputClass}
            />
          </label>
        ) : null}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className={labelClass}>
            {t.authFields.regNo}
            <input
              name="regNo"
              maxLength={40}
              autoComplete="off"
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            {t.authFields.batch}
            <input
              name="batch"
              maxLength={40}
              autoComplete="off"
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            {t.authFields.expiry}
            <input name="expiry" type="month" className={inputClass} />
          </label>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-semibold text-ink">
            {t.authFields.concerns}
          </legend>
          {PACK_CONCERNS.map((c) => (
            <label
              key={c}
              className="flex min-h-11 items-center gap-3 rounded-xl px-1 text-sm text-body"
            >
              <input
                type="checkbox"
                name="concerns"
                value={c}
                className="h-5 w-5 accent-[var(--color-brand)]"
              />
              {t.concerns[c]}
            </label>
          ))}
        </fieldset>
        <button
          type="submit"
          className={`${smallButton} self-start border-brand bg-brand px-6 text-on-brand hover:bg-aqua`}
        >
          <Icon name="search" className="h-4 w-4" />
          {checking ? official?.t.register.searching : t.check}
        </button>
      </form>
      {result ? (
        <div
          role="status"
          className={`flex flex-col gap-2 rounded-2xl border p-4 ${AUTH_STYLE[result.status]}`}
        >
          <span className="text-lg font-bold">
            {t.authStatus[result.status]}
          </span>
          <span className="text-sm text-body">
            {t.authExplain[result.status]}
          </span>
          {result.notes.length ? (
            <ul className="list-disc pl-5 text-sm text-body">
              {result.notes.map((n) => (
                <li key={n}>{t.authNotes[n]}</li>
              ))}
            </ul>
          ) : null}
          {official && extra ? (
            <OfficialCheckResult t={official.t} result={extra} />
          ) : null}
        </div>
      ) : null}
      <p className="text-sm font-semibold text-ink">{t.authNever}</p>
      <div className="flex flex-col gap-2 rounded-2xl border border-brand/30 bg-tint/40 p-4">
        <p className="text-sm font-bold text-ink">{t.dgda.title}</p>
        <p className="text-sm text-body">{t.dgda.text}</p>
        <a
          href="https://dgda.gov.bd"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-2 self-start rounded-full border border-brand bg-surface px-4 text-sm font-semibold text-brand hover:bg-soft"
        >
          {t.dgda.open} ↗
        </a>
        <p className="text-sm text-body">{t.dgda.report}</p>
      </div>
      <details className="rounded-2xl border border-line bg-surface p-4">
        <summary className="cursor-pointer text-sm font-semibold text-brand">
          {t.authStatuses}
        </summary>
        <dl className="mt-3 flex flex-col gap-2 text-sm">
          {(["verified", "matched", "unavailable", "suspicious"] as const).map(
            (s) => (
              <div key={s}>
                <dt className="font-semibold text-ink">{t.authStatus[s]}</dt>
                <dd className="text-body">{t.authExplain[s]}</dd>
              </div>
            ),
          )}
        </dl>
      </details>
    </div>
  );
}

/** Type a medicine name and pick a question; it opens in the BiLuna chat. */
export function AskMedicine({ t }: { t: T }) {
  const h = useContext(MedicineHandlersContext);
  const [name, setName] = useState("");
  const m = name.trim().slice(0, 80);
  return (
    <div className="flex flex-col gap-3">
      <label className={labelClass}>
        {t.askName}
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
          placeholder={t.fields.namePh}
          className={inputClass}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(t.askQuestions) as (keyof T["askQuestions"])[]).map(
          (k) =>
            m ? (
              <Link
                key={k}
                href={`${h.chat}?q=${encodeURIComponent(t.askQuestions[k].replaceAll("{m}", m))}`}
                className={`${smallButton} border-brand bg-surface text-brand hover:bg-soft`}
              >
                {t.askLabels[k]}
              </Link>
            ) : (
              <span
                key={k}
                aria-disabled="true"
                className={`${smallButton} cursor-not-allowed border-line bg-ground text-muted`}
              >
                {t.askLabels[k]}
              </span>
            ),
        )}
      </div>
    </div>
  );
}

export function PrintButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={`${smallButton} border-brand bg-brand px-6 text-on-brand hover:bg-aqua print:hidden`}
    >
      {label}
    </button>
  );
}

/** "Ask BiLuna if these can be taken together", opening wherever this page's chat is. */
export function AskLink({
  question,
  label,
}: {
  question: string;
  label: string;
}) {
  const h = useContext(MedicineHandlersContext);
  return (
    <Link
      href={`${h.chat}?q=${encodeURIComponent(question)}`}
      className="inline-flex min-h-11 items-center gap-2 self-start rounded-full border border-brand bg-surface px-4 text-sm font-semibold text-brand hover:bg-soft"
    >
      <Icon name="chat" className="h-4 w-4" />
      {label}
    </Link>
  );
}
