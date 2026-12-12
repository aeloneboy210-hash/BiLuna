"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  cancelAppointmentAction,
  findCareAction,
  findCareByAreaAction,
  forgetPlaceAction,
  requestAppointmentAction,
  saveDoctorAction,
  saveNavPrefsAction,
  savePlaceAction,
} from "@/app/(portal)/patient/navigator/actions";
import type { DoctorCard } from "@/lib/consult/doctors";
import type { NavigatorDict } from "@/lib/i18n/navigator-dict";
import type { CarePlace } from "@/lib/navigator/places";
import type { Lang } from "@/lib/i18n/lang";
import {
  EMERGENCY_NUMBER,
  NAV_TABS,
  newsSince,
  type Appointment,
  type NavPrefs,
  type NavTab,
  type SavedPlace,
} from "@/lib/navigator/logic";
import { Doctors } from "./Doctors";
import { FindCare } from "./FindCare";
import { MyCare, readSeen, subscribeSeen, writeSeen } from "./MyCare";

const UNKNOWN = "unknown";

/** The 999 bar shown above every part of Navigator: an emergency never waits for anything on this page. */
export function SosBar({ t }: { t: NavigatorDict }) {
  return (
    <div
      role="note"
      className="flex flex-col gap-2 rounded-2xl border-2 border-danger bg-danger/5 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-sm text-ink">
        <b className="text-danger">{t.sos.title}</b> {t.sos.text}
      </p>
      <a
        href={`tel:${EMERGENCY_NUMBER}`}
        className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-danger px-6 text-base font-bold text-white hover:opacity-90"
      >
        📞 {t.sos.call}
      </a>
    </div>
  );
}

export function NavigatorView({
  t,
  lang,
  tab: firstTab,
  doctors,
  appointments: firstAppointments,
  places: firstPlaces,
  prefs,
  specialtyNames,
}: {
  t: NavigatorDict;
  lang: Lang;
  tab: NavTab;
  doctors: DoctorCard[];
  appointments: Appointment[];
  places: SavedPlace[];
  prefs: NavPrefs;
  specialtyNames: Record<string, string>;
}) {
  const [tab, setTab] = useState<NavTab>(firstTab);
  const [appointments, setAppointments] = useState(firstAppointments);
  const [places, setPlaces] = useState(firstPlaces);
  // When answers were last marked as seen, on this device. Unknown while the page is drawn on the server.
  const seenAt = useSyncExternalStore(subscribeSeen, readSeen, () => UNKNOWN);

  // The offline helper keeps the last copy of this page (and Medicine), so saved places open without internet.
  useEffect(() => {
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/medicine-sw.js").catch(() => {});
  }, []);

  const news = useMemo(
    () => (seenAt === UNKNOWN ? [] : newsSince(appointments, seenAt)),
    [appointments, seenAt],
  );
  const savedRefs = useMemo(() => new Set(places.map((p) => p.ref)), [places]);

  const choose = (next: NavTab) => {
    setTab(next);
    try {
      const u = new URL(window.location.href);
      u.searchParams.set("tab", next);
      window.history.replaceState(null, "", u);
    } catch {}
  };

  const findHandlers = {
    near: findCareAction,
    inArea: findCareByAreaAction,
    save: savePlaceAction,
  };
  // A newly saved place shows in My care at once.
  const addSaved = (row: SavedPlace) =>
    setPlaces((list) =>
      list.some((p) => p.ref === row.ref) ? list : [row, ...list],
    );
  const savedFromMap = (p: CarePlace, id: string) =>
    addSaved({
      id,
      kind: p.kind,
      ref: p.id,
      name: p.name,
      address: p.address || null,
      phone: p.phone || null,
      lat: p.lat,
      lon: p.lon,
      emergency: p.emergency === "yes",
      savedAt: new Date().toISOString(),
    });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold">{t.title}</h1>
        <p className="max-w-3xl text-body">{t.intro}</p>
      </div>
      <SosBar t={t} />
      <div
        role="tablist"
        aria-label={t.title}
        className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
      >
        {NAV_TABS.map((id) => (
          <button
            key={id}
            id={`tab-${id}`}
            role="tab"
            type="button"
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            onClick={() => choose(id)}
            className={`relative inline-flex min-h-11 items-center justify-center rounded-full border px-3 text-center text-sm font-semibold sm:px-4 ${
              tab === id
                ? id === "emergency"
                  ? "border-danger bg-danger text-white"
                  : "border-brand bg-brand text-on-brand"
                : "border-line bg-surface text-body hover:border-brand hover:text-brand"
            }`}
          >
            {t.tabs[id]}
            {id === "mine" && news.length ? (
              <span
                className="ml-1.5 rounded-full bg-danger px-1.5 text-xs font-bold text-white"
                aria-label={`${news.length} ${t.mine.news}`}
              >
                {news.length}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      <div
        id="panel-find"
        role="tabpanel"
        aria-labelledby="tab-find"
        hidden={tab !== "find"}
      >
        <FindCare
          t={t}
          lang={lang}
          mode="find"
          handlers={findHandlers}
          defaultArea={prefs.area}
          defaultWheelchair={prefs.wheelchair}
          savedRefs={savedRefs}
          onSaved={savedFromMap}
        />
        <p className="mt-4 text-xs text-muted">{t.later}</p>
      </div>
      <div
        id="panel-emergency"
        role="tabpanel"
        aria-labelledby="tab-emergency"
        hidden={tab !== "emergency"}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-2 rounded-2xl border border-danger/40 bg-surface p-4">
          <h2 className="text-lg font-bold text-danger">{t.emergency.title}</h2>
          <p className="text-sm text-ink">{t.emergency.text}</p>
          <a
            href={`tel:${EMERGENCY_NUMBER}`}
            className="inline-flex min-h-12 items-center justify-center gap-2 self-start rounded-full bg-danger px-6 text-base font-bold text-white hover:opacity-90"
          >
            📞 {t.sos.call}
          </a>
          <p className="text-xs text-muted">{t.emergency.noAmbulance}</p>
        </div>
        <h2 className="text-lg font-semibold text-ink">
          {t.emergency.nearest}
        </h2>
        <FindCare
          t={t}
          lang={lang}
          mode="emergency"
          handlers={findHandlers}
          defaultArea={prefs.area}
          defaultWheelchair={false}
          savedRefs={savedRefs}
          onSaved={savedFromMap}
        />
      </div>
      <div
        id="panel-doctors"
        role="tabpanel"
        aria-labelledby="tab-doctors"
        hidden={tab !== "doctors"}
      >
        <Doctors
          t={t}
          lang={lang}
          doctors={doctors}
          specialtyNames={specialtyNames}
          savedRefs={savedRefs}
          handlers={{
            request: requestAppointmentAction,
            save: saveDoctorAction,
          }}
          onRequested={setAppointments}
          onSaved={(doctorId, id) => {
            const d = doctors.find((x) => x.id === doctorId);
            if (d)
              addSaved({
                id,
                kind: "doctor",
                ref: doctorId,
                name: d.name,
                address: d.workplace,
                phone: null,
                lat: null,
                lon: null,
                emergency: false,
                savedAt: new Date().toISOString(),
              });
          }}
        />
      </div>
      <div
        id="panel-mine"
        role="tabpanel"
        aria-labelledby="tab-mine"
        hidden={tab !== "mine"}
      >
        <MyCare
          t={t}
          lang={lang}
          appointments={appointments}
          places={places}
          prefs={prefs}
          news={news}
          handlers={{
            cancel: cancelAppointmentAction,
            forget: forgetPlaceAction,
            savePrefs: saveNavPrefsAction,
          }}
          onAppointments={setAppointments}
          onForgot={(id) =>
            setPlaces((list) => list.filter((p) => p.id !== id))
          }
          onSeen={() => {
            const now = new Date().toISOString();
            writeSeen(now);
          }}
        />
      </div>
    </div>
  );
}
