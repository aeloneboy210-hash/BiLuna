"use client";

import { formatDay } from "@/lib/ui/dhaka-time";
import { useContext, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { taka } from "@/lib/medicine/costs";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/i18n/lang";
import {
  parseStockForm,
  stockByPharmacy,
  type StockError,
  type StockHit,
  type StockItem,
} from "@/lib/pharmacy/logic";
import {
  fieldClass,
  PharmacyHandlersContext,
  primarySmall,
  secondarySmall,
} from "./handlers";

type P = Dictionary["pharmacy"];

/** Patients: search BiLuna pharmacies' own stock lists. Quick buttons for the patient's current medicines. */
export function StockSearch({
  t,
  lang,
  quick,
}: {
  t: P["stock"];
  lang: Lang;
  quick: string[];
}) {
  const h = useContext(PharmacyHandlersContext);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<StockHit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const run = async (query: string) => {
    setQ(query);
    if (query.replace(/[^a-z0-9]/gi, "").length < 3) return;
    setBusy(true);
    setFailed(false);
    const result = await h.searchStock(query).catch(() => null);
    setBusy(false);
    if (result === null) setFailed(true);
    else setHits(result);
  };
  const names = [...new Set(quick)].slice(0, 8);

  return (
    <div className="flex flex-col gap-3">
      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          void run(q);
        }}
      >
        <label className="flex flex-1 flex-col gap-1.5 text-sm font-semibold text-ink">
          {t.label}
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            required
            minLength={3}
            maxLength={80}
            placeholder={t.placeholder}
            className={fieldClass}
          />
        </label>
        <button type="submit" disabled={busy} className={primarySmall}>
          <Icon name="search" className="h-4 w-4" />
          {busy ? t.searching : t.search}
        </button>
      </form>
      {names.length ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted">{t.mine}</span>
          {names.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => void run(n)}
              className="min-h-9 rounded-full border border-line bg-surface px-3 font-semibold text-brand hover:border-brand"
            >
              {n}
            </button>
          ))}
        </div>
      ) : null}
      {failed ? (
        <p className="text-sm font-semibold text-danger">{t.failed}</p>
      ) : null}
      {hits ? (
        hits.length ? (
          <ul className="flex flex-col gap-3">
            {stockByPharmacy(hits).map(({ pharmacy, items }) => (
              <li
                key={pharmacy.id}
                className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4"
              >
                <div className="flex flex-col">
                  <span className="font-display font-bold text-ink">
                    {pharmacy.name}
                  </span>
                  <span className="text-xs text-muted">
                    {pharmacy.area} · {pharmacy.address}
                  </span>
                </div>
                <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
                  {items.map((i, k) => (
                    <li
                      key={k}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
                    >
                      <span className="min-w-0 break-words text-ink">
                        {i.name}
                        {i.unit ? (
                          <span className="text-muted"> · {i.unit}</span>
                        ) : null}
                      </span>
                      <span className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`font-bold ${i.inStock ? "text-brand" : "text-danger"}`}
                        >
                          {i.inStock ? t.inStock : t.out}
                        </span>
                        <span className="text-ink">
                          {i.price !== null ? taka(i.price, lang) : t.noPrice}
                        </span>
                        <span className="text-muted">
                          {t.updated.replace(
                            "{date}",
                            formatDay(i.updatedAt, lang),
                          )}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-2">
                  {pharmacy.phone ? (
                    <a
                      href={`tel:${pharmacy.phone}`}
                      className={secondarySmall}
                    >
                      {t.call} {pharmacy.phone}
                    </a>
                  ) : null}
                  <a href="#order" className={secondarySmall}>
                    {t.send}
                  </a>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">{t.none}</p>
        )
      ) : null}
      <p className="text-xs text-muted">
        {t.notOfficial} {t.order}
      </p>
    </div>
  );
}

/** A pharmacy's own stock list: add, change, mark in or out of stock, remove. */
export function StockEditor({
  t,
  lang,
  initial,
}: {
  t: P["stockDesk"];
  lang: Lang;
  initial: StockItem[];
}) {
  const h = useContext(PharmacyHandlersContext);
  const [list, setList] = useState(initial);
  const [editing, setEditing] = useState<number | null>(null);
  const [error, setError] = useState<StockError | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (id: number | null, fd: FormData) => {
    setError(null);
    const parsed = parseStockForm(fd);
    if (!parsed.ok) {
      setError(parsed.error);
      return false;
    }
    setBusy(true);
    const result = await h
      .saveStock(id, parsed.value)
      .catch(() => ({ ok: false as const, error: "failed" as const }));
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    setList(result.list);
    setEditing(null);
    return true;
  };

  const form = (item: StockItem | null) => (
    <form
      key={item?.id ?? "new"}
      className="grid grid-cols-1 gap-3 rounded-xl border border-brand/30 bg-tint/30 p-3 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const el = e.currentTarget;
        if ((await save(item?.id ?? null, new FormData(el))) && !item)
          el.reset();
      }}
    >
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink sm:col-span-2">
        {t.name}
        <input
          name="name"
          required
          minLength={2}
          maxLength={80}
          defaultValue={item?.name}
          placeholder={t.namePh}
          className={fieldClass}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
        {t.unit}
        <input
          name="unit"
          maxLength={40}
          defaultValue={item?.unit ?? ""}
          placeholder={t.unitPh}
          className={fieldClass}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
        {t.price}
        <input
          name="price"
          inputMode="decimal"
          defaultValue={item?.price ?? ""}
          className={fieldClass}
        />
      </label>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          name="inStock"
          defaultChecked={item ? item.inStock : true}
          className="h-5 w-5 accent-[var(--color-brand)]"
        />
        {t.inStock}
      </label>
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <button type="submit" disabled={busy} className={primarySmall}>
          {busy ? t.saving : item ? t.save : t.add}
        </button>
        {item ? (
          <button
            type="button"
            onClick={() => setEditing(null)}
            className={secondarySmall}
          >
            {t.cancel}
          </button>
        ) : null}
      </div>
    </form>
  );

  return (
    <div className="flex flex-col gap-3">
      {form(null)}
      {error ? (
        <p className="text-sm font-semibold text-danger">{t.errors[error]}</p>
      ) : null}
      {list.length === 0 ? (
        <p className="text-sm text-muted">{t.empty}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-surface">
          {list.map((i) =>
            editing === i.id ? (
              <li key={i.id} className="p-3">
                {form(i)}
              </li>
            ) : (
              <li
                key={i.id}
                className="flex flex-col gap-2 px-3 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 flex-col">
                  <span className="break-words font-semibold text-ink">
                    {i.name}
                    {i.unit ? (
                      <span className="font-normal text-muted">
                        {" "}
                        · {i.unit}
                      </span>
                    ) : null}
                  </span>
                  <span className="text-xs text-muted">
                    <span
                      className={
                        i.inStock
                          ? "font-bold text-brand"
                          : "font-bold text-danger"
                      }
                    >
                      {i.inStock ? t.inStock : t.out}
                    </span>
                    {i.price !== null ? ` · ${taka(i.price, lang)}` : ""} ·{" "}
                    {t.updated.replace("{date}", formatDay(i.updatedAt, lang))}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      const r = await h
                        .saveStock(i.id, {
                          name: i.name,
                          unit: i.unit,
                          price: i.price,
                          inStock: !i.inStock,
                        })
                        .catch(() => null);
                      setBusy(false);
                      if (r?.ok) setList(r.list);
                      else setError("failed");
                    }}
                    className={secondarySmall}
                  >
                    {i.inStock ? t.markOut : t.markIn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(i.id)}
                    className={secondarySmall}
                  >
                    {t.edit}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm(t.removeConfirm)) return;
                      const next = await h.deleteStock(i.id).catch(() => null);
                      if (next) setList(next);
                      else setError("failed");
                    }}
                    className={secondarySmall}
                  >
                    <Icon name="trash" className="h-4 w-4" />
                    {t.remove}
                  </button>
                </div>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}
