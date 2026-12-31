# @sherrao/admin-contract

The content API contract between the [SherRao/admin](https://github.com/SherRao/admin) panel and the projects it edits: the types both sides exchange, and the functions that sign and verify requests. It has no dependencies and uses only Node's `crypto`.

A project that serves the content API (`/api/admin/v1`) uses it to describe its sections in a manifest and to check that a request came from the panel.

## Install

```sh
pnpm add --save-exact @sherrao/admin-contract
```

Pin an exact version. The package is ES modules only and needs a server-side Node runtime.

## Use

```js
import { parseSecrets, SIGNATURE_HEADER, TIMESTAMP_HEADER, verify } from "@sherrao/admin-contract";

export const isFromPanel = async (request) =>
    verify({
        secrets: parseSecrets(process.env.ADMIN_API_SECRETS),
        method: request.method,
        url: request.url,
        body: await request.clone().text(),
        timestamp: request.headers.get(TIMESTAMP_HEADER),
        signature: request.headers.get(SIGNATURE_HEADER),
    });
```

`request.url` must have the path and query the panel sent, because both are signed. Read an uploaded file's body as bytes instead of text.

## Versions

| Bump  | What it means for a project                                                            |
| ----- | -------------------------------------------------------------------------------------- |
| Patch | Nothing to do but update                                                               |
| Minor | An optional addition, like a new field kind. Update, and use it if you want it         |
| Major | A breaking change, like a new wire format. Plan the move together with the admin panel |

The package's version is separate from `CONTRACT_VERSION`, the wire format version a project reports in its manifest. That one changes only when the wire format breaks. Both starting at 1 is a coincidence.

Before a layout uses a new field kind, check that the panel that supports it is live.

## Changing the contract

Change it in [SherRao/admin](https://github.com/SherRao/admin), in `packages/admin-contract/src/index.ts`. A release there publishes the new version.
