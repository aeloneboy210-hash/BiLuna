"use client";

import { useState } from "react";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/i18n/lang";
import { PharmacyHandlersContext } from "./handlers";
import {
  makeLabPharmacy,
  sampleDesk,
  sampleInbox,
  sampleStock,
} from "./lab-pharmacy";
import { StockEditor } from "./Stock";
import { PharmacistDesk } from "./PharmacistDesk";
import { PharmacyDesk } from "./PharmacyDesk";

/** The two desks with made-up questions and lists, working only in this browser tab (preview links only). */
export function LabDesk({
  kind,
  p,
  danger,
  lang,
}: {
  kind: "pharmacist" | "pharmacy";
  p: Dictionary["pharmacy"];
  danger: Dictionary["health"]["danger"];
  lang: Lang;
}) {
  const [handlers] = useState(() => makeLabPharmacy(lang));
  const [desk] = useState(sampleDesk);
  const [inbox] = useState(sampleInbox);
  const [stock] = useState(sampleStock);
  return (
    <PharmacyHandlersContext.Provider value={handlers}>
      {kind === "pharmacist" ? (
        <PharmacistDesk
          t={p.desk}
          tag={p.ask.pharmacistTag}
          replyErrors={p.ask.replyErrors}
          danger={danger}
          lang={lang}
          initial={desk}
        />
      ) : (
        <>
          <PharmacyDesk
            t={p.desk}
            status={p.send.status}
            lang={lang}
            initial={inbox}
          />
          <section className="flex flex-col gap-3 border-t border-line pt-6">
            <h2 className="text-xl font-semibold">{p.stockDesk.title}</h2>
            <p className="text-sm text-body">{p.stockDesk.intro}</p>
            <StockEditor t={p.stockDesk} lang={lang} initial={stock} />
          </section>
        </>
      )}
    </PharmacyHandlersContext.Provider>
  );
}
