import type { FieldError, LayoutField, SectionLayout, UploadRules } from "../../packages/admin-contract/src/index.ts";

/**
 * The fixture project's content: a small made-up site with one of every kind of field the contract's layout has, so
 * the panel can be tested without the real site. Its checks stand in for a project's schema.
 */

export const UPLOADS: Record<"resume" | "photo", UploadRules> = {
    resume: {
        types: ["application/pdf"],
        accept: "application/pdf,.pdf",
        maxBytes: 10 * 1024 * 1024,
        prefix: "resume",
        extensions: { "application/pdf": "pdf" },
        wrongType: "The resume must be a PDF.",
    },
    photo: {
        types: ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"],
        accept: "image/jpeg,image/png,image/webp,image/avif,image/gif",
        maxBytes: 10 * 1024 * 1024,
        prefix: "photos",
        extensions: {
            "image/jpeg": "jpg",
            "image/png": "png",
            "image/webp": "webp",
            "image/avif": "avif",
            "image/gif": "gif",
        },
        wrongType: "Photos must be JPEG, PNG, WebP, AVIF or GIF images.",
    },
};

type Field = LayoutField<keyof typeof UPLOADS>;

/** The tags a stage photo can have, in the order the editor shows them. */
const TAGS = ["crowd", "stage", "speaker"];

const assumed: Field = { kind: "checkbox", key: "assumed", label: "Assumed (not confirmed yet)", optional: true };

const month = (key: string, label: string, optional = false): Field => ({
    kind: "text",
    key,
    label,
    optional,
    hint: optional ? "Year-month, like 2024-09. Leave blank if it's ongoing." : "Year-month, like 2022-05.",
});

export const LAYOUT: Record<string, SectionLayout<keyof typeof UPLOADS>> = {
    profile: {
        title: "Profile",
        description: "Name, headline, intro, the resume and socials.",
        fields: [
            { kind: "text", key: "name", label: "Name" },
            {
                kind: "group",
                key: "headline",
                label: "Headline",
                fields: [
                    { kind: "text", key: "lead", label: "Lead" },
                    { kind: "text", key: "emphasis", label: "Emphasis (italic)" },
                ],
            },
            { kind: "text", key: "intro", label: "Intro", multiline: true },
            {
                kind: "group",
                key: "resume",
                label: "Resume",
                fields: [
                    {
                        kind: "upload",
                        key: "url",
                        label: "Resume PDF",
                        upload: "resume",
                        hint: "Upload a PDF, then save.",
                    },
                ],
            },
            {
                kind: "group",
                key: "education",
                label: "Education",
                fields: [{ kind: "text", key: "school", label: "School" }, assumed],
            },
            {
                kind: "list",
                key: "socials",
                label: "Socials",
                item: "social link",
                summary: "label",
                fields: [
                    { kind: "text", key: "label", label: "Label" },
                    { kind: "text", key: "href", label: "Link", type: "url" },
                ],
                empty: { label: "", href: "" },
            },
        ],
    },
    products: {
        title: "Side projects",
        description: "What's built on the side, and which ones are featured.",
        fields: [
            {
                kind: "list",
                key: "",
                label: "Side projects",
                item: "side project",
                summary: "name",
                fields: [
                    { kind: "text", key: "name", label: "Name" },
                    { kind: "slug", key: "id", label: "Id", from: "name", hint: "Made from the name if left blank." },
                    { kind: "text", key: "what", label: "Description", multiline: true },
                    { kind: "text", key: "years", label: "Years" },
                    { kind: "text", key: "tag", label: "Tag", optional: true },
                    { kind: "checkbox", key: "featured", label: "Featured" },
                    assumed,
                ],
                empty: { id: "", name: "", what: "", years: "", featured: false },
            },
        ],
    },
    events: {
        title: "Events",
        description: "Events, their stats, and the stage photos.",
        fields: [
            {
                kind: "list",
                key: "events",
                label: "Events",
                item: "event",
                summary: "name",
                fields: [
                    { kind: "text", key: "name", label: "Name" },
                    { kind: "slug", key: "id", label: "Id", from: "name" },
                    { kind: "text", key: "place", label: "Place" },
                    { kind: "number", key: "people", label: "People", optional: true },
                    {
                        kind: "list",
                        key: "stats",
                        label: "Stats",
                        item: "stat",
                        summary: "label",
                        fields: [
                            { kind: "text", key: "value", label: "Value" },
                            { kind: "text", key: "label", label: "Label" },
                        ],
                        empty: { value: "", label: "" },
                    },
                    assumed,
                ],
                empty: { id: "", name: "", place: "", stats: [] },
            },
            {
                kind: "list",
                key: "stagePhotos",
                label: "Stage photos",
                item: "photo",
                summary: "caption",
                fields: [
                    { kind: "upload", key: "src", label: "Photo", upload: "photo" },
                    { kind: "text", key: "alt", label: "Alt text" },
                    { kind: "text", key: "caption", label: "Caption" },
                    {
                        kind: "select",
                        key: "cols",
                        label: "Columns",
                        options: [
                            { value: 2, label: "2 (small)" },
                            { value: 4, label: "4 (large)" },
                        ],
                    },
                    {
                        kind: "multiselect",
                        key: "tags",
                        label: "Tags",
                        hint: "What the photo shows.",
                        options: TAGS.map((t) => ({ value: t, label: t[0].toUpperCase() + t.slice(1) })),
                    },
                    {
                        kind: "point",
                        key: "focus",
                        label: "Focus point",
                        image: "src",
                        hint: "Where the photo stays in view when it's cropped.",
                    },
                ],
                empty: { src: "", alt: "", caption: "", cols: 2 },
            },
        ],
    },
    panels: {
        title: "Panels",
        description: "The founder panel and the off-hours cards.",
        fields: [
            {
                kind: "list",
                key: "works",
                label: "Organizations started",
                item: "organization",
                summary: "title",
                fields: [
                    { kind: "text", key: "title", label: "Title" },
                    {
                        kind: "variant",
                        key: "art",
                        label: "Art",
                        optional: { label: "Nothing (a blank frame)" },
                        options: [
                            {
                                value: "photo",
                                label: "A photo",
                                fields: [
                                    { kind: "upload", key: "image", label: "Photo", upload: "photo" },
                                    { kind: "text", key: "alt", label: "Photo alt text" },
                                ],
                                empty: { image: "", alt: "" },
                            },
                            {
                                value: "counter",
                                label: "A number that counts up",
                                fields: [
                                    { kind: "number", key: "to", label: "Number" },
                                    { kind: "text", key: "label", label: "Read aloud as" },
                                ],
                                empty: { to: 0, label: "" },
                            },
                        ],
                    },
                    assumed,
                ],
                empty: { title: "" },
            },
            { kind: "placeholder", key: "band", label: "Music I make (the band)" },
            {
                kind: "placeholder",
                key: "cooking",
                label: "Cooking",
                extra: [{ kind: "strings", key: "prompts", label: "Prompts", item: "prompt" }],
            },
        ],
    },
    jobs: {
        title: "Jobs",
        description: "Every job and its stints.",
        fields: [
            {
                kind: "list",
                key: "jobs",
                label: "Jobs",
                item: "job",
                summary: "org",
                fields: [
                    { kind: "text", key: "org", label: "Organization" },
                    { kind: "slug", key: "id", label: "Id", from: "org" },
                    {
                        kind: "list",
                        key: "stints",
                        label: "Stints",
                        item: "stint",
                        summary: "start",
                        fields: [
                            { kind: "text", key: "role", label: "Role" },
                            month("start", "Started"),
                            month("end", "Ended", true),
                        ],
                        empty: { role: "", start: "" },
                    },
                    { kind: "checkbox", key: "show", label: "Shown" },
                    assumed,
                ],
                empty: { id: "", org: "", stints: [{ role: "", start: "" }], show: true },
            },
        ],
    },
};

/** What the fixture project starts with. Stage photos point at paths the fixture serves, like the site's do. */
export const seed = (): Record<string, unknown> => ({
    profile: {
        name: "ada lovelace",
        headline: { lead: "one person, many jobs,", emphasis: "mostly at once." },
        intro: "a fixture profile for the admin's tests.",
        resume: { url: "/resume/fixture.pdf" },
        education: { school: "fixture university", assumed: true },
        socials: [
            { label: "github", href: "https://github.com/example" },
            { label: "website", href: "https://example.com" },
        ],
    },
    products: [
        { id: "alpha", name: "alpha", what: "the first one.", years: "2020", featured: true },
        { id: "bravo", name: "bravo", what: "the second one.", years: "2021", featured: true },
        { id: "charlie", name: "charlie", what: "the third one.", years: "2022", featured: true, assumed: true },
        { id: "delta", name: "delta", what: "the fourth one.", years: "2023", featured: true },
        { id: "echo", name: "echo", what: "the fifth one.", years: "2024", featured: false },
    ],
    events: {
        events: [
            {
                id: "fixture-hacks",
                name: "fixture hacks",
                place: "waterloo",
                people: 1400,
                stats: [{ value: "1,400", label: "people" }],
            },
            { id: "test-fest", name: "test fest", place: "toronto", stats: [] },
            { id: "yacht-night", name: "yacht night", place: "toronto", stats: [], assumed: true },
        ],
        stagePhotos: [
            {
                src: "/events/stage-1.jpg",
                alt: "a full room",
                caption: "opening",
                cols: 4,
                tags: ["crowd"],
                focus: { x: 50, y: 40 },
            },
            { src: "/events/stage-2.jpg", alt: "a stage", caption: "closing", cols: 2 },
            { src: "/events/stage-3.jpg", alt: "a crowd", caption: "awards", cols: 2 },
        ],
    },
    panels: {
        works: [
            { title: "first co", art: { kind: "photo", image: "/events/stage-1.jpg", alt: "the first co team" } },
            { title: "second co", art: { kind: "counter", to: 57, label: "57 people" } },
            { title: "third co", art: { kind: "photo", image: "/events/stage-2.jpg", alt: "the third co team" } },
        ],
        band: { needed: true, hint: "a band, someday." },
        cooking: { needed: true, hint: "recipes soon.", prompts: ["what's for dinner?"] },
    },
    jobs: {
        jobs: [
            {
                id: "fixture-corp",
                org: "fixture corp",
                stints: [{ role: "engineer", start: "2024-09" }],
                show: true,
                assumed: true,
            },
            {
                id: "test-labs",
                org: "test labs",
                stints: [{ role: "intern", start: "2021-09", end: "2021-12" }],
                show: true,
            },
        ],
    },
});

const MAX_FEATURED = 4;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const filled = (v: unknown) => typeof v === "string" && v.trim() !== "";
const required = (errors: FieldError[], obj: unknown, keys: string[], at: string) => {
    for (const key of keys) {
        if (!isObj(obj) || !filled(obj[key]))
            errors.push({ path: [at, key].filter(Boolean).join("."), message: "Required" });
    }
};
const items = (v: unknown) => (Array.isArray(v) ? v : []);

/** The fixture's stand-in for a schema: why a section's data is invalid, by field path. Empty if it's valid. */
export const problems = (key: string, data: unknown): FieldError[] => {
    const errors: FieldError[] = [];
    switch (key) {
        case "profile":
            required(errors, data, ["name", "intro"], "");
            required(errors, isObj(data) ? data.headline : undefined, ["lead"], "headline");
            break;
        case "products": {
            if (!Array.isArray(data)) return [{ path: "", message: "Expected a list" }];
            data.forEach((p, i) => required(errors, p, ["name", "id", "what"], String(i)));
            if (data.filter((p) => isObj(p) && p.featured).length > MAX_FEATURED) {
                errors.push({ path: "", message: `Only ${MAX_FEATURED} side projects fit as large works.` });
            }
            break;
        }
        case "events": {
            const events = isObj(data) ? items(data.events) : [];
            events.forEach((e, i) => required(errors, e, ["name", "id"], `events.${i}`));
            const photos = isObj(data) ? items(data.stagePhotos) : [];
            photos.forEach((p, i) => {
                required(errors, p, ["src", "alt"], `stagePhotos.${i}`);
                const tags = isObj(p) ? p.tags : undefined;
                if (tags !== undefined && (!Array.isArray(tags) || tags.some((t) => !TAGS.includes(t)))) {
                    errors.push({ path: `stagePhotos.${i}.tags`, message: `Tags must be from: ${TAGS.join(", ")}` });
                }
            });
            break;
        }
        case "panels": {
            const works = isObj(data) ? items(data.works) : [];
            works.forEach((w, i) => required(errors, w, ["title"], `works.${i}`));
            break;
        }
        case "jobs": {
            const jobs = isObj(data) ? items(data.jobs) : [];
            jobs.forEach((job, i) => {
                required(errors, job, ["org", "id"], `jobs.${i}`);
                items(isObj(job) ? job.stints : []).forEach((s, j) => {
                    const at = `jobs.${i}.stints.${j}`;
                    if (!isObj(s) || !/^\d{4}-\d{2}$/.test(String(s.start))) {
                        errors.push({ path: `${at}.start`, message: "Write it as year-month, like 2022-05" });
                    } else if (s.end !== undefined && !/^\d{4}-\d{2}$/.test(String(s.end))) {
                        errors.push({ path: `${at}.end`, message: "Write it as year-month, like 2022-05" });
                    } else if (typeof s.end === "string" && s.end < String(s.start)) {
                        errors.push({ path: `${at}.end`, message: "Ends before it starts" });
                    }
                });
            });
            break;
        }
    }
    return errors;
};

/**
 * Warnings the fixture returns with an accepted save, by field path: a stage photo captioned "tbd" is saved, but
 * flagged as a placeholder. Empty if there's nothing to flag.
 */
export const warnings = (key: string, data: unknown): FieldError[] => {
    if (key !== "events" || !isObj(data)) return [];
    return items(data.stagePhotos).flatMap((p, i) =>
        isObj(p) && typeof p.caption === "string" && p.caption.trim().toLowerCase() === "tbd"
            ? [
                  {
                      path: `stagePhotos.${i}.caption`,
                      message: "This caption looks like a placeholder. It's live: check it.",
                  },
              ]
            : [],
    );
};
