import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

/** Navigator's reads and writes against a stand-in database with the real function and argument names (0041). */
const SIGNATURES: Record<string, string[]> = {
  my_appointments: [],
  request_appointment: ["p_doctor", "p_reason", "p_day", "p_part", "p_mode"],
  cancel_appointment: ["p_id"],
  doctor_appointments: [],
  answer_appointment: ["p_id", "p_confirm", "p_at", "p_note"],
  save_place: [
    "p_kind",
    "p_ref",
    "p_name",
    "p_address",
    "p_phone",
    "p_lat",
    "p_lon",
    "p_emergency",
  ],
};
let replies: Record<
  string,
  { data?: unknown; error?: { message: string } | null }
> = {};
const calls: { fn: string; args: Record<string, unknown> }[] = [];
let upserted: Record<string, unknown> | null = null;
const client = {
  rpc: async (fn: string, args: Record<string, unknown> = {}) => {
    const expected = SIGNATURES[fn];
    if (!expected) throw new Error(`no such database function: ${fn}`);
    expect(Object.keys(args).sort()).toEqual([...expected].sort());
    calls.push({ fn, args });
    return {
      data: replies[fn]?.data ?? null,
      error: replies[fn]?.error ?? null,
    };
  },
  auth: { getUser: async () => ({ data: { user: { id: "me" } } }) },
  from: (table: string) => ({
    upsert: async (row: Record<string, unknown>) => {
      upserted = { table, ...row };
      return { error: null };
    },
  }),
};
vi.mock("@/lib/health/chat-store", () => ({ db: async () => client }));
vi.mock("@/lib/consult/store", () => ({
  doctorsToShareWith: async () => [
    {
      id: "d1",
      name: "Dr. A",
      specialty: "medicine",
      workplace: "X",
      languages: ["en"],
      bio: null,
    },
    {
      id: "d2",
      name: "Dr. Waiting",
      specialty: null,
      workplace: null,
      languages: [],
      bio: null,
    },
  ],
}));

const S = await import("@/lib/navigator/store");

beforeEach(() => {
  replies = {};
  calls.length = 0;
  upserted = null;
});

describe("navigator store", () => {
  it("lists only doctors whose checked details are visible", async () => {
    expect((await S.navigatorDoctors()).map((d) => d.id)).toEqual(["d1"]);
  });
  it("requests are sent with the database names, and refusals become plain errors", async () => {
    replies.request_appointment = { data: "id" };
    expect(
      await S.requestAppointment({
        doctorId: "d1",
        reason: "Headache",
        day: "2026-12-14",
        part: "any",
        mode: "online",
      }),
    ).toEqual({ ok: true });
    expect(calls[0].args).toEqual({
      p_doctor: "d1",
      p_reason: "Headache",
      p_day: "2026-12-14",
      p_part: "any",
      p_mode: "online",
    });
    replies.request_appointment = { error: { message: "already_requested" } };
    expect(
      await S.requestAppointment({
        doctorId: "d1",
        reason: "Headache",
        day: "2026-12-14",
        part: "any",
        mode: "online",
      }),
    ).toEqual({ ok: false, error: "already" });
  });
  it("requests are shaped for the screen", async () => {
    replies.my_appointments = {
      data: [
        {
          id: "a",
          doctor_id: "d1",
          doctor_name: "Dr. A",
          specialty: "medicine",
          workplace: "X",
          reason: "Headache",
          preferred_day: "2026-12-14",
          preferred_part: "morning",
          mode: "in_person",
          status: "confirmed",
          confirmed_for: "2026-12-14T04:00:00Z",
          doctor_note: "Bring reports",
          created_at: "c",
          updated_at: "u",
        },
      ],
    };
    expect((await S.myAppointments())[0]).toMatchObject({
      doctorName: "Dr. A",
      status: "confirmed",
      confirmedFor: "2026-12-14T04:00:00Z",
      doctorNote: "Bring reports",
    });
  });
  it("the doctor's answer: confirm with a time, or decline; refusals named", async () => {
    expect(
      await S.answerRequest("a", true, "2026-12-14T04:00:00Z", "ok"),
    ).toEqual({ ok: true });
    expect(calls[0].args).toEqual({
      p_id: "a",
      p_confirm: true,
      p_at: "2026-12-14T04:00:00Z",
      p_note: "ok",
    });
    replies.answer_appointment = { error: { message: "bad_time" } };
    expect(await S.answerRequest("a", true, null, "")).toEqual({
      ok: false,
      error: "badTime",
    });
  });
  it("a saved place outside Bangladesh keeps no position; a doctor never has one", async () => {
    replies.save_place = { data: "saved-id" };
    const place = {
      id: "way/1",
      kind: "hospital" as const,
      name: "H",
      lat: 28.6,
      lon: 77.2,
      distance: 1,
      phone: "",
      address: "",
      hours: "",
      allDay: false,
      emergency: "yes" as const,
      wheelchair: null,
      mapDate: null,
    };
    expect(await S.savePlace(place)).toBe("saved-id");
    expect(calls[0].args).toMatchObject({
      p_kind: "hospital",
      p_ref: "way/1",
      p_lat: null,
      p_lon: null,
      p_emergency: true,
    });
    await S.savePlace({ ...place, lat: 23.8, lon: 90.4 });
    expect(calls[1].args).toMatchObject({ p_lat: 23.8, p_lon: 90.4 });
    await S.saveDoctor({ id: "d1", name: "Dr. A", workplace: "X" });
    expect(calls[2].args).toMatchObject({
      p_kind: "doctor",
      p_ref: "d1",
      p_lat: null,
      p_lon: null,
    });
    replies.save_place = { error: { message: "too_many" } };
    expect(await S.savePlace(place)).toBeNull();
  });
  it("settings are saved as the signed-in person", async () => {
    expect(await S.saveNavPrefs({ area: "Mirpur", wheelchair: true })).toBe(
      true,
    );
    expect(upserted).toMatchObject({
      table: "navigator_prefs",
      owner_id: "me",
      area: "Mirpur",
      wheelchair: true,
    });
  });
});
