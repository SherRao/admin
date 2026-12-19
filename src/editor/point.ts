import { getIn, type Obj, type Path, type Value } from "./form-state";

/** A point on an image: percent across and percent down, each 0–100 (see the contract's `point` field). */
export type Point = { x: number; y: number };

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

/** Whether a stored value is a point the editor can show: an object with x and y, each a number from 0 to 100. */
export const isPoint = (v: Value): v is Point =>
    isObj(v) && typeof v.x === "number" && typeof v.y === "number" && v.x >= 0 && v.x <= 100 && v.y >= 0 && v.y <= 100;

/** A percentage clamped to 0–100 and rounded to one decimal. Anything that isn't a finite number is 0. */
export const toPercent = (n: number) => (Number.isFinite(n) ? Math.round(Math.min(100, Math.max(0, n)) * 10) / 10 : 0);

/** Where a click at (offsetX, offsetY) inside an element of the given size lands, as a point. */
export const clickToPoint = (offsetX: number, offsetY: number, width: number, height: number): Point => ({
    x: width > 0 ? toPercent((offsetX / width) * 100) : 0,
    y: height > 0 ? toPercent((offsetY / height) * 100) : 0,
});

/**
 * The value at a `point` field's `image` dot path. The path is looked up in the object holding the field, then in
 * each enclosing object outward (lists in between are skipped), and the first object that has the path's first key
 * is used. Undefined if none has it.
 */
export const resolveImage = (root: Value, fieldPath: Path, image: string): Value => {
    const [first, ...rest] = image.split(".");
    for (let depth = fieldPath.length - 1; depth >= 0; depth--) {
        const holder = depth === 0 ? root : getIn(root, fieldPath.slice(0, depth));
        if (isObj(holder) && Object.hasOwn(holder, first)) return getIn(holder[first], rest);
    }
    return undefined;
};
