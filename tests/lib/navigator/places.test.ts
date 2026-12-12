import { describe, expect, it } from "vitest";
import {
  careQuery,
  classify,
  cleanArea,
  filterPlaces,
  isCareSearch,
  parseCare,
  telHref,
} from "@/lib/navigator/places";

const HERE = { lat: 23.8, lon: 90.36 };
const el = (
  id: number,
  lat: number,
  lon: number,
  tags: Record<string, string>,
  extra: Record<string, unknown> = {},
) => ({ type: "node", id, lat, lon, tags, ...extra });

describe("what kind of place a map entry is", () => {
  it("hospitals, clinics and diagnostic centres", () => {
    expect(classify({ amenity: "hospital" })).toBe("hospital");
    expect(classify({ healthcare: "hospital" })).toBe("hospital");
    expect(
      classify({ amenity: "clinic", name: "Popular Medical Centre" }),
    ).toBe("clinic");
    expect(classify({ amenity: "doctors" })).toBe("clinic");
    expect(classify({ healthcare: "laboratory" })).toBe("diagnostic");
    expect(
      classify({
        amenity: "clinic",
        name: "Ibn Sina Diagnostic & Imaging Center",
      }),
    ).toBe("diagnostic");
    expect(
      classify({ amenity: "clinic", name: "আল-মানার ডায়াগনস্টিক সেন্টার" }),
    ).toBe("diagnostic");
  });
  it("other places are not places of care", () => {
    expect(classify({ amenity: "pharmacy" })).toBeNull();
    expect(classify({ amenity: "school" })).toBeNull();
    expect(classify({})).toBeNull();
  });
});

describe("reading the map answer", () => {
  const answer = {
    elements: [
      el(1, 23.81, 90.36, {
        amenity: "hospital",
        name: "Far Hospital",
        emergency: "yes",
        phone: "+880 2-1234567",
        check_date: "2025-03-01",
      }),
      el(
        2,
        23.801,
        90.361,
        {
          amenity: "hospital",
          name: "Near Hospital",
          "name:bn": "কাছের হাসপাতাল",
          wheelchair: "yes",
        },
        { timestamp: "2024-11-02T10:00:00Z" },
      ),
      el(3, 23.802, 90.362, {
        amenity: "hospital",
        name: "No Emergency Hospital",
        emergency: "no",
      }),
      el(4, 23.803, 90.363, { amenity: "clinic", name: "A Clinic" }),
      el(5, 23.804, 90.364, { amenity: "hospital" }),
      {
        type: "way",
        id: 6,
        center: { lat: 23.805, lon: 90.365 },
        tags: {
          amenity: "hospital",
          name: "Way Hospital",
          opening_hours: "24/7",
        },
      },
      el(2, 23.801, 90.361, { amenity: "hospital", name: "Near Hospital" }),
      {
        type: "node",
        id: 7,
        tags: { amenity: "hospital", name: "No position" },
      },
    ],
  };
  it("lists only the asked kind, nearest first, without duplicates, nameless or position-less entries", () => {
    const list = parseCare(answer, HERE.lat, HERE.lon, "en", "hospital");
    expect(list.map((p) => p.name)).toEqual([
      "Near Hospital",
      "No Emergency Hospital",
      "Way Hospital",
      "Far Hospital",
    ]);
    expect(list[0].distance).toBeLessThan(list[3].distance);
  });
  it("keeps what the map says, and when it was last updated", () => {
    const list = parseCare(answer, HERE.lat, HERE.lon, "en", "hospital");
    const far = list.find((p) => p.name === "Far Hospital")!;
    expect(far).toMatchObject({
      emergency: "yes",
      phone: "+880 2-1234567",
      mapDate: "2025-03-01",
      id: "node/1",
    });
    expect(list.find((p) => p.name === "Near Hospital")).toMatchObject({
      wheelchair: "yes",
      mapDate: "2024-11-02",
      emergency: null,
    });
    expect(list.find((p) => p.name === "Way Hospital")).toMatchObject({
      allDay: true,
      id: "way/6",
    });
  });
  it("an emergency search leaves out hospitals the map says have no emergency department", () => {
    const list = parseCare(answer, HERE.lat, HERE.lon, "en", "emergency");
    expect(list.map((p) => p.name)).not.toContain("No Emergency Hospital");
    expect(list.every((p) => p.kind === "hospital")).toBe(true);
  });
  it("uses the Bangla name when the site is in Bangla", () => {
    expect(
      parseCare(answer, HERE.lat, HERE.lon, "bn", "hospital")[0].name,
    ).toBe("কাছের হাসপাতাল");
  });
  it("never ranks: equal distances are listed by name", () => {
    const tie = {
      elements: [
        el(1, 23.81, 90.36, { amenity: "clinic", name: "Beta" }),
        el(2, 23.81, 90.36, { amenity: "clinic", name: "Alpha" }),
      ],
    };
    expect(
      parseCare(tie, HERE.lat, HERE.lon, "en", "clinic").map((p) => p.name),
    ).toEqual(["Alpha", "Beta"]);
  });
  it("a broken answer gives an empty list", () => {
    expect(parseCare(null, 1, 1, "en", "hospital")).toEqual([]);
    expect(parseCare({ elements: "x" }, 1, 1, "en", "hospital")).toEqual([]);
  });
});

describe("helpers", () => {
  it("the map query asks for the right tags and the last-change date", () => {
    expect(careQuery("hospital", 23.8, 90.36, 3000)).toContain(
      '"amenity"="hospital"',
    );
    expect(careQuery("clinic", 23.8, 90.36, 3000)).toContain("clinic|doctors");
    expect(careQuery("diagnostic", 23.8, 90.36, 3000)).toContain("laboratory");
    expect(careQuery("emergency", 23.8, 90.36, 99999)).toContain(
      "around:15000",
    );
    expect(careQuery("hospital", 23.8, 90.36, 3000)).toContain(
      "out center tags meta",
    );
  });
  it("wheelchair filter keeps only places listed as accessible", () => {
    const list = parseCare(
      {
        elements: [
          el(1, 23.8, 90.36, {
            amenity: "clinic",
            name: "A",
            wheelchair: "yes",
          }),
          el(2, 23.8, 90.36, {
            amenity: "clinic",
            name: "B",
            wheelchair: "limited",
          }),
          el(3, 23.8, 90.36, { amenity: "clinic", name: "C" }),
        ],
      },
      HERE.lat,
      HERE.lon,
      "en",
      "clinic",
    );
    expect(filterPlaces(list, { wheelchair: true }).map((p) => p.name)).toEqual(
      ["A", "B"],
    );
    expect(filterPlaces(list, { wheelchair: false })).toHaveLength(3);
  });
  it("phone numbers become call links, the first of several", () => {
    expect(telHref("+880 2-1234567; 01711-000000")).toBe("tel:+88021234567");
    expect(telHref("")).toBeNull();
    expect(telHref("n/a")).toBeNull();
  });
  it("typed areas are cleaned", () => {
    expect(cleanArea("  Mirpur,   Dhaka ")).toBe("Mirpur, Dhaka");
    expect(cleanArea("<b>Mirpur</b>")).toBe("b Mirpur /b");
    expect(cleanArea("x")).toBeNull();
    expect(cleanArea("a".repeat(81))).toBeNull();
    expect(cleanArea(5)).toBeNull();
  });
  it("only known searches are accepted", () => {
    expect(isCareSearch("emergency")).toBe(true);
    expect(isCareSearch("diagnostic")).toBe(true);
    expect(isCareSearch("pharmacy")).toBe(false);
  });
});

describe("one place on the map twice", () => {
  it("is shown once, with what both entries say", () => {
    const list = parseCare(
      {
        elements: [
          el(1, 23.8, 90.36, {
            amenity: "hospital",
            name: "Continental Hospital",
            emergency: "yes",
            check_date: "2026-10-20",
          }),
          {
            type: "way",
            id: 2,
            center: { lat: 23.8002, lon: 90.3602 },
            tags: {
              amenity: "hospital",
              name: "Continental  Hospital",
              phone: "10666",
            },
          },
          el(3, 23.9, 90.36, {
            amenity: "hospital",
            name: "Continental Hospital",
          }),
        ],
      },
      23.8,
      90.36,
      "en",
      "emergency",
    );
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({
      id: "node/1",
      emergency: "yes",
      phone: "10666",
      mapDate: "2026-10-20",
    });
  });
});
