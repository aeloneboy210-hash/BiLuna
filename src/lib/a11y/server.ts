import "server-only";
import { cookies } from "next/headers";
import { A11Y_COOKIE, parseA11y, type A11yKey } from "./prefs";

export async function getA11y(): Promise<A11yKey[]> {
  return parseA11y((await cookies()).get(A11Y_COOKIE)?.value);
}
