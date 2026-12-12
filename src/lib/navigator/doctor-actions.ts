"use server";

import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/auth/require-portal";
import { confirmTime, type AnswerError, type DoctorRequest } from "./logic";
import { answerRequest, doctorRequests } from "./store";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A doctor confirms a time (date and time in Bangladesh time) or declines. Only this confirmation makes an appointment
 * confirmed; the database checks again that the request is addressed to this checked doctor.
 */
export async function answerRequestAction(
  id: string,
  confirm: boolean,
  date: string,
  time: string,
  note: string,
): Promise<
  { ok: true; list: DoctorRequest[] } | { ok: false; error: AnswerError }
> {
  await requirePortal("doctor");
  if (!UUID.test(String(id))) return { ok: false, error: "notFound" };
  const text = String(note ?? "").trim();
  if (text.length > 300) return { ok: false, error: "badNote" };
  let at: string | null = null;
  if (confirm === true) {
    at = confirmTime(String(date ?? ""), String(time ?? ""));
    if (!at) return { ok: false, error: "badTime" };
  }
  const res = await answerRequest(id, confirm === true, at, text);
  if (!res.ok) return res;
  revalidatePath("/doctor");
  return { ok: true, list: await doctorRequests() };
}
