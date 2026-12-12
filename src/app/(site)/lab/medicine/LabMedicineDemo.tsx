"use client";

import { useState } from "react";
import {
  MedicineHandlersContext,
  type MedicineHandlers,
} from "@/components/medicine/MedicineClient";
import {
  MedicineView,
  type OfficialPart,
} from "@/components/medicine/MedicineView";
import { PharmacyHandlersContext } from "@/components/pharmacy/handlers";
import {
  LAB_PHARMACIES,
  makeLabPharmacy,
} from "@/components/pharmacy/lab-pharmacy";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/i18n/lang";
import { newFromBackup } from "@/lib/medicine/backup";
import { parsePurchaseForm, type Purchase } from "@/lib/medicine/costs";
import {
  dhakaDay,
  dhakaTime,
  parseMedicineForm,
  scheduleForDay,
  supplyEstimate,
  type DoseLog,
  type Medicine,
} from "@/lib/medicine/logic";
import type { Helper, Invite } from "@/lib/medicine/store";

/**
 * The Medicine page with every button working, but only in this browser tab: nothing is sent or saved, and a
 * reload starts again from the made-up medicines. Preview links only.
 */
export function LabMedicineDemo({
  t,
  official,
  pt,
  danger,
  lang,
  initialMedicines,
  initialLogs,
  initialPurchases = [],
  allergies,
}: {
  t: Dictionary["medicine"];
  official: OfficialPart;
  pt: Dictionary["pharmacy"];
  danger: Dictionary["health"]["danger"];
  lang: Lang;
  initialMedicines: Medicine[];
  initialLogs: DoseLog[];
  initialPurchases?: Purchase[];
  allergies: string;
}) {
  const [medicines, setMedicines] = useState(initialMedicines);
  const [pharmacyHandlers] = useState(() => makeLabPharmacy(lang));
  const [logs, setLogs] = useState(initialLogs);
  const [purchases, setPurchases] = useState(initialPurchases);
  const today = dhakaDay();
  // Family helper, made up: one invitation from a sample relative, whose medicines appear once it is accepted.
  const [helpers, setHelpers] = useState<Helper[]>([]);
  const [invites, setInvites] = useState<Invite[]>([
    {
      id: "00000000-0000-4000-8000-0000000000aa",
      patientName: "Rahima (sample)",
      patientUsername: "rahima_sample",
    },
  ]);
  const [helpingOn, setHelpingOn] = useState(false);
  const [username, setUsernameState] = useState<string | null>(null);
  const relativeMeds: Medicine[] = [
    {
      id: "00000000-0000-4000-8000-0000000000b1",
      name: "Amdocal",
      ingredient: "Amlodipine",
      strength: "5 mg",
      instructions: "1+0+0",
      times: ["09:00"],
      unitsPerDose: 1,
      quantity: null,
      quantityAt: null,
      prescribedBy: "",
      startedOn: today,
      stoppedOn: null,
    },
    {
      id: "00000000-0000-4000-8000-0000000000b2",
      name: "Comet",
      ingredient: "Metformin",
      strength: "500 mg",
      instructions: "1+0+1, after meals",
      times: ["09:00", "21:00"],
      unitsPerDose: 1,
      quantity: null,
      quantityAt: null,
      prescribedBy: "",
      startedOn: today,
      stoppedOn: null,
    },
  ];
  const family = {
    username,
    helpers,
    invites,
    helping: helpingOn
      ? [
          {
            person: {
              patientId: "sample-relative",
              name: "Rahima (sample)",
              username: "rahima_sample",
              helperRowId: "00000000-0000-4000-8000-0000000000aa",
            },
            schedule: scheduleForDay(relativeMeds, logs, today),
          },
        ]
      : [],
  };

  const handlers: MedicineHandlers = {
    chat: "/lab/chat",
    async save(prev, fd) {
      const parsed = parseMedicineForm(fd);
      if (!parsed.ok) return { status: "invalid", key: prev.key };
      const id = fd.get("id");
      if (typeof id === "string" && id) {
        setMedicines((ms) =>
          ms.map((m) =>
            m.id === id
              ? {
                  ...m,
                  ...parsed.medicine,
                  quantityAt:
                    parsed.medicine.quantity !== m.quantity
                      ? new Date().toISOString()
                      : m.quantityAt,
                }
              : m,
          ),
        );
      } else {
        if (medicines.length >= 30) return { status: "limit", key: prev.key };
        const m: Medicine = {
          ...parsed.medicine,
          id: crypto.randomUUID(),
          quantityAt:
            parsed.medicine.quantity === null ? null : new Date().toISOString(),
          startedOn: today,
          stoppedOn: null,
        };
        setMedicines((ms) => [...ms, m]);
      }
      return { status: "saved", key: prev.key + 1 };
    },
    async recordDose(medicineId, day, slot, status) {
      setLogs((ls) => [
        ...ls.filter(
          (l) =>
            !(l.medicineId === medicineId && l.day === day && l.slot === slot),
        ),
        { medicineId, day, slot, status },
      ]);
      return true;
    },
    async stop(id, stopped) {
      setMedicines((ms) =>
        ms.map((m) =>
          m.id === id ? { ...m, stoppedOn: stopped ? today : null } : m,
        ),
      );
      return true;
    },
    async savePurchase(prev, fd) {
      const parsed = parsePurchaseForm(fd, today);
      if (!parsed.ok) return { status: "invalid", key: prev.key };
      setPurchases((ps) =>
        [{ ...parsed.purchase, id: crypto.randomUUID() }, ...ps].sort((a, b) =>
          b.boughtOn.localeCompare(a.boughtOn),
        ),
      );
      const added = parsed.purchase.quantity;
      if (parsed.addToSupply && parsed.purchase.medicineId && added) {
        setMedicines((ms) =>
          ms.map((m) =>
            m.id === parsed.purchase.medicineId
              ? {
                  ...m,
                  quantity: (supplyEstimate(m, logs)?.remaining ?? 0) + added,
                  quantityAt: new Date().toISOString(),
                }
              : m,
          ),
        );
      }
      return { status: "saved", key: prev.key + 1 };
    },
    async delPurchase(id) {
      setPurchases((ps) => ps.filter((p) => p.id !== id));
      return true;
    },
    async restore(items) {
      const fresh = newFromBackup(medicines, items).slice(
        0,
        Math.max(0, 30 - medicines.length),
      );
      setMedicines((ms) => [
        ...ms,
        ...fresh.map((r) => ({
          name: r.name,
          ingredient: r.ingredient,
          strength: r.strength,
          instructions: r.instructions,
          times: r.times,
          unitsPerDose: r.unitsPerDose,
          quantity: r.quantity,
          prescribedBy: r.prescribedBy,
          id: crypto.randomUUID(),
          quantityAt: r.quantity === null ? null : new Date().toISOString(),
          startedOn: today,
          stoppedOn: r.stopped ? today : null,
        })),
      ]);
      return fresh.length;
    },
    async readRx(file) {
      const res = await fetch("/lab/medicine/rx", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ file }),
      });
      if (!res.ok) return { ok: false, error: "error" };
      return res.json();
    },
    async saveDrafts(drafts) {
      const room = Math.max(0, 30 - medicines.length);
      const toAdd = drafts.slice(0, room).filter((d) => d.name.trim());
      setMedicines((ms) => [
        ...ms,
        ...toAdd.map((d) => ({
          id: crypto.randomUUID(),
          name: d.name.trim().slice(0, 80),
          ingredient: d.ingredient,
          strength: d.strength,
          instructions: d.instructions,
          times: [
            ...new Set(
              d.times.filter((x) => /^([01]\d|2[0-3]):[0-5]\d$/.test(x)),
            ),
          ].sort(),
          unitsPerDose: d.unitsPerDose,
          quantity: null,
          quantityAt: null,
          prescribedBy: d.prescribedBy,
          startedOn: today,
          stoppedOn: d.endsOn,
        })),
      ]);
      return toAdd.length;
    },
    // Made-up prices for the demo; the real page asks the database (at least 3 people, never who).
    async prices(q) {
      const sample = [
        {
          item: "napa 500mg",
          people: 12,
          purchases: 19,
          typical: 1.2,
          low: 1,
          high: 1.5,
        },
        {
          item: "seclo 20mg",
          people: 7,
          purchases: 9,
          typical: 5,
          low: 4.5,
          high: 6,
        },
        {
          item: "ace plus 500mg",
          people: 4,
          purchases: 4,
          typical: 2.5,
          low: 2.5,
          high: 3,
        },
      ];
      const k = q
        .toLowerCase()
        .replace(/\s+/g, " ")
        .replace(/(\d)\s+(mg|mcg|g|ml)\b/g, "$1$2")
        .trim();
      return sample.filter(
        (r) => r.item.startsWith(k) || k.startsWith(r.item.split(" ")[0]),
      );
    },
    async packPrices(q) {
      const res = await fetch("/lab/medicine/pack-prices", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ q }),
      });
      return res.ok ? res.json() : null;
    },
    async pharmacies(lat, lon, l) {
      const res = await fetch("/lab/medicine/pharmacies", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lat, lon, lang: l }),
      });
      if (!res.ok) return null;
      return (await res.json()).result;
    },
    async inviteHelper(prev, fd) {
      // The demo has one made-up account to invite: @family_sample.
      const u = String(fd.get("username") ?? "")
        .trim()
        .replace(/^@/, "")
        .toLowerCase();
      if (!/^[a-z][a-z0-9._]{2,19}$/.test(u))
        return { status: "invalid", key: prev.key };
      if (u === username) return { status: "self", key: prev.key };
      if (u !== "family_sample") return { status: "notFound", key: prev.key };
      if (helpers.some((x) => x.username === u))
        return { status: "exists", key: prev.key };
      setHelpers((hs) => [
        ...hs,
        {
          id: crypto.randomUUID(),
          username: u,
          email: null,
          status: "invited",
          acceptedAt: null,
        },
      ]);
      return { status: "sent", key: prev.key + 1, to: u };
    },
    async setUsername(prev, fd) {
      const u = String(fd.get("username") ?? "")
        .trim()
        .replace(/^@/, "")
        .toLowerCase();
      if (!/^[a-z][a-z0-9._]{2,19}$/.test(u) || /[._]{2}|[._]$/.test(u))
        return { status: "invalid", key: prev.key };
      if (u === "family_sample" || u === "rahima_sample")
        return { status: "taken", key: prev.key };
      setUsernameState(u);
      return { status: "ok", key: prev.key + 1 };
    },
    async removeHelper(id) {
      if (id === "00000000-0000-4000-8000-0000000000aa") setHelpingOn(false);
      setHelpers((hs) => hs.filter((x) => x.id !== id));
      return true;
    },
    async answerInvite(id, accept) {
      setInvites((is) => is.filter((i) => i.id !== id));
      if (accept) setHelpingOn(true);
      return true;
    },
    async del(id) {
      setMedicines((ms) => ms.filter((m) => m.id !== id));
      setLogs((ls) => ls.filter((l) => l.medicineId !== id));
      return true;
    },
  };

  return (
    <MedicineHandlersContext.Provider value={handlers}>
      <PharmacyHandlersContext.Provider value={pharmacyHandlers}>
        <MedicineView
          t={t}
          lang={lang}
          medicines={medicines}
          logs={logs}
          purchases={purchases}
          family={family}
          official={official}
          pharmacy={{
            t: pt,
            danger,
            questions: [],
            requests: [],
            pharmacies: LAB_PHARMACIES,
            joined: { pharmacist: true, pharmacy: true },
            deskLinks: {
              pharmacist: "/lab/pharmacist-desk",
              pharmacy: "/lab/pharmacy-desk",
            },
          }}
          allergies={allergies}
          today={today}
          nowHm={dhakaTime()}
        />
      </PharmacyHandlersContext.Provider>
    </MedicineHandlersContext.Provider>
  );
}
