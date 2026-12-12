import { describe, expect, it } from "vitest";
import {
  addDays,
  checkRequest,
  confirmTime,
  dhakaToday,
  isPast,
  newsSince,
  parseNavTab,
  requestError,
  sortJourney,
  type Appointment,
} from "@/lib/navigator/logic";

const DOC = "11111111-1111-4111-8111-111111111111";
const base: Appointment = {
  id: "a",
  doctorId: DOC,
  doctorName: "Dr. A",
  specialty: "medicine",
  workplace: "X",
  reason: "Headache",
  preferredDay: "2026-12-15",
  preferredPart: "morning",
  mode: "in_person",
  status: "requested",
  confirmedFor: null,
  doctorNote: null,
  createdAt: "2026-12-12T00:00:00Z",
  updatedAt: "2026-12-12T00:00:00Z",
};

describe("dates in Dhaka", () => {
  it("today in Dhaka, even late in the UTC day", () => {
    expect(dhakaToday(new Date("2026-12-12T19:30:00Z"))).toBe("2026-12-13");
    expect(dhakaToday(new Date("2026-12-12T10:00:00Z"))).toBe("2026-12-12");
  });
  it("adds days across months", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
  });
});

describe("checking a request before it is sent", () => {
  const ok = {
    doctorId: DOC,
    reason: "  Headache   for a week ",
    day: "2026-12-13",
    part: "any",
    mode: "online",
  };
  it("a good request passes, with the reason tidied", () => {
    expect(checkRequest(ok, "2026-12-12")).toEqual({
      ok: true,
      value: { ...ok, reason: "Headache for a week" },
    });
  });
  it("refuses a short reason, a past or far day, unknown choices and a bad doctor id", () => {
    expect(checkRequest({ ...ok, reason: "hi" }, "2026-12-12")).toEqual({
      ok: false,
      error: "badReason",
    });
    expect(checkRequest({ ...ok, day: "2026-12-11" }, "2026-12-12")).toEqual({
      ok: false,
      error: "badDay",
    });
    expect(
      checkRequest({ ...ok, day: addDays("2026-12-12", 61) }, "2026-12-12"),
    ).toEqual({ ok: false, error: "badDay" });
    expect(checkRequest({ ...ok, part: "night" }, "2026-12-12")).toEqual({
      ok: false,
      error: "badPart",
    });
    expect(checkRequest({ ...ok, mode: "video" }, "2026-12-12")).toEqual({
      ok: false,
      error: "badMode",
    });
    expect(checkRequest({ ...ok, doctorId: "x" }, "2026-12-12")).toEqual({
      ok: false,
      error: "noDoctor",
    });
  });
  it("database refusals become plain errors", () => {
    expect(requestError("already_requested")).toBe("already");
    expect(requestError("too_many")).toBe("tooMany");
    expect(requestError("something else")).toBe("failed");
    expect(requestError(undefined)).toBe("failed");
  });
});

describe("the doctor's confirmed time", () => {
  const now = new Date("2026-12-12T04:00:00Z"); // 10:00 in Dhaka
  it("is read as Bangladesh time", () => {
    expect(confirmTime("2026-12-13", "10:30", now)).toBe(
      "2026-12-13T04:30:00.000Z",
    );
  });
  it("must be in the future and within 90 days", () => {
    expect(confirmTime("2026-12-12", "09:00", now)).toBeNull();
    expect(confirmTime("2027-06-01", "10:00", now)).toBeNull();
    expect(confirmTime("bad", "10:00", now)).toBeNull();
    expect(confirmTime("2026-12-13", "25:99", now)).toBeNull();
  });
});

describe("the journey", () => {
  const confirmed = {
    ...base,
    id: "c",
    status: "confirmed" as const,
    confirmedFor: "2026-12-20T04:00:00Z",
    updatedAt: "2026-12-12T05:00:00Z",
  };
  const earlier = {
    ...base,
    id: "e",
    status: "confirmed" as const,
    confirmedFor: "2026-12-14T04:00:00Z",
    updatedAt: "2026-12-12T03:00:00Z",
  };
  const declined = {
    ...base,
    id: "d",
    status: "declined" as const,
    updatedAt: "2026-12-12T06:00:00Z",
  };
  const cancelled = { ...base, id: "x", status: "cancelled" as const };
  it("news is answers the person has not marked as seen", () => {
    expect(
      newsSince([base, confirmed, declined, cancelled], null).map((a) => a.id),
    ).toEqual(["c", "d"]);
    expect(
      newsSince([base, confirmed, declined], "2026-12-12T05:30:00Z").map(
        (a) => a.id,
      ),
    ).toEqual(["d"]);
  });
  it("confirmed first by date, then waiting, then the rest", () => {
    expect(
      sortJourney([cancelled, declined, base, confirmed, earlier]).map(
        (a) => a.id,
      ),
    ).toEqual(["e", "c", "a", "d", "x"]);
  });
  it("knows when a confirmed time has passed", () => {
    expect(isPast(confirmed, new Date("2026-12-21T00:00:00Z"))).toBe(true);
    expect(isPast(confirmed, new Date("2026-12-19T00:00:00Z"))).toBe(false);
    expect(isPast(base)).toBe(false);
  });
  it("the tab in the address bar", () => {
    expect(parseNavTab("emergency")).toBe("emergency");
    expect(parseNavTab("evil")).toBe("find");
  });
});
