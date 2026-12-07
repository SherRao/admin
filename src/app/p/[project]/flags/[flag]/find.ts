export type Flagged = { section: string; path: (string | number)[]; label: string };

const NAME_KEYS = ["name", "title", "org", "school", "label", "value"];

/** Every object in a section's data whose `flag` key is `true`, as the manifest's flags describe. */
export const findFlagged = (
    flag: string,
    section: string,
    value: unknown,
    path: (string | number)[] = [],
): Flagged[] => {
    if (!value || typeof value !== "object") return [];
    if (Array.isArray(value)) return value.flatMap((v, i) => findFlagged(flag, section, v, [...path, i]));
    const obj = value as Record<string, unknown>;
    const here: Flagged[] = [];
    if (obj[flag] === true) {
        const nameKey = NAME_KEYS.find((k) => typeof obj[k] === "string");
        const where = path.filter((p) => typeof p === "string").join(" › ");
        const name = nameKey ? String(obj[nameKey]) : "";
        here.push({ section, path, label: [where, name].filter(Boolean).join(": ") || section });
    }
    return [...here, ...Object.entries(obj).flatMap(([k, v]) => findFlagged(flag, section, v, [...path, k]))];
};
