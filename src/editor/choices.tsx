import { useState } from "react";
import type { Ctx } from "./context";
import type { Field } from "./fields";
import { cleanMultiselect, getIn, type Path, type Value } from "./form-state";
import { described, ErrorText, Hint, WarningText } from "./inputs";
import { clickToPoint, isPoint, resolveImage, toPercent, type Point } from "./point";
import { toSafePreviewSrc } from "./preview";

/**
 * Several values from a fixed list, as checkboxes in the options' order. A stored value that isn't an option shows as
 * an extra checked box, so the owner can untick it; it stays on screen, unticked, until the page reloads.
 */
export const MultiselectField = ({
    field,
    path,
    ctx,
}: {
    field: Extract<Field, { kind: "multiselect" }>;
    path: Path;
    ctx: Ctx;
}) => {
    const { id, error, warning, describedBy } = described(path, ctx, field.hint);
    const stored = getIn(ctx.value, path);
    const chosen: Value[] = Array.isArray(stored) ? stored : [];
    const known = new Set<Value>(field.options.map((o) => o.value));
    const [seenExtras] = useState(() => chosen.filter((c) => !known.has(c)));
    const extras = [...new Set([...seenExtras, ...chosen.filter((c) => !known.has(c))])];
    const toggle = (value: Value, on: boolean) =>
        ctx.set(path, cleanMultiselect(field, on ? [...chosen, value] : chosen.filter((c) => c !== value)));
    return (
        <fieldset className="group choices" id={id} tabIndex={-1} aria-describedby={describedBy}>
            <legend>{field.label}</legend>
            <Hint id={id} text={field.hint} />
            <ErrorText id={id} text={error} />
            <WarningText id={id} text={warning} />
            {field.options.map((o, i) => (
                <div className="field checkbox" key={o.value}>
                    <input
                        type="checkbox"
                        id={`${id}-option-${i}`}
                        checked={chosen.includes(o.value)}
                        onChange={(e) => toggle(o.value, e.target.checked)}
                    />
                    <label htmlFor={`${id}-option-${i}`}>{o.label}</label>
                </div>
            ))}
            {extras.map((value, i) => (
                <div className="field checkbox" key={`extra-${String(value)}`}>
                    <input
                        type="checkbox"
                        id={`${id}-extra-${i}`}
                        checked={chosen.includes(value)}
                        onChange={(e) => toggle(value, e.target.checked)}
                    />
                    <label htmlFor={`${id}-extra-${i}`}>
                        {String(value)} <span className="optional">(not one of the options: untick to remove it)</span>
                    </label>
                </div>
            ))}
        </fieldset>
    );
};

type Axis = "x" | "y";

/** A typed coordinate as a number: NaN while its box is empty or holds something that isn't a number. */
const parseCoordinate = (raw: string) => (raw.trim() === "" ? NaN : Number(raw));

/**
 * A point on an image: click the image to set it, or type it as percentages across and down. Clear removes it. The
 * image is the field the layout's `image` dot path names. A stored value that isn't a point is kept until it's
 * replaced or cleared.
 */
export const PointField = ({
    field,
    path,
    ctx,
}: {
    field: Extract<Field, { kind: "point" }>;
    path: Path;
    ctx: Ctx;
}) => {
    const { id, error, warning, describedBy } = described(path, ctx, field.hint);
    // What's typed in the number boxes, while one is being edited, so a half-typed number isn't overwritten.
    const [draft, setDraft] = useState<Record<Axis, string> | null>(null);
    const v = getIn(ctx.value, path);
    const point = isPoint(v) ? v : undefined;
    const image = resolveImage(ctx.value, path, field.image);
    const src = typeof image === "string" ? toSafePreviewSrc(image, ctx.origin) : "";
    const shown = (axis: Axis) => draft?.[axis] ?? (point ? String(point[axis]) : "");

    const setPoint = (next: Point | undefined) => ctx.set(path, next);
    const onType = (axis: Axis, raw: string) => {
        const next = { x: shown("x"), y: shown("y"), [axis]: raw };
        setDraft(next);
        const n = parseCoordinate(raw);
        if (Number.isNaN(n)) return;
        // Typing one coordinate with no point yet puts the other in the middle.
        const other: Axis = axis === "x" ? "y" : "x";
        const o = parseCoordinate(next[other]);
        setPoint({
            [axis]: toPercent(n),
            [other]: toPercent(Number.isNaN(o) ? 50 : o),
        } as Point);
    };

    return (
        <fieldset className="group point" id={id} tabIndex={-1} aria-describedby={describedBy}>
            <legend>{field.label}</legend>
            <Hint id={id} text={field.hint} />
            <ErrorText id={id} text={error} />
            <WarningText id={id} text={warning} />
            {v != null && !point && (
                <p className="hint">
                    The stored value isn&apos;t a point, so it&apos;s kept as it is until you set or clear the point.
                </p>
            )}
            {src ? (
                <div className="point-image">
                    {/* Previews may come from any host the owner pastes, so this skips next/image. Clicking is a
                        shortcut: the number boxes below set the same point from the keyboard. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={src}
                        alt=""
                        width={240}
                        height={160}
                        onClick={(e) => {
                            // Measured inside the image's border, so the edges of the picture are 0 and 100.
                            const img = e.currentTarget;
                            const rect = img.getBoundingClientRect();
                            const x = e.clientX - rect.left - img.clientLeft;
                            const y = e.clientY - rect.top - img.clientTop;
                            setDraft(null);
                            setPoint(clickToPoint(x, y, img.clientWidth, img.clientHeight));
                        }}
                    />
                    {point && (
                        <span
                            className="point-marker"
                            aria-hidden="true"
                            style={{ left: `${point.x}%`, top: `${point.y}%` }}
                        />
                    )}
                </div>
            ) : (
                <p className="hint">There&apos;s no image to click yet. You can still type the point.</p>
            )}
            <div className="point-inputs">
                {(["x", "y"] as const).map((axis) => (
                    <div className="field" key={axis}>
                        <label htmlFor={`${id}-${axis}`}>{axis === "x" ? "Across (x, %)" : "Down (y, %)"}</label>
                        <input
                            id={`${id}-${axis}`}
                            type="number"
                            inputMode="decimal"
                            min={0}
                            max={100}
                            step={0.1}
                            value={shown(axis)}
                            onChange={(e) => onType(axis, e.target.value)}
                            onBlur={() => setDraft(null)}
                        />
                    </div>
                ))}
                <button
                    type="button"
                    disabled={v == null}
                    onClick={() => {
                        setDraft(null);
                        setPoint(undefined);
                    }}
                >
                    Clear point<span className="sr-only"> for {field.label}</span>
                </button>
            </div>
        </fieldset>
    );
};
