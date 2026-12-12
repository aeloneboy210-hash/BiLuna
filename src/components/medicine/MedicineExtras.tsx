"use client";

import {
  useActionState,
  useContext,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import type { PurchaseFormState } from "@/app/(portal)/patient/medicine/actions";
import { Icon } from "@/components/ui/Icon";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { makeBackup, newFromBackup, readBackup } from "@/lib/medicine/backup";
import { alarmCount, medicineCalendar } from "@/lib/medicine/calendar";
import { compareLists, type Comparison } from "@/lib/medicine/compare";
import type { Purchase } from "@/lib/medicine/costs";
import type { DoseLog, Medicine } from "@/lib/medicine/logic";
import type { PackPrice, PriceRow } from "@/lib/medicine/store";
import { findingKey, findingText } from "@/lib/medicine/text";
import { inputClass, MedicineHandlersContext } from "./MedicineClient";

type T = Dictionary["medicine"];

const labelClass = "flex flex-col gap-1.5 text-sm font-semibold text-ink";
const button =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors disabled:opacity-60";
const primary = `${button} border-brand bg-brand px-6 text-on-brand hover:bg-aqua`;
const secondary = `${button} border-line bg-surface text-body hover:border-brand`;

const KEY = "biluna.medicine.popups";
function readPref(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}
function writePref(on: boolean) {
  try {
    window.localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // Storage can be unavailable (private mode); the switch then lasts only while the page is open.
  }
}

/**
 * Browser pop-up reminders for today's remaining doses, only while BiLuna is open in this browser. Nothing is sent
 * to a server; the choice is remembered in this browser only.
 */
export function BrowserReminders({
  t,
  reminders,
}: {
  t: T;
  reminders: { name: string; slot: string; inMinutes: number }[];
}) {
  const [state, setState] = useState<"unsupported" | "blocked" | "off" | "on">(
    "off",
  );

  // The browser's permission is only known after the page loads in the browser, so it is read once here.
  useEffect(() => {
    const read = (): typeof state =>
      !("Notification" in window)
        ? "unsupported"
        : Notification.permission === "denied"
          ? "blocked"
          : Notification.permission === "granted" && readPref()
            ? "on"
            : "off";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one read of a browser-only value after hydration
    setState(read());
  }, []);

  useEffect(() => {
    if (state !== "on") return;
    const timers = reminders
      .filter((r) => r.inMinutes > 0 && r.inMinutes <= 24 * 60)
      .map((r) =>
        window.setTimeout(() => {
          try {
            new Notification(t.notices.popupTitle, {
              body: t.notices.popupBody
                .replace("{name}", r.name)
                .replace("{slot}", r.slot),
              tag: `${r.name}-${r.slot}`,
            });
          } catch {
            // Some phones only allow pop-ups from an installed app; the list on the page still works.
          }
        }, r.inMinutes * 60_000),
      );
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [state, reminders, t]);

  async function toggle() {
    if (state === "on") {
      writePref(false);
      return setState("off");
    }
    const permission = await Notification.requestPermission().catch(
      () => "denied" as NotificationPermission,
    );
    if (permission !== "granted")
      return setState(permission === "denied" ? "blocked" : "off");
    writePref(true);
    setState("on");
  }

  if (state === "unsupported")
    return <p className="text-xs text-muted">{t.notices.browserUnsupported}</p>;
  if (state === "blocked")
    return <p className="text-xs text-muted">{t.notices.browserBlocked}</p>;
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        aria-pressed={state === "on"}
        onClick={toggle}
        className={`${secondary} self-start`}
      >
        <Icon name="bell" className="h-4 w-4" />
        {state === "on" ? t.notices.browserOff : t.notices.browserOn}
      </button>
      <p className="text-xs text-muted">{t.notices.browserOnNote}</p>
    </div>
  );
}

/** Record a purchase. Linked to a medicine, it can also add what was bought to the supply count. */
export function PurchaseForm({
  t,
  medicines,
  today,
}: {
  t: T;
  medicines: Medicine[];
  today: string;
}) {
  const { savePurchase } = useContext(MedicineHandlersContext);
  const [state, action, saving] = useActionState<PurchaseFormState, FormData>(
    savePurchase,
    { status: "idle", key: 0 },
  );
  return (
    <PurchaseFields
      key={state.key}
      t={t}
      medicines={medicines}
      today={today}
      action={action}
      saving={saving}
      status={state.status}
    />
  );
}

function PurchaseFields({
  t,
  medicines,
  today,
  action,
  saving,
  status,
}: {
  t: T;
  medicines: Medicine[];
  today: string;
  action: (fd: FormData) => void;
  saving: boolean;
  status: PurchaseFormState["status"];
}) {
  const [medicineId, setMedicineId] = useState("");
  const [item, setItem] = useState("");
  const chosen = medicines.find((m) => m.id === medicineId);
  const c = t.costs;
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          {c.medicine}
          <select
            name="medicineId"
            value={medicineId}
            onChange={(e) => {
              setMedicineId(e.target.value);
              const m = medicines.find((x) => x.id === e.target.value);
              if (m) setItem([m.name, m.strength].filter(Boolean).join(" "));
            }}
            className={inputClass}
          >
            <option value="">{c.other}</option>
            {medicines.map((m) => (
              <option key={m.id} value={m.id}>
                {[m.name, m.strength].filter(Boolean).join(" ")}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          {c.item}
          <input
            name="item"
            required
            maxLength={80}
            value={item}
            onChange={(e) => setItem(e.target.value)}
            placeholder={c.itemPh}
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          {c.price}
          <input
            name="price"
            required
            type="number"
            inputMode="decimal"
            min="0"
            max="1000000"
            step="0.01"
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          {c.quantity}
          <input
            name="quantity"
            type="number"
            inputMode="decimal"
            min="0.5"
            max="10000"
            step="0.5"
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          {c.boughtOn}
          <input
            name="boughtOn"
            type="date"
            defaultValue={today}
            max={today}
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          {c.pharmacy}
          <input
            name="pharmacy"
            maxLength={80}
            placeholder={c.pharmacyPh}
            className={inputClass}
          />
        </label>
      </div>
      {chosen ? (
        <label className="flex min-h-11 items-center gap-3 text-sm text-body">
          <input
            type="checkbox"
            name="addToSupply"
            defaultChecked
            className="h-5 w-5 accent-[var(--color-brand)]"
          />
          {c.addToSupply}
        </label>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={saving} className={primary}>
          {saving ? t.saving : c.save}
        </button>
        {status === "saved" ? (
          <p role="status" className="text-sm text-ok">
            {c.saved}
          </p>
        ) : null}
        {status === "invalid" || status === "failed" ? (
          <p role="alert" className="text-sm text-danger">
            {status === "invalid" ? c.invalid : t.saveFailed}
          </p>
        ) : null}
      </div>
    </form>
  );
}

export function DeletePurchase({ t, id }: { t: T; id: string }) {
  const { delPurchase } = useContext(MedicineHandlersContext);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  return (
    <span className="flex items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!window.confirm(t.costs.confirmDel)) return;
          setFailed(false);
          start(async () => {
            if (!(await delPurchase(id))) setFailed(true);
          });
        }}
        aria-label={t.costs.del}
        className="flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-soft hover:text-danger"
      >
        <Icon name="trash" className="h-4 w-4" />
      </button>
      {failed ? (
        <span className="text-xs text-danger">{t.saveFailed}</span>
      ) : null}
    </span>
  );
}

/** Paste another list and line it up with the current one. Runs in the browser; nothing is saved. */
export function CompareLists({
  t,
  medicines,
  allergies,
  today,
}: {
  t: T;
  medicines: Medicine[];
  allergies: string | null;
  today: string;
}) {
  const [text, setText] = useState("");
  const [result, setResult] = useState<Comparison | null>(null);
  const c = t.compare;
  const box = "flex flex-col gap-2 rounded-2xl border p-4";
  const ing = (xs: string[]) => (xs.length ? ` · ${xs.join(" + ")}` : "");

  return (
    <div className="flex flex-col gap-4">
      <label className={labelClass}>
        {c.label}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          maxLength={4000}
          placeholder={c.placeholder}
          className={`${inputClass} py-2.5 font-mono text-sm`}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() =>
            setResult(compareLists(medicines, text, allergies, today))
          }
          className={primary}
        >
          {c.button}
        </button>
        {result ? (
          <button
            type="button"
            onClick={() => {
              setText("");
              setResult(null);
            }}
            className={secondary}
          >
            {c.clear}
          </button>
        ) : null}
      </div>
      {result ? (
        <div role="status" className="flex flex-col gap-3">
          {result.both.length +
            result.onlyTheirs.length +
            result.unknown.length ===
          0 ? (
            <p className="text-sm text-body">{c.nothing}</p>
          ) : null}
          {result.concerns.length ? (
            <div className={`${box} border-danger/30 bg-danger/5`}>
              <p className="text-sm font-bold text-danger">{c.concerns}</p>
              <ul className="list-disc pl-5 text-sm text-ink">
                {result.concerns.map((f) => (
                  <li key={findingKey(f)}>{findingText(f, t)}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {result.both.length ? (
            <div className={`${box} border-line bg-surface`}>
              <p className="text-sm font-bold text-ink">{c.both}</p>
              <ul className="flex flex-col gap-1.5 text-sm">
                {result.both.map((b) => (
                  <li key={`${b.mine}-${b.theirs}`}>
                    <span className="font-semibold text-ink">{b.mine}</span> ↔{" "}
                    {b.theirs}
                    <span className="text-muted">{ing(b.ingredients)}</span>
                    {!b.sameName ? (
                      <span className="block font-semibold text-danger">
                        {c.otherBrand}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {result.onlyTheirs.length ? (
            <div className={`${box} border-brand/30 bg-tint/40`}>
              <p className="text-sm font-bold text-ink">{c.onlyTheirs}</p>
              <ul className="flex flex-col gap-1 text-sm">
                {result.onlyTheirs.map((r) => (
                  <li key={r.name}>
                    <span className="font-semibold text-ink">{r.name}</span>
                    <span className="text-muted">
                      {ing(r.ingredients)}
                      {r.from === "brand" ? ` (${c.fromBrand})` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {result.onlyMine.length ? (
            <div className={`${box} border-line bg-ground`}>
              <p className="text-sm font-bold text-ink">{c.onlyMine}</p>
              <p className="text-xs text-body">{c.onlyMineNote}</p>
              <ul className="flex flex-col gap-1 text-sm">
                {result.onlyMine.map((r) => (
                  <li key={r.name}>
                    <span className="font-semibold text-ink">{r.name}</span>
                    <span className="text-muted">{ing(r.ingredients)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {result.unknown.length ? (
            <div className={`${box} border-warn/40 bg-warn/5`}>
              <p className="text-sm font-bold text-ink">{c.unknown}</p>
              <p className="text-xs text-body">{c.unknownNote}</p>
              <ul className="list-disc pl-5 text-sm">
                {result.unknown.map((u) => (
                  <li key={u}>{u}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="text-sm font-semibold text-ink">{c.review}</p>
        </div>
      ) : null}
    </div>
  );
}

/** Download everything as one file, or restore the medicine list from one. */
export function BackupTools({
  t,
  medicines,
  logs,
  purchases,
}: {
  t: T;
  medicines: Medicine[];
  logs: DoseLog[];
  purchases: Purchase[];
}) {
  const { restore } = useContext(MedicineHandlersContext);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const [pending, start] = useTransition();
  const file = useRef<HTMLInputElement>(null);
  const b = t.backup;

  function download() {
    const data = makeBackup(
      medicines,
      logs,
      purchases,
      new Date().toISOString(),
    );
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = `biluna-medicine-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(href), 1000);
  }

  async function onFile(f: File | undefined) {
    setMessage(null);
    if (!f) return;
    if (f.size > 2_000_000) return setMessage({ ok: false, text: b.notBackup });
    const items = readBackup(await f.text());
    if (!items) return setMessage({ ok: false, text: b.notBackup });
    const fresh = newFromBackup(medicines, items);
    if (!fresh.length) return setMessage({ ok: true, text: b.nothingNew });
    start(async () => {
      const added = await restore(fresh);
      setMessage(
        added === null || added === 0
          ? { ok: false, text: b.failed }
          : { ok: true, text: b.restored.replace("{n}", String(added)) },
      );
      if (file.current) file.current.value = "";
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        onClick={download}
        className={`${primary} self-start`}
      >
        <Icon name="book" className="h-5 w-5" />
        {b.download}
      </button>
      <div className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4">
        <label className={labelClass}>
          {b.restore}
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            disabled={pending}
            onChange={(e) => void onFile(e.target.files?.[0])}
            className="text-sm font-normal text-body file:mr-3 file:min-h-11 file:rounded-full file:border file:border-brand file:bg-surface file:px-4 file:font-semibold file:text-brand"
          />
        </label>
        <p className="text-xs text-body">{b.restoreNote}</p>
        {message ? (
          <p
            role={message.ok ? "status" : "alert"}
            className={`text-sm ${message.ok ? "text-ok" : "text-danger"}`}
          >
            {message.text}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/** Downloads a calendar file with a daily alarm for every dose time; the phone's calendar rings them. */
export function PhoneAlarms({
  t,
  medicines,
  today,
}: {
  t: T;
  medicines: Medicine[];
  today: string;
}) {
  const a = t.alarms;
  const n = alarmCount(medicines, today);
  function download() {
    const ics = medicineCalendar(medicines, today, new Date(), {
      title: (name) => a.title.replace("{name}", name),
      note: a.fileNote,
    });
    const href = URL.createObjectURL(
      new Blob([ics], { type: "text/calendar;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = href;
    link.download = "biluna-medicine-alarms.ics";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
  return (
    <div className="flex flex-col gap-1.5 rounded-2xl border border-line bg-surface p-4">
      <button
        type="button"
        disabled={n === 0}
        onClick={download}
        className={`${primary} self-start`}
      >
        <Icon name="calendar" className="h-5 w-5" />
        {a.button}
      </button>
      <p className="text-xs font-semibold text-ink">
        {n ? a.count.replace("{n}", String(n)) : a.none}
      </p>
      <p className="text-xs text-body">{a.note}</p>
    </div>
  );
}

/** What other BiLuna users paid for a medicine (at least 3 people; never who or where). */
export function PriceLookup({
  t,
  lang,
  mine,
}: {
  t: T;
  lang: "en" | "bn";
  mine: string[];
}) {
  const { prices, packPrices } = useContext(MedicineHandlersContext);
  const p = t.prices;
  const [q, setQ] = useState("");
  const [asked, setAsked] = useState("");
  const [rows, setRows] = useState<PriceRow[] | null | undefined>(undefined);
  const [packs, setPacks] = useState<PackPrice[] | null | undefined>(undefined);
  const [pending, start] = useTransition();
  const money = (n: number) =>
    `৳${n.toLocaleString(lang === "bn" ? "bn-BD" : "en-US", { maximumFractionDigits: 2 })}`;

  function look(query: string) {
    const v = query.trim();
    if (v.length < 2) return;
    setQ(v);
    setAsked(v);
    start(async () => {
      const [users, printed] = await Promise.all([
        prices(v),
        packPrices(v).catch(() => null),
      ]);
      setRows(users);
      setPacks(printed);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          look(q);
        }}
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
      >
        <label className={`${labelClass} flex-1`}>
          {p.search}
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            maxLength={80}
            placeholder={p.searchPh}
            className={inputClass}
          />
        </label>
        <button
          type="submit"
          disabled={pending || q.trim().length < 2}
          className={primary}
        >
          {pending ? p.looking : p.button}
        </button>
      </form>
      {mine.length ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-muted">{p.mine}:</span>
          {mine.slice(0, 8).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => look(m)}
              className={`${button} min-h-11 border-line bg-surface text-body hover:border-brand`}
            >
              {m}
            </button>
          ))}
        </div>
      ) : null}
      {packs !== undefined && asked ? (
        <div className="flex flex-col gap-2">
          <h4 className="text-sm font-bold text-ink">{p.packTitle}</h4>
          {packs && packs.length ? (
            <>
              <ul className="flex flex-col gap-2">
                {packs.map((r) => (
                  <li
                    key={r.name}
                    className="flex flex-wrap items-baseline justify-between gap-2 rounded-2xl border border-brand/30 bg-tint/40 p-4"
                  >
                    <span className="font-semibold text-ink">{r.name}</span>
                    <span className="font-display text-lg font-bold text-ink">
                      MRP {money(r.mrp)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-body">
                {p.packNote
                  .replace("{source}", packs[0].source)
                  .replace(
                    "{date}",
                    new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    }).format(new Date(packs[0].seenOn)),
                  )}
              </p>
            </>
          ) : (
            <p className="text-sm text-body">{p.packNone}</p>
          )}
          <h4 className="mt-1 text-sm font-bold text-ink">{p.usersTitle}</h4>
        </div>
      ) : null}
      {rows === null ? (
        <p role="alert" className="text-sm text-danger">
          {p.failed}
        </p>
      ) : rows !== undefined && asked ? (
        rows.length ? (
          <ul role="status" className="flex flex-col gap-2">
            {rows.map((r) => (
              <li
                key={r.item}
                className="flex flex-col rounded-2xl border border-line bg-surface p-4"
              >
                <span className="font-semibold text-ink capitalize">
                  {r.item}
                </span>
                <span className="text-sm text-ink">
                  {p.usually.replace("{p}", money(r.typical))}
                </span>
                <span className="text-xs text-muted">
                  {p.range
                    .replace("{low}", money(r.low))
                    .replace("{high}", money(r.high))}{" "}
                  · {p.from.replace("{n}", String(r.people))}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p role="status" className="text-sm text-body">
            {p.none}
          </p>
        )
      ) : null}
      <p className="text-xs font-semibold text-ink">{p.notVerified}</p>
      <p className="text-xs text-muted">{p.help}</p>
    </div>
  );
}
