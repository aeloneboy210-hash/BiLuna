import "server-only";
import { askAi } from "@/lib/academy/ai";
import { runChat } from "@/lib/academy/core";
import { searchPapers } from "@/lib/academy/fetch";
import { lookupName, listAlerts } from "@/lib/dgda/store";
import { dgdaKey } from "@/lib/dgda/logic";
import { medicinePrices } from "@/lib/economics/store";
import type { Lang } from "@/lib/i18n/lang";
import {
  dhakaDay,
  dhakaTime,
  nextDose,
  scheduleForDay,
} from "@/lib/medicine/logic";
import { listMedicines, recentDoseLogs } from "@/lib/medicine/store";
import { findArea, findCare } from "@/lib/navigator/places-server";
import { navigatorDoctors } from "@/lib/navigator/store";
import { searchStock } from "@/lib/pharmacy/store";
import {
  cardLead,
  cardTag,
  intentRequest,
  parseIntent,
  type Card,
  type Intent,
} from "./intent";

/** Works out the request with the AI; null when the AI is busy or the message is not a request after all. */
export async function readIntent(text: string): Promise<Intent | null> {
  const req = intentRequest(text);
  const r = await askAi(req.system, req.user);
  if (!r.ok) return null;
  const intent = parseIntent(r.text);
  return intent && intent.tool !== "none" ? intent : null;
}

const t = (lang: Lang, en: string, bn: string) => (lang === "bn" ? bn : en);

/**
 * Runs the feature for a request and returns BiLuna's reply: a short line and a card. null means "let the normal
 * health chat answer" (the feature failed or found nothing it can show as a card).
 */
export async function runTool(
  intent: Intent,
  lang: Lang,
): Promise<string | null> {
  const card = await cardFor(intent, lang);
  if (!card) return null;
  if (card.kind === "answer_text") return card.text;
  const lead = cardLead(card, lang);
  return `${lead}\n${cardTag(card)}`;
}

type AnswerOut = { kind: "answer_text"; text: string };

async function cardFor(
  i: Intent,
  lang: Lang,
): Promise<Card | AnswerOut | null> {
  switch (i.tool) {
    case "price": {
      const lines = await medicinePrices(i.medicine);
      if (lines === null) return null;
      return {
        kind: "prices",
        medicine: i.medicine,
        lines: lines.slice(0, 10).map((l) => ({
          kind: l.kind,
          name: l.name,
          price: l.price,
          source: l.source,
          date: l.date,
          where: l.pharmacy
            ? `${l.pharmacy.name}, ${l.pharmacy.area}`
            : undefined,
        })),
      };
    }
    case "find_care": {
      if (!i.area) return { kind: "find", search: i.kind };
      const point = await findArea(i.area);
      if (!point) return { kind: "find", search: i.kind };
      const places = await findCare(point.lat, point.lon, i.kind, lang);
      if (!places) return { kind: "find", search: i.kind };
      return {
        kind: "places",
        area: point.label,
        search: i.kind,
        at: new Date().toISOString(),
        places: places
          .slice(0, 6)
          .map((p) => ({
            name: p.name,
            distance: p.distance,
            phone: p.phone,
            lat: p.lat,
            lon: p.lon,
            emergency: p.emergency === "yes",
          })),
      };
    }
    case "doctors": {
      const doctors = await navigatorDoctors();
      return {
        kind: "doctors",
        doctors: doctors
          .slice(0, 6)
          .map((d) => ({
            id: d.id,
            name: d.name,
            specialty: d.specialty,
            workplace: d.workplace,
          })),
      };
    }
    case "doses": {
      const today = dhakaDay();
      const [medicines, logs] = await Promise.all([
        listMedicines(),
        recentDoseLogs(),
      ]);
      const rows = scheduleForDay(medicines, logs, today);
      const next = nextDose(rows, dhakaTime());
      return {
        kind: "doses",
        rows: rows.map((r) => ({
          name: r.name,
          slot: r.slot,
          status: r.status,
        })),
        next: next ? { name: next.name, slot: next.slot } : null,
      };
    }
    case "add_medicine":
      // Only what the person wrote: the name, their dose words and the times they said. They check it before saving.
      return {
        kind: "confirm_medicine",
        name: i.medicine,
        dose: i.dose,
        times: i.times,
      };
    case "ask_pharmacist":
      return { kind: "confirm_pharmacist", question: i.question };
    case "stock": {
      const hits = await searchStock(i.medicine);
      if (hits === null) return null;
      return {
        kind: "stock",
        medicine: i.medicine,
        hits: hits
          .slice(0, 8)
          .map((h) => ({
            pharmacy: h.pharmacy.name,
            area: h.pharmacy.area,
            phone: h.pharmacy.phone,
            name: h.name,
            price: h.price,
            inStock: h.inStock,
            updatedAt: h.updatedAt,
          })),
      };
    }
    case "dgda": {
      const rows = await lookupName(i.medicine);
      if (rows === null) return null;
      return {
        kind: "dgda",
        medicine: i.medicine,
        rows: rows
          .slice(0, 8)
          .map((r) => ({
            tradeName: r.tradeName,
            generic: r.generic,
            form: r.form,
            company: r.company,
            dar: r.dar,
          })),
      };
    }
    case "recall": {
      const key = dgdaKey(i.medicine);
      const alerts = (await listAlerts()).filter(
        (a) =>
          key.length >= 3 &&
          (dgdaKey(a.product).includes(key) ||
            dgdaKey(a.generic).includes(key)),
      );
      return {
        kind: "recall",
        medicine: i.medicine,
        alerts: alerts
          .slice(0, 6)
          .map((a) => ({
            product: a.product,
            reason: a.reason,
            issuedOn: a.issuedOn,
            source: a.source,
            action: a.action,
          })),
      };
    }
    case "papers": {
      const papers = await searchPapers(i.query);
      if (papers === null) return null;
      return {
        kind: "papers",
        query: i.query,
        papers: papers.slice(0, 5).map((p) => ({
          title: p.title,
          url: p.url,
          year: p.year,
          venue: p.venue,
          authors:
            p.authors.slice(0, 3).join(", ") +
            (p.authors.length > 3 ? " et al." : ""),
        })),
      };
    }
    case "open":
      return i.feature ? { kind: "open", feature: i.feature } : null;
    case "help":
      return { kind: "help" };
    case "answer": {
      // A general question answered the Academy way: its level, the best-supported answer, other answers, sources.
      // The person's message already counted in today's allowance, so this does not count again.
      const r = await runChat(i.query, "auto", [], lang, async () => "ok");
      if (!r.ok) return null;
      const card: Card = {
        kind: "answer",
        level: r.answer.level,
        others: r.answer.others
          .slice(0, 3)
          .map((o) => ({ text: o.text, why: o.why })),
        sources: r.sources
          .slice(0, 6)
          .map((s) => ({ title: s.title, url: s.url, kind: s.kind })),
      };
      const text = `${r.answer.best.text}${r.answer.best.why ? `\n\n${t(lang, "Why this answer: ", "কেন এই উত্তর: ")}${r.answer.best.why}` : ""}`;
      return { kind: "answer_text", text: `${text}\n${cardTag(card)}` };
    }
    case "none":
      return null;
  }
}
