import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

/** Navigator and the doctor's appointment requests rendered to HTML in English and Bangla. */
import { createElement } from "react";
import { renderToString } from "react-dom/server";

let lang: "en" | "bn" = "en";
vi.mock("@/lib/auth/require-portal", () => ({
  requirePortal: async () => ({
    role: "patient",
    displayName: "Amina",
    isDemo: false,
    consented: true,
    lang: null,
    twoStep: false,
    needsTwoStep: false,
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: () => {},
  notFound: () => {},
  useRouter: () => ({ refresh: () => {}, replace: () => {} }),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/i18n/server", async () => {
  const { dictionaries } = await import("@/lib/i18n/dictionaries");
  return { getDict: async () => ({ dict: dictionaries[lang], lang }) };
});
vi.mock("@/lib/navigator/store", () => ({
  navigatorDoctors: async () => [
    {
      id: "11111111-1111-4111-8111-111111111111",
      name: "Dr. Karim",
      specialty: "medicine",
      workplace: "Test Hospital",
      languages: ["bn"],
      bio: "Hello",
    },
  ],
  myAppointments: async () => [
    {
      id: "a",
      doctorId: "11111111-1111-4111-8111-111111111111",
      doctorName: "Dr. Karim",
      specialty: "medicine",
      workplace: "Test Hospital",
      reason: "Headache for a week",
      preferredDay: "2026-12-20",
      preferredPart: "morning",
      mode: "in_person",
      status: "requested",
      confirmedFor: null,
      doctorNote: null,
      createdAt: "2026-12-12T00:00:00Z",
      updatedAt: "2026-12-12T00:00:00Z",
    },
  ],
  savedPlaces: async () => [
    {
      id: "p1",
      kind: "hospital",
      ref: "way/1",
      name: "Dhaka Medical College Hospital",
      address: "Bakshibazar",
      phone: "+880 2-55165088",
      lat: 23.72,
      lon: 90.4,
      emergency: true,
      savedAt: "s",
    },
  ],
  navPrefs: async () => ({ area: "Mirpur, Dhaka", wheelchair: false }),
}));

import { AppointmentRequests } from "@/components/navigator/AppointmentRequests";
import { dictionaries } from "@/lib/i18n/dictionaries";
import NavigatorPage from "@/app/(portal)/patient/navigator/page";

const text = (s: string) =>
  s
    .replace(/<!-- -->/g, "")
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"');

describe.each(["en", "bn"] as const)("in %s", (l) => {
  const t = dictionaries[l].navigator;
  beforeEach(() => {
    lang = l;
  });
  it("the Navigator page: 999 first, the four parts, doctors with the checked badge, requests and saved places", async () => {
    const out = text(
      renderToString(
        (await NavigatorPage({
          searchParams: Promise.resolve({}),
        })) as ReturnType<typeof createElement>,
      ),
    );
    expect(out).toContain(t.title);
    expect(out.indexOf(t.sos.call)).toBeGreaterThan(-1);
    expect(out.indexOf(t.sos.call)).toBeLessThan(out.indexOf(t.tabs.find));
    expect(out).toContain('href="tel:999"');
    for (const tab of Object.values(t.tabs)) expect(out).toContain(tab);
    expect(out).toContain(t.emergency.title);
    expect(out).toContain("Dr. Karim");
    expect(out).toContain(t.doctors.checked);
    expect(out).toContain(t.doctors.intro);
    expect(out).toContain(t.mine.status.requested);
    expect(out).toContain("Headache for a week");
    expect(out).toContain("Dhaka Medical College Hospital");
    expect(out).toContain("Mirpur, Dhaka");
    expect(out).not.toContain("16263");
  });
  it("the doctor's requests: waiting count, the patient's words, confirm and decline", () => {
    const out = text(
      renderToString(
        createElement(AppointmentRequests, {
          t,
          lang: l,
          requests: [
            {
              id: "r1",
              patientName: "Amina",
              reason: "Fever for two days",
              preferredDay: "2026-12-20",
              preferredPart: "evening",
              mode: "online",
              status: "requested",
              confirmedFor: null,
              doctorNote: null,
              createdAt: "c",
              updatedAt: "u",
            },
          ],
        }),
      ),
    );
    expect(out).toContain(t.doctorSide.title);
    expect(out).toContain(t.doctorSide.newCount);
    expect(out).toContain("Amina");
    expect(out).toContain("Fever for two days");
    expect(out).toContain(t.doctorSide.confirm);
    expect(out).toContain(t.doctorSide.decline);
    expect(out).toContain(t.form.modes.online);
  });
});

describe("both languages have every Navigator word", () => {
  const keys = (o: unknown, p = ""): string[] =>
    o && typeof o === "object"
      ? Object.entries(o).flatMap(([k, v]) =>
          typeof v === "string" ? [`${p}${k}`] : keys(v, `${p}${k}.`),
        )
      : [];
  it("same keys, none empty, Bangla uses আপনি not তুমি", () => {
    const en = keys(dictionaries.en.navigator).sort();
    expect(keys(dictionaries.bn.navigator).sort()).toEqual(en);
    const bn = JSON.stringify(dictionaries.bn.navigator);
    expect(bn).not.toMatch(/তুমি|তোমার/);
    expect(bn).not.toContain('""');
  });
});
