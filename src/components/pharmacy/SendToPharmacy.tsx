"use client";

import { useContext, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { taka } from "@/lib/medicine/costs";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/i18n/lang";
import {
  byArea,
  isOpen,
  MAX_ITEMS,
  parseRequestForm,
  requestTotal,
  type MyRequest,
  type PharmacyChoice,
  type SendError,
} from "@/lib/pharmacy/logic";
import { formatDhaka } from "@/lib/ui/dhaka-time";
import {
  fieldClass,
  PharmacyHandlersContext,
  primarySmall,
  secondarySmall,
} from "./handlers";

type T = Dictionary["pharmacy"]["send"];

const statusClass: Record<MyRequest["status"], string> = {
  sent: "bg-warn/15 text-warn",
  answered: "bg-tint text-brand",
  ready: "bg-brand text-on-brand",
  collected: "bg-ground text-muted",
  cancelled: "bg-ground text-muted",
  declined: "bg-danger/10 text-danger",
};

/** The patient's side: choose a pharmacy, send medicine names and amounts, see answers, cancel. */
export function SendToPharmacy({
  t,
  lang,
  pharmacies,
  medicines,
  initial,
}: {
  t: T;
  lang: Lang;
  pharmacies: PharmacyChoice[];
  /** Current medicines the patient can tick, as their label ("Napa 500 mg"). */
  medicines: { id: string; label: string }[];
  initial: MyRequest[];
}) {
  const h = useContext(PharmacyHandlersContext);
  const [list, setList] = useState(initial);
  const [extra, setExtra] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<SendError | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const groups = byArea(pharmacies);

  return (
    <div className="flex flex-col gap-5">
      {pharmacies.length === 0 ? (
        <p className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-body">
          {t.noPharmacies}
        </p>
      ) : (
        <form
          key={formKey}
          className="flex flex-col gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            setError(null);
            setCode(null);
            const parsed = parseRequestForm(
              new FormData(e.currentTarget),
              medicines,
            );
            if (!parsed.ok) {
              setError(parsed.error);
              return;
            }
            setBusy(true);
            const result = await h.send(
              parsed.pharmacy,
              parsed.items,
              parsed.note,
            );
            setBusy(false);
            if (result.ok) {
              setList(result.list);
              setCode(result.code);
              setExtra(1);
              setFormKey((k) => k + 1);
            } else setError(result.error);
          }}
        >
          <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
            {t.pharmacy}
            <select
              name="pharmacy"
              required
              defaultValue=""
              className={fieldClass}
            >
              <option value="" disabled>
                {t.choose}
              </option>
              {groups.map(([area, items]) => (
                <optgroup key={area} label={area}>
                  {items.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.address}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <span className="text-xs font-normal text-muted">{t.order}</span>
          </label>

          {medicines.length ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-semibold text-ink">
                {t.fromList}
              </legend>
              {medicines.map((m) => (
                <div
                  key={m.id}
                  className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[1fr_12rem]"
                >
                  <label className="flex items-center gap-2 text-sm text-ink">
                    <input
                      type="checkbox"
                      name="pick"
                      value={m.id}
                      className="h-5 w-5 shrink-0 accent-[var(--color-brand)]"
                    />
                    <span className="break-words">{m.label}</span>
                  </label>
                  <input
                    name={`amount-${m.id}`}
                    maxLength={40}
                    placeholder={t.amountPh}
                    aria-label={`${t.amount}: ${m.label}`}
                    className={fieldClass}
                  />
                </div>
              ))}
            </fieldset>
          ) : null}

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold text-ink">
              {t.other}
            </legend>
            {Array.from({ length: extra }, (_, n) => (
              <div
                key={n}
                className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_12rem]"
              >
                <input
                  name={`extra-name-${n}`}
                  maxLength={80}
                  placeholder={t.otherName}
                  aria-label={t.otherName}
                  className={fieldClass}
                />
                <input
                  name={`extra-amount-${n}`}
                  maxLength={40}
                  placeholder={t.amountPh}
                  aria-label={t.amount}
                  className={fieldClass}
                />
              </div>
            ))}
            {extra < MAX_ITEMS ? (
              <button
                type="button"
                onClick={() => setExtra((n) => Math.min(MAX_ITEMS, n + 1))}
                className={`${secondarySmall} self-start`}
              >
                + {t.addLine}
              </button>
            ) : null}
          </fieldset>

          <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
            {t.note}
            <input
              name="note"
              maxLength={300}
              placeholder={t.notePh}
              className={fieldClass}
            />
          </label>
          <p className="text-xs text-muted">{t.rule}</p>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={busy} className={primarySmall}>
              <Icon name="send" className="h-4 w-4" />
              {busy ? t.sending : t.send}
            </button>
            <p
              aria-live="polite"
              className={`text-sm font-semibold ${error ? "text-danger" : "text-brand"}`}
            >
              {error
                ? t.errors[error]
                : code
                  ? t.sent.replace("{code}", code)
                  : null}
            </p>
          </div>
        </form>
      )}

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-ink">{t.mine}</h3>
          <button
            type="button"
            disabled={refreshing}
            onClick={async () => {
              setRefreshing(true);
              try {
                setList(await h.refreshRequests());
              } catch {
                setFailed(true);
              }
              setRefreshing(false);
            }}
            className={secondarySmall}
          >
            {t.refresh}
          </button>
        </div>
        {failed ? (
          <p className="text-sm font-semibold text-danger">{t.actionFailed}</p>
        ) : null}
        {list.length === 0 ? (
          <p className="text-sm text-muted">{t.none}</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {list.map((r) => {
              const total = requestTotal(r.items);
              return (
                <li
                  key={r.id}
                  className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-col">
                      <span className="font-display text-base font-bold text-ink">
                        {r.pharmacy.name}
                      </span>
                      <span className="text-xs text-muted">
                        {r.pharmacy.area} · {r.pharmacy.address}
                      </span>
                      <span className="text-xs text-muted">
                        {formatDhaka(r.createdAt, lang)}
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${statusClass[r.status]}`}
                    >
                      {t.status[r.status]}
                    </span>
                  </div>
                  {isOpen(r.status) ? (
                    <div className="flex flex-wrap items-center gap-3 rounded-xl border-2 border-dashed border-brand/50 bg-tint/40 px-4 py-2">
                      <span className="text-xs font-semibold text-muted">
                        {t.code}
                      </span>
                      <span className="font-mono text-2xl font-bold tracking-[0.2em] text-brand">
                        {r.code}
                      </span>
                      <span className="text-xs text-muted">{t.codeHelp}</span>
                    </div>
                  ) : null}
                  <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
                    {r.items.map((i) => (
                      <li
                        key={i.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
                      >
                        <span className="min-w-0 break-words text-ink">
                          {i.name}{" "}
                          <span className="text-muted">· {i.amount}</span>
                        </span>
                        <span
                          className={`text-xs font-bold ${i.answer === "have" ? "text-brand" : i.answer === "no" ? "text-danger" : "text-muted"}`}
                        >
                          {i.answer === "have"
                            ? `${t.have}${i.price !== null ? ` · ${taka(i.price, lang)}` : ""}`
                            : i.answer === "no"
                              ? t.no
                              : t.waiting}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {total !== null ? (
                    <p className="text-sm font-semibold text-ink">
                      {t.total.replace("{total}", taka(total, lang))}{" "}
                      <span className="text-xs font-normal text-muted">
                        · {t.priceNote}
                      </span>
                    </p>
                  ) : null}
                  {r.note ? (
                    <p className="text-xs text-muted">“{r.note}”</p>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    {r.pharmacy.phone && isOpen(r.status) ? (
                      <a
                        href={`tel:${r.pharmacy.phone}`}
                        className={secondarySmall}
                      >
                        {t.call} {r.pharmacy.phone}
                      </a>
                    ) : null}
                    {isOpen(r.status) ? (
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.pharmacy.name}, ${r.pharmacy.address}`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={secondarySmall}
                      >
                        <Icon name="mapPin" className="h-4 w-4" />
                        {t.directions}
                      </a>
                    ) : null}
                    {isOpen(r.status) ? (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm(t.cancelConfirm)) return;
                          setFailed(false);
                          const next = await h.cancel(r.id);
                          if (next) setList(next);
                          else setFailed(true);
                        }}
                        className={secondarySmall}
                      >
                        {t.cancel}
                      </button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
