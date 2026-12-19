import { describe, expect, it } from "vitest";
import { clickToPoint, isPoint, resolveImage, toPercent } from "@/editor/point";

describe("clickToPoint", () => {
    it("turns a click into percentages across and down, rounded to one decimal", () => {
        expect(clickToPoint(50, 25, 200, 100)).toEqual({ x: 25, y: 25 });
        expect(clickToPoint(1, 2, 3, 3)).toEqual({ x: 33.3, y: 66.7 });
    });

    it("clamps a click outside the element to 0–100", () => {
        expect(clickToPoint(-10, 500, 200, 100)).toEqual({ x: 0, y: 100 });
    });

    it("gives 0 for an element with no size", () => {
        expect(clickToPoint(5, 5, 0, 0)).toEqual({ x: 0, y: 0 });
    });
});

describe("toPercent", () => {
    it("rounds to one decimal and clamps", () => {
        expect(toPercent(12.345)).toBe(12.3);
        expect(toPercent(-1)).toBe(0);
        expect(toPercent(101)).toBe(100);
        expect(toPercent(Number.NaN)).toBe(0);
    });
});

describe("isPoint", () => {
    it("accepts x and y from 0 to 100, and nothing else", () => {
        expect(isPoint({ x: 0, y: 100 })).toBe(true);
        expect(isPoint({ x: 101, y: 5 })).toBe(false);
        expect(isPoint({ x: "5", y: 5 })).toBe(false);
        expect(isPoint(undefined)).toBe(false);
        expect(isPoint([5, 5])).toBe(false);
    });
});

describe("resolveImage", () => {
    it("finds the image in the object holding the field", () => {
        const value = { photos: [{ src: "/a.jpg", focus: { x: 1, y: 1 } }] };
        expect(resolveImage(value, ["photos", 0, "focus"], "src")).toBe("/a.jpg");
    });

    it("follows a dot path into the object that has its first key", () => {
        const value = { photos: [{ image: { url: "/b.jpg" }, focus: null }] };
        expect(resolveImage(value, ["photos", 0, "focus"], "image.url")).toBe("/b.jpg");
    });

    it("looks outward through enclosing objects, skipping lists, when the holder doesn't have the key", () => {
        const value = { cover: { url: "/outer.jpg" }, slides: [{ crop: { focus: { x: 5, y: 5 } } }] };
        expect(resolveImage(value, ["slides", 0, "crop", "focus"], "cover.url")).toBe("/outer.jpg");
    });

    it("uses the nearest object that has the first key, even if the rest of the path is missing there", () => {
        const value = { image: { url: "/outer.jpg" }, item: { image: {}, focus: null } };
        expect(resolveImage(value, ["item", "focus"], "image.url")).toBeUndefined();
    });

    it("gives undefined when no enclosing object has the key", () => {
        expect(resolveImage({ a: { focus: null } }, ["a", "focus"], "src")).toBeUndefined();
    });
});
