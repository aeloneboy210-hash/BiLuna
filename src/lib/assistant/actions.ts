"use server";

import { revalidatePath } from "next/cache";
import { requirePortal } from "@/lib/auth/require-portal";
import { parseMedicineForm } from "@/lib/medicine/logic";
import { addMedicine } from "@/lib/medicine/store";

/**
 * Adds a medicine from a chat card after the person pressed "Add": only the name, dose words and times they wrote.
 * The Medicine page's own checks apply.
 */
export async function addMedicineFromChatAction(
  name: string,
  dose: string,
  times: string[],
): Promise<"ok" | "invalid" | "limit" | "failed"> {
  await requirePortal("patient");
  const form = new FormData();
  form.set("name", String(name ?? ""));
  form.set("instructions", String(dose ?? ""));
  for (const t of Array.isArray(times) ? times.slice(0, 6) : [])
    form.append("times", String(t));
  const parsed = parseMedicineForm(form);
  if (!parsed.ok) return "invalid";
  const saved = await addMedicine(parsed.medicine);
  if (saved === "ok") revalidatePath("/patient/medicine");
  return saved === "ok" ? "ok" : saved === "limit" ? "limit" : "failed";
}
