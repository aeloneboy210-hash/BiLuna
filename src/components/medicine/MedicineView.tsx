import Link from "next/link";
import {
  AskLink,
  AskMedicine,
  AuthenticityCheck,
  DoseButtons,
  MedicineActions,
  MedicineForm,
} from "./MedicineClient";
import { FamilyHelper, type Family } from "./FamilyHelper";
import { OfflineSupport } from "./OfflineSupport";
import { PharmacyFinder } from "./PharmacyFinder";
import { OfficialAlerts, RegisterBadge, RegisterSearch } from "./Official";
import { formatDay } from "@/lib/ui/dhaka-time";
import {
  alertMatches,
  type Alert,
  type RegisterStatus,
} from "@/lib/dgda/logic";
import type { Copy } from "@/lib/dgda/store";
import { AskPharmacist } from "@/components/pharmacy/AskPharmacist";
import { SendToPharmacy } from "@/components/pharmacy/SendToPharmacy";
import { StockSearch } from "@/components/pharmacy/Stock";
import {
  medicineLines,
  type MyQuestion,
  type MyRequest,
  type PharmacyChoice,
} from "@/lib/pharmacy/logic";
import { PrescriptionImport } from "./PrescriptionImport";
import {
  BackupTools,
  BrowserReminders,
  CompareLists,
  DeletePurchase,
  PhoneAlarms,
  PriceLookup,
  PurchaseForm,
} from "./MedicineExtras";
import { Icon } from "@/components/ui/Icon";
import { IconTile } from "@/components/ui/IconTile";
import { Notice } from "@/components/ui/Notice";
import {
  adherence,
  dayBefore,
  nextDose,
  safetyFindings,
  scheduleForDay,
  supplyEstimate,
  type DoseLog,
  type Medicine,
} from "@/lib/medicine/logic";
import {
  monthlyEstimate,
  monthTotals,
  taka,
  type Purchase,
} from "@/lib/medicine/costs";
import {
  notices,
  reminderSuggestions,
  upcomingReminders,
  type Notice as MedNotice,
} from "@/lib/medicine/notices";
import { findingKey, findingText } from "@/lib/medicine/text";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/i18n/lang";
import type { IconName } from "@/lib/ui/icons";

function Section({
  id,
  title,
  intro,
  icon,
  children,
}: {
  id: string;
  title: string;
  intro?: string;
  icon: IconName;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="glass flex scroll-mt-24 flex-col gap-4 rounded-2xl p-5 sm:p-6"
    >
      <div className="flex items-start gap-3">
        <IconTile name={icon} />
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id={`${id}-title`} className="text-xl font-bold">
            {title}
          </h2>
          {intro ? <p className="text-sm text-body">{intro}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}

const askAbout = (m: Medicine, t: Dictionary["medicine"]) =>
  t.askQuestions.what.replaceAll(
    "{m}",
    [m.name, m.strength].filter(Boolean).join(" "),
  );

/** The pharmacy connection on the Medicine page: questions to pharmacists, lists sent to pharmacies. */
export type PharmacyPart = {
  t: Dictionary["pharmacy"];
  danger: Dictionary["health"]["danger"];
  questions: MyQuestion[];
  requests: MyRequest[];
  pharmacies: PharmacyChoice[];
  /** Whether this account has joined as a pharmacist or a pharmacy (any status), for the desk links. */
  joined: { pharmacist: boolean; pharmacy: boolean };
  /** Where the desk links go (the preview page has its own). */
  deskLinks: { pharmacist: string; pharmacy: string };
};

/** Official DGDA data: the register check for each medicine, recalls and safety alerts, and when each was copied. */
export type OfficialPart = {
  t: Dictionary["official"];
  register: Record<string, RegisterStatus>;
  alerts: Alert[];
  copies: Copy[];
};

/** The whole Medicine page from plain data, so a preview page can show it with made-up medicines. */
export function MedicineView({
  t,
  lang,
  medicines,
  logs,
  purchases,
  allergies,
  today,
  nowHm,
  family,
  pharmacy,
  official,
  offline = false,
}: {
  t: Dictionary["medicine"];
  lang: Lang;
  medicines: Medicine[];
  logs: DoseLog[];
  purchases: Purchase[];
  family: Family;
  pharmacy: PharmacyPart;
  official: OfficialPart;
  /** Turn on offline use (the real page only). */
  offline?: boolean;
  allergies: string | null;
  today: string;
  nowHm: string;
}) {
  const num = (n: number) =>
    n.toLocaleString(lang === "bn" ? "bn-BD" : "en-US");
  const current = medicines.filter(
    (m) => m.stoppedOn === null || m.stoppedOn > today,
  );
  const stopped = medicines.filter((m) => !current.includes(m));
  const schedule = scheduleForDay(medicines, logs, today);
  const week = adherence(logs.filter((l) => l.day >= dayBefore(today, 6)));
  const findings = safetyFindings(medicines, allergies, today);
  const supplies = new Map(current.map((m) => [m.id, supplyEstimate(m, logs)]));
  const lowCount = [...supplies.values()].filter((s) => s?.low).length;
  const recordedToday = schedule.filter((r) => r.status !== null).length;
  const next = nextDose(schedule, nowHm);
  const alerts = notices(
    schedule,
    current.map((m) => ({ name: m.name, supply: supplies.get(m.id) ?? null })),
    findings.length,
    nowHm,
  );
  const suggestions = reminderSuggestions(medicines, logs, dayBefore(today, 6));
  const months = monthTotals(purchases);
  const thisMonth =
    months.find((m) => m.month === today.slice(0, 7))?.total ?? 0;
  const estimate = monthlyEstimate(current, purchases);
  const noticeText = (n: MedNotice): string => {
    const tn = t.notices;
    switch (n.kind) {
      case "due":
        return tn.due.replace("{name}", n.name).replace("{slot}", n.slot);
      case "missed":
        return tn.missed.replace("{name}", n.name).replace("{slot}", n.slot);
      case "later":
        return tn.later.replace("{name}", n.name).replace("{slot}", n.slot);
      case "empty":
        return tn.empty.replace("{name}", n.name);
      case "low":
        return tn.low.replace("{name}", n.name).replace("{d}", num(n.days));
      case "safety":
        return tn.safety.replace("{n}", num(n.count));
    }
  };
  const recallMatches = alertMatches(medicines, official.alerts, today);
  const copyOf = (name: Copy["name"]) =>
    official.copies.find((c) => c.name === name);
  const registerCopy = copyOf("dgda_register");
  const alertsCopy = copyOf("dgda_alerts");
  const registerCopied = registerCopy
    ? official.t.register.copied
        .replace("{n}", num(registerCopy.rows))
        .replace("{date}", formatDay(registerCopy.copiedAt, lang))
    : null;
  const alertsCopied = alertsCopy
    ? official.t.alerts.copied
        .replace("{n}", num(alertsCopy.rows))
        .replace("{date}", formatDay(alertsCopy.copiedAt, lang))
    : null;
  const urgent = (n: MedNotice) =>
    n.kind === "due" || n.kind === "empty" || n.kind === "safety";
  const jumps: [string, string][] = [
    ["alerts", t.notices.title],
    ["today", t.todayTitle],
    ["list", t.listTitle],
    ["safety", t.safetyTitle],
    ["recalls", official.t.alerts.title],
    ["family", t.helpers.title],
    ["costs", t.costs.title],
    ["prices", t.prices.title],
    ["pharmacies", t.pharmacies.title],
    ["pharmacist", pharmacy.t.ask.title],
    ["order", pharmacy.t.send.title],
    ["stock", pharmacy.t.stock.title],
    ["compare", t.compare.title],
    ["genuine", t.authTitle],
    ["ask", t.askTitle],
    ["history", t.historyTitle],
    ["report", t.reportTitle],
    ["backup", t.backup.title],
  ];

  const tiles: [string, string, IconName, boolean][] = [
    [t.dash.current, num(current.length), "pill", false],
    [
      t.dash.today,
      schedule.length
        ? `${num(recordedToday)} / ${num(schedule.length)}`
        : t.dash.none,
      "calendar",
      false,
    ],
    [
      t.dash.week,
      week.percent === null ? t.dash.none : `${num(week.percent)}%`,
      "activity",
      false,
    ],
    [t.dash.alerts, num(findings.length), "alert", findings.length > 0],
    [t.dash.low, num(lowCount), "bell", lowCount > 0],
  ];

  const togetherQuestion =
    current.length > 1
      ? t.togetherQ.replace(
          "{list}",
          current
            .map((m) => [m.name, m.strength].filter(Boolean).join(" "))
            .join(", "),
        )
      : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold">{t.title}</h1>
        <p className="max-w-3xl text-body">{t.intro}</p>
      </div>
      <OfflineSupport
        t={t.offline}
        pageDay={today}
        savedAt={`${today} ${nowHm}`}
        register={offline}
      />
      <Notice>{t.aiNote}</Notice>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map(([label, value, icon, warn]) => (
          <li key={label} className="glass flex flex-col gap-2 rounded-2xl p-4">
            <Icon
              name={icon}
              className={`h-5 w-5 ${warn ? "text-danger" : "text-brand"}`}
            />
            <span
              className={`font-display text-2xl font-bold ${warn ? "text-danger" : "text-ink"}`}
            >
              {value}
            </span>
            <span className="text-xs text-body">{label}</span>
          </li>
        ))}
      </ul>

      <nav
        aria-label={t.jump}
        className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible"
      >
        {jumps.map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold whitespace-nowrap text-body hover:border-brand hover:text-brand"
          >
            {label}
          </a>
        ))}
      </nav>

      <Section id="alerts" title={t.notices.title} icon="bell">
        <div className="flex flex-col gap-1 rounded-2xl border border-brand/30 bg-tint/60 p-4">
          <span className="text-sm font-bold tracking-wide text-brand uppercase">
            {t.next.title}
          </span>
          <span className="text-lg font-semibold text-ink">
            {next
              ? `${next.name}${next.strength ? ` ${next.strength}` : ""} · ${t.next.at} ${next.slot}`
              : schedule.length
                ? t.next.allDone
                : t.next.noDoses}
          </span>
          <span className="text-xs text-body">{t.next.reminder}</span>
        </div>
        {recallMatches.length ? (
          <a
            href="#recalls"
            className="flex gap-3 rounded-xl border-2 border-danger bg-danger/10 px-3 py-2.5 text-sm font-semibold text-ink"
          >
            <Icon
              name="alert"
              className="mt-0.5 h-4 w-4 shrink-0 text-danger"
            />
            {official.t.alerts.yourMatch
              .replace("{product}", recallMatches[0].alert.product)
              .replace("{name}", recallMatches[0].medicineName)}{" "}
            →
          </a>
        ) : null}
        {alerts.length ? (
          <ul className="flex flex-col gap-2">
            {alerts.map((n, i) => (
              <li
                key={`${n.kind}-${i}`}
                className={`flex gap-3 rounded-xl border px-3 py-2.5 text-sm ${urgent(n) ? "border-danger/30 bg-danger/5 font-semibold text-ink" : "border-line bg-surface text-body"}`}
              >
                <Icon
                  name={urgent(n) ? "alert" : "bell"}
                  className={`mt-0.5 h-4 w-4 shrink-0 ${urgent(n) ? "text-danger" : "text-brand"}`}
                />
                {noticeText(n)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-body">{t.notices.none}</p>
        )}
        <PhoneAlarms t={t} medicines={medicines} today={today} />
        <BrowserReminders
          t={t}
          reminders={upcomingReminders(schedule, nowHm)}
        />
        {suggestions.length ? (
          <div className="flex flex-col gap-2 rounded-2xl border border-line bg-ground p-4">
            <p className="text-sm font-bold text-ink">
              {t.notices.suggestTitle}
            </p>
            <ul className="list-disc pl-5 text-sm text-body">
              {suggestions.map((x) => (
                <li key={`${x.name}-${x.slot}`}>
                  {x.missed >= 2
                    ? t.notices.suggestMissed
                        .replace("{name}", x.name)
                        .replace("{slot}", x.slot)
                        .replace("{n}", num(x.missed))
                    : t.notices.suggestLater
                        .replace("{name}", x.name)
                        .replace("{slot}", x.slot)
                        .replace("{n}", num(x.later))}
                </li>
              ))}
            </ul>
            <p className="text-sm text-ink">{t.notices.suggestAction}</p>
          </div>
        ) : null}
      </Section>

      <Section
        id="today"
        title={t.todayTitle}
        intro={t.todayIntro}
        icon="calendar"
      >
        {schedule.length ? (
          <ol className="flex flex-col gap-3">
            {schedule.map((r) => (
              <li
                key={`${r.medicineId}-${r.slot}`}
                className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="rounded-xl bg-soft px-3 py-1.5 font-display text-lg font-bold text-brand">
                    {r.slot}
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <span className="font-semibold text-ink">
                      {r.name}{" "}
                      {r.strength ? (
                        <span className="font-normal text-body">
                          {r.strength}
                        </span>
                      ) : null}
                    </span>
                    {r.instructions ? (
                      <span className="text-sm text-body">
                        {r.instructions}
                      </span>
                    ) : null}
                    <span className="text-xs text-muted">
                      {r.status ? t.statusHint[r.status] : t.notRecorded}
                      {r.byHelper ? ` · ${t.helpers.byHelper}` : ""}
                    </span>
                  </div>
                </div>
                <DoseButtons
                  t={t}
                  medicineId={r.medicineId}
                  day={today}
                  slot={r.slot}
                  status={r.status}
                  label={`${r.name} ${r.slot}`}
                />
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-body">{t.next.noDoses}</p>
        )}
      </Section>

      <Section id="list" title={t.listTitle} intro={t.listIntro} icon="pill">
        <PrescriptionImport t={t} />
        {current.length ? (
          <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            {current.map((m) => {
              const s = supplies.get(m.id);
              return (
                <li
                  key={m.id}
                  className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4"
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="text-lg font-bold text-ink">
                      {m.name}{" "}
                      {m.strength ? (
                        <span className="font-normal text-body">
                          {m.strength}
                        </span>
                      ) : null}
                    </span>
                    {m.ingredient ? (
                      <span className="text-sm text-body">{m.ingredient}</span>
                    ) : null}
                  </div>
                  <RegisterBadge
                    t={official.t.register}
                    status={official.register[m.id]}
                    lang={lang}
                  />
                  {m.instructions ? (
                    <div className="rounded-xl bg-soft px-3 py-2">
                      <span className="block text-xs font-semibold text-muted">
                        {t.asWritten}
                      </span>
                      <span className="text-sm text-ink">{m.instructions}</span>
                    </div>
                  ) : null}
                  <dl className="grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="inline text-muted">{t.fields.times}: </dt>
                      <dd className="inline font-semibold text-ink">
                        {m.times.length ? m.times.join(", ") : t.noTimes}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline text-muted">{t.since}: </dt>
                      <dd className="inline text-ink">{m.startedOn}</dd>
                    </div>
                    {m.stoppedOn ? (
                      <div className="sm:col-span-2">
                        <dd className="text-ink">
                          {t.rx.endsOn.replace("{date}", m.stoppedOn)}
                        </dd>
                      </div>
                    ) : null}
                    {m.prescribedBy ? (
                      <div className="sm:col-span-2">
                        <dt className="inline text-muted">{t.by}: </dt>
                        <dd className="inline text-ink">{m.prescribedBy}</dd>
                      </div>
                    ) : null}
                    {s ? (
                      <div className="sm:col-span-2">
                        <dd
                          className={
                            s.low ? "font-semibold text-danger" : "text-ink"
                          }
                        >
                          {t.supply.replace("{n}", num(s.remaining))}
                          {s.daysLeft !== null
                            ? ` · ${t.days.replace("{d}", num(s.daysLeft))}`
                            : ""}{" "}
                          ({t.estimate})
                        </dd>
                        {s.low ? (
                          <dd className="text-xs text-danger">{t.lowSupply}</dd>
                        ) : null}
                      </div>
                    ) : null}
                  </dl>
                  <MedicineActions
                    t={t}
                    medicine={m}
                    askQuestion={askAbout(m, t)}
                  />
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-body">{t.empty}</p>
        )}
        <details
          className="rounded-2xl border border-dashed border-brand/50 bg-surface p-4"
          open={medicines.length === 0}
        >
          <summary className="cursor-pointer text-base font-semibold text-brand">
            + {t.add}
          </summary>
          <div className="mt-4">
            <MedicineForm t={t} />
          </div>
        </details>
      </Section>

      <Section
        id="safety"
        title={t.safetyTitle}
        intro={t.safetyIntro}
        icon="shield"
      >
        {findings.length ? (
          <ul className="flex flex-col gap-2">
            {findings.map((f) => (
              <li
                key={findingKey(f)}
                className="flex gap-3 rounded-2xl border border-danger/30 bg-danger/5 p-4"
              >
                <Icon
                  name="alert"
                  className="mt-0.5 h-5 w-5 shrink-0 text-danger"
                />
                <div className="flex flex-col gap-1">
                  <span className="text-sm font-semibold text-ink">
                    {findingText(f, t)}
                  </span>
                  <span className="text-sm text-body">{t.safetyAction}</span>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex items-center gap-2 text-sm font-semibold text-ok">
            <Icon name="shield" className="h-5 w-5" />
            {t.safetyNone}
          </p>
        )}
        <p className="text-sm text-body">{t.safetyLimits}</p>
        {!allergies ? (
          <p className="text-sm text-body">
            {t.noAllergies}{" "}
            <Link
              href="/patient/intelligence"
              className="font-semibold text-brand underline"
            >
              {t.profileLink}
            </Link>
          </p>
        ) : null}
        {togetherQuestion ? (
          <AskLink question={togetherQuestion} label={t.askTogether} />
        ) : null}
      </Section>

      <Section
        id="recalls"
        title={official.t.alerts.title}
        intro={official.t.alerts.intro}
        icon="alert"
      >
        <OfficialAlerts
          t={official.t.alerts}
          alerts={official.alerts}
          matches={recallMatches}
          copied={alertsCopied}
          lang={lang}
        />
      </Section>

      <Section
        id="family"
        title={t.helpers.title}
        intro={t.helpers.intro}
        icon="users"
      >
        <FamilyHelper t={t} family={family} today={today} />
      </Section>

      <Section
        id="costs"
        title={t.costs.title}
        intro={t.costs.intro}
        icon="activity"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1 rounded-2xl border border-line bg-surface p-4">
            <span className="text-xs text-body">{t.costs.thisMonth}</span>
            <span className="font-display text-2xl font-bold text-ink">
              {taka(thisMonth, lang)}
            </span>
          </div>
          <div className="flex flex-col gap-1 rounded-2xl border border-line bg-surface p-4">
            <span className="text-xs text-body">{t.costs.estimate}</span>
            <span className="font-display text-2xl font-bold text-ink">
              {estimate.estimated.length
                ? `≈ ${taka(estimate.total, lang)}`
                : t.dash.none}
            </span>
            <span className="text-xs text-muted">{t.costs.estimateNote}</span>
            {estimate.missing.length ? (
              <span className="text-xs text-muted">
                {t.costs.notEstimated.replace(
                  "{list}",
                  estimate.missing.join(", "),
                )}
              </span>
            ) : null}
          </div>
        </div>
        <details className="rounded-2xl border border-dashed border-brand/50 bg-surface p-4">
          <summary className="cursor-pointer text-base font-semibold text-brand">
            + {t.costs.add}
          </summary>
          <div className="mt-4">
            <PurchaseForm t={t} medicines={current} today={today} />
          </div>
        </details>
        {months.length ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-bold text-ink">{t.costs.months}</p>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {months.slice(0, 8).map((m) => (
                <li
                  key={m.month}
                  className="flex flex-col rounded-xl bg-soft px-3 py-2"
                >
                  <span className="text-xs text-muted">{m.month}</span>
                  <span className="font-semibold text-ink">
                    {taka(m.total, lang)}
                  </span>
                  <span className="text-xs text-muted">
                    {t.costs.count.replace("{n}", num(m.count))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="flex flex-col gap-2">
          <p className="text-sm font-bold text-ink">{t.costs.purchases}</p>
          {purchases.length ? (
            <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-surface">
              {purchases.slice(0, 10).map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-3 px-4 py-2 text-sm"
                >
                  <span className="min-w-0">
                    <span className="font-semibold text-ink">{p.item}</span>
                    <span className="block text-xs text-muted">
                      {p.boughtOn}
                      {p.quantity ? ` · ${num(p.quantity)}` : ""}
                      {p.pharmacy ? ` · ${p.pharmacy}` : ""}
                    </span>
                  </span>
                  <span className="flex items-center gap-1 font-semibold text-ink">
                    {taka(p.price, lang)}
                    <DeletePurchase t={t} id={p.id} />
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-body">{t.costs.none}</p>
          )}
        </div>
      </Section>

      <Section
        id="prices"
        title={t.prices.title}
        intro={t.prices.intro}
        icon="coins"
      >
        <PriceLookup
          t={t}
          lang={lang}
          mine={current.map((m) =>
            [m.name, m.strength].filter(Boolean).join(" "),
          )}
        />
      </Section>

      <Section
        id="pharmacies"
        title={t.pharmacies.title}
        intro={t.pharmacies.intro}
        icon="mapPin"
      >
        <PharmacyFinder t={t.pharmacies} lang={lang} />
      </Section>

      <Section
        id="pharmacist"
        title={pharmacy.t.ask.title}
        intro={pharmacy.t.ask.intro}
        icon="chat"
      >
        <AskPharmacist
          t={pharmacy.t.ask}
          danger={pharmacy.danger}
          lang={lang}
          initial={pharmacy.questions}
          medicineLines={medicineLines(medicines, today)}
        />
        <Link
          href={pharmacy.deskLinks.pharmacist}
          className="self-start text-sm font-semibold text-brand underline underline-offset-4"
        >
          {pharmacy.joined.pharmacist
            ? pharmacy.t.join.links.pharmacistDesk
            : pharmacy.t.join.links.pharmacist}{" "}
          →
        </Link>
      </Section>

      <Section
        id="order"
        title={pharmacy.t.send.title}
        intro={pharmacy.t.send.intro}
        icon="send"
      >
        <SendToPharmacy
          t={pharmacy.t.send}
          lang={lang}
          pharmacies={pharmacy.pharmacies}
          medicines={current.map((m) => ({
            id: m.id,
            label: [m.name, m.strength].filter(Boolean).join(" "),
          }))}
          initial={pharmacy.requests}
        />
        <Link
          href={pharmacy.deskLinks.pharmacy}
          className="self-start text-sm font-semibold text-brand underline underline-offset-4"
        >
          {pharmacy.joined.pharmacy
            ? pharmacy.t.join.links.pharmacyDesk
            : pharmacy.t.join.links.pharmacy}{" "}
          →
        </Link>
      </Section>

      <Section
        id="stock"
        title={pharmacy.t.stock.title}
        intro={pharmacy.t.stock.intro}
        icon="search"
      >
        <StockSearch
          t={pharmacy.t.stock}
          lang={lang}
          quick={current.map((m) => m.name)}
        />
      </Section>

      <Section
        id="compare"
        title={t.compare.title}
        intro={t.compare.intro}
        icon="search"
      >
        <CompareLists
          t={t}
          medicines={current}
          allergies={allergies}
          today={today}
        />
      </Section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Section id="ask" title={t.askTitle} intro={t.askIntro} icon="chat">
          <AskMedicine t={t} />
        </Section>
        <Section
          id="report"
          title={t.reportTitle}
          intro={t.reportIntro}
          icon="activity"
        >
          <Link
            href="/patient/medicine/report"
            className="inline-flex min-h-12 items-center gap-2 self-start rounded-full bg-brand px-6 font-semibold text-on-brand hover:bg-aqua"
          >
            <Icon name="book" className="h-5 w-5" />
            {t.reportOpen}
          </Link>
        </Section>
      </div>

      <Section
        id="backup"
        title={t.backup.title}
        intro={t.backup.intro}
        icon="shield"
      >
        <BackupTools
          t={t}
          medicines={medicines}
          logs={logs}
          purchases={purchases}
        />
      </Section>

      <Section
        id="genuine"
        title={t.authTitle}
        intro={t.authIntro}
        icon="search"
      >
        <AuthenticityCheck
          t={t}
          today={today}
          official={{ t: official.t, alerts: official.alerts }}
        />
        <RegisterSearch t={official.t.register} copied={registerCopied} />
      </Section>

      <Section
        id="history"
        title={t.historyTitle}
        intro={t.historyIntro}
        icon="book"
      >
        {stopped.length ? (
          <ul className="flex flex-col gap-3">
            {stopped.map((m) => (
              <li
                key={m.id}
                className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4"
              >
                <span className="font-semibold text-ink">
                  {m.name}{" "}
                  {m.strength ? (
                    <span className="font-normal text-body">{m.strength}</span>
                  ) : null}
                </span>
                <span className="text-sm text-body">
                  {t.since}: {m.startedOn} · {t.stoppedOn}: {m.stoppedOn}
                </span>
                {m.instructions ? (
                  <span className="text-sm text-body">{m.instructions}</span>
                ) : null}
                <MedicineActions
                  t={t}
                  medicine={m}
                  askQuestion={askAbout(m, t)}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-body">{t.historyEmpty}</p>
        )}
      </Section>

      <Section id="later" title={t.laterTitle} intro={t.laterIntro} icon="map">
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {t.laterItems.map((item) => (
            <li
              key={item}
              className="flex items-center gap-2 rounded-xl border border-line bg-ground px-3 py-2.5 text-sm text-body"
            >
              <Icon name="sparkles" className="h-4 w-4 shrink-0 text-muted" />
              {item}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
