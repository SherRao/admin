import { vi } from "vitest";

// connection() marks request-time work; outside a request there's nothing to wait for.
vi.mock("next/server", async (importOriginal) => ({
    ...(await importOriginal<typeof import("next/server")>()),
    connection: vi.fn(async () => {}),
}));
