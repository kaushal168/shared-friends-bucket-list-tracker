import { describe, expect, it } from "vitest";
import {
  applyHighlightRange,
  parseHighlightSegments,
  stripHighlightMarkers,
} from "@/lib/highlights";

describe("pastel word highlighting helpers", () => {
  it("parses plain text and pastel color segments safely", () => {
    const raw =
      "Bring ==orange:warm snacks== and ==purple:cozy playlist== tonight!";
    const segments = parseHighlightSegments(raw);

    expect(segments).toEqual([
      { text: "Bring ", color: null, plainStart: 0, plainEnd: 6 },
      { text: "warm snacks", color: "orange", plainStart: 6, plainEnd: 17 },
      { text: " and ", color: null, plainStart: 17, plainEnd: 22 },
      { text: "cozy playlist", color: "purple", plainStart: 22, plainEnd: 35 },
      { text: " tonight!", color: null, plainStart: 35, plainEnd: 44 },
    ]);
    expect(stripHighlightMarkers(raw)).toBe(
      "Bring warm snacks and cozy playlist tonight!"
    );
  });

  it("maps legacy butter/lilac tags to orange/purple cleanly", () => {
    const segments = parseHighlightSegments("==butter:sun== & ==lilac:moon==");
    expect(segments.map((s) => s.color)).toEqual(["orange", null, "purple"]);
  });

  it("applies highlights cleanly without nested markers and trims edge spaces", () => {
    const start = "Lock in Saturday night with snacks";
    const step1 = applyHighlightRange(start, 8, 17, "rose");
    expect(step1).toBe("Lock in ==rose:Saturday== night with snacks");

    // Recoloring part of an existing highlight splits cleanly without nesting
    const step2 = applyHighlightRange(step1, 12, 22, "mint");
    expect(step2).toBe("Lock in ==rose:Satu====mint:rday night== with snacks");

    // Merging across a phrase with inner space coalesces runs cleanly
    const merged = applyHighlightRange(
      "==mint:cozy== ==mint:night==",
      0,
      10,
      "mint"
    );
    expect(merged).toBe("==mint:cozy night==");

    // Selecting whitespace-only does not emit empty highlights
    expect(applyHighlightRange("cozy night", 4, 5, "mint")).toBe("cozy night");

    // Clearing removes highlight cleanly
    const cleared = applyHighlightRange(step1, 8, 16, null);
    expect(cleared).toBe(start);
  });
});
