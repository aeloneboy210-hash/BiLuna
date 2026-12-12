"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { dgdaDarAction, dgdaSearchAction } from "@/lib/dgda/actions";
import {
  batchListed,
  dgdaKey,
  uniqueRows,
  type Alert,
  type AlertMatch,
  type RegisterRow,
  type RegisterStatus,
} from "@/lib/dgda/logic";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/i18n/lang";
import { formatDay } from "@/lib/ui/dhaka-time";

type O = Dictionary["official"];
const input =
  "min-h-11 w-full rounded-xl border border-field bg-surface px-3.5 text-[0.95rem] text-ink placeholder:text-muted";
const button =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-brand bg-brand px-5 text-sm font-semibold text-on-brand hover:bg-aqua disabled:opacity-60";

const describe = (
  r: Pick<RegisterRow, "generic" | "form" | "company" | "dar">,
) =>
  [r.generic, r.form, r.company, r.dar ? `DAR ${r.dar}` : null]
    .filter(Boolean)
    .join(" · ");

/** Under each medicine on the list: what the DGDA register copy says about its name. */
export function RegisterBadge({
  t,
  status,
  lang,
}: {
  t: O["register"];
  status: RegisterStatus | undefined;
  lang: Lang;
}) {
  if (!status || status.kind === "skip") return null;
  if (status.kind === "found") {
    return (
      <div className="flex flex-col gap-0.5 rounded-xl border border-brand/30 bg-tint/40 px-3 py-2 text-xs">
        <span
          className={`font-bold ${status.strengthMatched ? "text-brand" : "text-warn"}`}
        >
          {status.strengthMatched ? `✓ ${t.found}` : t.foundOtherStrength}
        </span>
        <span className="break-words text-body">
          {status.best.tradeName} · {describe(status.best)}
        </span>
        {status.others > 0 ? (
          <span className="text-muted">
            {t.more.replace(
              "{n}",
              status.others.toLocaleString(lang === "bn" ? "bn-BD" : "en-US"),
            )}
          </span>
        ) : null}
      </div>
    );
  }
  return (
    <p className="rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-xs font-semibold text-ink">
      {status.kind === "similar"
        ? t.similar.replace("{names}", status.names.join(", "))
        : t.notFound}
    </p>
  );
}

function RegisterTable({ t, rows }: { t: O["register"]; rows: RegisterRow[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full min-w-[34rem] text-left text-sm">
        <thead className="bg-soft text-xs text-muted">
          <tr>
            <th className="px-3 py-2">{t.columns.name}</th>
            <th className="px-3 py-2">{t.columns.generic}</th>
            <th className="px-3 py-2">{t.columns.form}</th>
            <th className="px-3 py-2">{t.columns.company}</th>
            <th className="px-3 py-2">{t.columns.dar}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r, i) => (
            <tr key={i}>
              <td className="px-3 py-2 font-semibold text-ink">
                {r.tradeName}
              </td>
              <td className="px-3 py-2 text-body">{r.generic}</td>
              <td className="px-3 py-2 text-body">{r.form}</td>
              <td className="px-3 py-2 text-body">{r.company}</td>
              <td className="px-3 py-2 font-mono text-ink">{r.dar}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Search the register copy by name. */
export function RegisterSearch({
  t,
  copied,
}: {
  t: O["register"];
  copied: string | null;
}) {
  const [rows, setRows] = useState<RegisterRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      <p className="text-sm font-bold text-ink">{t.searchTitle}</p>
      <p className="text-sm text-body">{t.searchIntro}</p>
      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
        onSubmit={async (e) => {
          e.preventDefault();
          const q = String(new FormData(e.currentTarget).get("q") ?? "");
          setBusy(true);
          setFailed(false);
          const result = await dgdaSearchAction(q).catch(() => null);
          setBusy(false);
          if (result === null) setFailed(true);
          else setRows(uniqueRows(result));
        }}
      >
        <label className="flex flex-1 flex-col gap-1.5 text-sm font-semibold text-ink">
          {t.searchLabel}
          <input
            name="q"
            required
            minLength={3}
            maxLength={80}
            autoComplete="off"
            placeholder="Napa"
            className={input}
          />
        </label>
        <button type="submit" disabled={busy} className={button}>
          <Icon name="search" className="h-4 w-4" />
          {busy ? t.searching : t.search}
        </button>
      </form>
      {failed ? (
        <p className="text-sm font-semibold text-danger">{t.failed}</p>
      ) : null}
      {rows ? (
        rows.length ? (
          <RegisterTable t={t} rows={rows} />
        ) : (
          <p className="text-sm text-muted">{t.none}</p>
        )
      ) : null}
      <p className="text-xs text-muted">{t.meaning}</p>
      {copied ? <p className="text-xs text-muted">{copied}</p> : null}
    </div>
  );
}

/** What the genuine check adds from the official copies: the DAR number in the register, and the batch in a recall. */
export type OfficialCheck = {
  darRows: RegisterRow[] | null;
  nameMismatch: boolean;
  recalled: Alert | null;
  batch: string;
};

export async function officialCheck(
  regNo: string,
  name: string,
  batch: string,
  alerts: Alert[],
): Promise<OfficialCheck | null> {
  const digits = regNo.replace(/\D/g, "");
  const darRows =
    digits.length >= 6 ? await dgdaDarAction(regNo).catch(() => null) : null;
  const key = dgdaKey(name);
  const nameMismatch =
    !!darRows?.length &&
    key.length >= 3 &&
    !darRows.some(
      (r) =>
        dgdaKey(r.tradeName).startsWith(key) ||
        key.startsWith(dgdaKey(r.tradeName)),
    );
  // With a name, only alerts for that name; without one, only longer batch numbers (a short one like "002" is too common).
  const pool =
    key.length >= 3
      ? alerts.filter((a) => dgdaKey(a.product).includes(key))
      : batch.replace(/\s+/g, "").length >= 5
        ? alerts
        : [];
  const recalled = batch.trim()
    ? (pool.find((a) => batchListed(batch, a)) ?? null)
    : null;
  if (darRows === null && !recalled && digits.length < 6) return null;
  return { darRows, nameMismatch, recalled, batch: batch.trim().toUpperCase() };
}

export function OfficialCheckResult({
  t,
  result,
}: {
  t: O;
  result: OfficialCheck;
}) {
  return (
    <div className="flex flex-col gap-2">
      {result.recalled ? (
        <p
          role="alert"
          className="rounded-xl border-2 border-danger bg-danger/10 px-3 py-2 text-sm font-semibold text-ink"
        >
          {t.dar.batchRecalled
            .replace("{batch}", result.batch)
            .replace("{product}", result.recalled.product)
            .replace(
              "{reason}",
              result.recalled.reason ?? result.recalled.alertType,
            )}
        </p>
      ) : null}
      {result.darRows ? (
        result.darRows.length ? (
          <div className="flex flex-col gap-2">
            <p
              className={`text-sm font-semibold ${result.nameMismatch ? "text-danger" : "text-ink"}`}
            >
              {result.nameMismatch ? t.dar.otherName : t.dar.found}
            </p>
            <RegisterTable t={t.register} rows={uniqueRows(result.darRows)} />
          </div>
        ) : (
          <p className="rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-sm font-semibold text-ink">
            {t.dar.notFound}
          </p>
        )
      ) : null}
    </div>
  );
}

/** Official recalls and safety warnings: the patient's own matches first, then the whole list. */
export function OfficialAlerts({
  t,
  alerts,
  matches,
  copied,
  lang,
}: {
  t: O["alerts"];
  alerts: Alert[];
  matches: AlertMatch[];
  copied: string | null;
  lang: Lang;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? alerts : alerts.slice(0, 5);
  return (
    <div className="flex flex-col gap-4">
      {matches.length ? (
        <ul className="flex flex-col gap-2">
          {matches.map((m, i) => (
            <li
              key={i}
              role="alert"
              className="flex flex-col gap-1 rounded-2xl border-2 border-danger bg-danger/10 p-4"
            >
              <span className="font-bold text-ink">
                {t.yourMatch
                  .replace("{product}", m.alert.product)
                  .replace("{name}", m.medicineName)}
              </span>
              <span className="text-sm text-body">
                {m.alert.batches
                  ? t.checkBatch.replace("{batches}", m.alert.batches)
                  : t.noBatch}
              </span>
              {m.alert.url ? (
                <a
                  href={m.alert.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="self-start text-sm font-semibold text-brand underline underline-offset-4"
                >
                  {t.open} ↗
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      ) : alerts.length ? (
        <p className="rounded-xl bg-soft px-3 py-2 text-sm text-body">
          ✓ {t.none}
        </p>
      ) : null}
      {alerts.length ? (
        <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-surface">
          {shown.map((a, i) => (
            <li key={i} className="flex flex-col gap-1 px-4 py-3 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-bold text-ink">{a.product}</span>
                <span className="text-xs text-muted">
                  {t.issued} {formatDay(a.issuedOn, lang)} · {a.source} ·{" "}
                  {a.riskClass ?? ""} · {a.status ?? ""}
                </span>
              </div>
              {a.generic ? (
                <span className="text-body">{a.generic}</span>
              ) : null}
              <span className="text-xs text-body">
                {[
                  a.manufacturer
                    ? `${t.manufacturer}: ${a.manufacturer}`
                    : null,
                  a.batches ? `${t.batches}: ${a.batches}` : null,
                  a.reason ? `${t.reason}: ${a.reason}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              {a.url ? (
                <a
                  href={a.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="self-start text-xs font-semibold text-brand underline underline-offset-4"
                >
                  {t.open} ↗
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">{t.empty}</p>
      )}
      {alerts.length > 5 && !all ? (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="self-start text-sm font-semibold text-brand underline underline-offset-4"
        >
          {t.showAll.replace(
            "{n}",
            alerts.length.toLocaleString(lang === "bn" ? "bn-BD" : "en-US"),
          )}
        </button>
      ) : null}
      {copied ? <p className="text-xs text-muted">{copied}</p> : null}
    </div>
  );
}
