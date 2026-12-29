---
paths:
  - "packages/client/src/**"
  - "packages/shared/**"
---

# Feature-code conventions (client + shared)

## MobX stores

The root store is a hand-wired singleton **object literal** in
`packages/client/src/store/index.ts` (~55 stores, `new`-ed in dependency
order, positional constructor injection). Adding a store = create the class
(`makeAutoObservable(this)` in constructor) → `new` it in the right position →
add it to the `store` object literal (forgetting the last step makes it
invisible to `inject`). Circular deps are resolved by post-construction
assignment (`filesStore.dialogsStore = dialogsStore;`) — follow that
convention, don't reorder. Some object keys are renamed: `setup`, `confirm`,
`backup`, `common` (not `setupStore` etc.).

Component wiring — two coexisting mechanisms:

```tsx
export default inject<TStore>(({ appsStore, userStore }) => ({
  isEnabled: appsStore.isEnabled,
}))(observer(MyComponent));
```

`TStore` is a global ambient type (`packages/client/global.d.ts`), no import
needed. For **new** components prefer the hooks `useStores()` /
`useStore("dialogsStore")` from `packages/client/src/store/useStore.ts` —
but `observer(...)` remains mandatory either way.

TanStack Query is installed and provided in `App.js` but has **zero call
sites** — data fetching goes through MobX stores calling the API layer. Do
not introduce `useQuery` fetching without asking.

## API layer (`packages/shared/api`)

One folder per domain. `types.ts` holds the public types, `filter.ts` the
filter of a paged list. The large domains (`rooms`, `people`, `portal`,
`settings`, `files`) are split by area, and their `index.ts` only re-exports:
import from `@docspace/shared/api/<domain>` (or its `types` and `filter`), never
from a part.

Calls go through the generated `@onlyoffice/docspace-api-sdk` and the helpers
of `packages/shared/api/sdk.ts`:

```ts
import { FoldersApi } from "@onlyoffice/docspace-api-sdk";
import { call, createSdkApi } from "../sdk";

const foldersApi = createSdkApi(FoldersApi);

export function getFolderPath(folderId: number | string) {
  return call<TGetFolderPath>(foldersApi.getFolderPath({ folderId }));
}
```

- `createSdkApi` runs the SDK class over `request()` of
  `packages/shared/api/client.ts`, so the 401/403 handling, the OAuth frame and
  the tour mocks work as for any other call. Never `new` an SDK class directly.
- `call<T>()` unwraps the answer. `T` is our own type from `types.ts`; SDK DTOs
  do not leave `shared/api`.
- `sdkOptions()` carries `signal`, `headers`, `skipRedirect`, `skipLogout` and
  the query parameters the SDK does not know (`params`). `confirmOptions(key)`
  adds the confirm-link header.
- The SDK takes enum values, callers often pass a name or a number:
  `requireEnum` converts and throws on an unknown value, `pickEnum` returns
  `undefined`.
- The SDK encodes path parameters and throws before the request when a required
  one is missing.
- The SDK is generated from the server's OpenAPI, never edit it. An endpoint it
  lacks (LDAP, `external/encrypted`, …) or gets wrong stays on
  `request<T>({ method, url })` from `../client`; check the server controller
  before choosing.

`management`, `modules` and `privacy` still use `request()` throughout; in `ai`
only the `/ai/agents` functions do, and in `rooms` the knowledge base ones: the
SDK has neither.

Each migrated domain has a request test (`*.requests.test.ts`; `api-keys.test.ts`
and `plugins/index.test.ts` for the two small ones) that pins the method, path,
query, body and options of its functions, for most through
`api/__tests__/describeRequest.ts`. Add a row for a new function; a red row means the request to the server changed.

New domain folders must be registered in the default export of
`packages/shared/api/index.ts` to be reachable as `api.<domain>`; direct named
imports are the newer style and skip that.
`packages/client/src/store/TYPING_TECH_DEBT.md` tracks the endpoints without a
real return type and the store casts left over from them.

## Styling — SCSS Modules only

**styled-components is fully removed** (0 imports; `*.styled.module.scss` /
`*.styled.js` files are migration leftovers, they are plain SCSS). New
components: `Component.module.scss` + `import styles from "./….module.scss"`,
combine classes with `classnames`, escape scoping with `:global(…)`.

Theming is **CSS custom properties**, not JS theme objects: tokens live in
`packages/shared/styles/theme.scss` under `.light { --x }` / `.dark { --x }`;
read `var(--token)` in SCSS, never branch on `theme.isBase` in JSX. RTL: the
provider sets `data-dir` on `<html>` — use CSS logical properties
(`padding-inline-start`, …) and the mixins in
ui-kit's `styles/mixins/_direction.scss`; never hand-write `[dir="rtl"]`
overrides. In SCSS, only `@onlyoffice/apps-ui-kit` and `@docspace/shared` prefixes
resolve in `@use` (custom Sass importer).

## Test ids — snake_case

A `dataTestId` prop or `data-testid` attribute is snake_case:
`profile_deep_link_choice`, `developer_tools_card_plugin_${key}`. A part that
comes from data (a plugin key, an id) is appended as it is. The kebab-case ids
still in the code are legacy: never copy their style into new code, and rename
one only together with every E2E spec and unit test that queries it. No test
checks the format.

## Where components come from

UI primitives (Button, Text, toast, …) are in `@onlyoffice/apps-ui-kit/components`
(~99 components — the default place to look); `@docspace/shared/components`
holds only ~42 composite/domain components (media-viewer, share, …).
`toastr`, `cookie`, `socket` live in `@onlyoffice/apps-ui-kit/utils/*`.

## Path aliases

`PUBLIC_DIR` (repo `/public`), `ASSETS_DIR` (`packages/client/public`),
`SRC_DIR` (`packages/client/src`), `COMMON_DIR`, `PACKAGE_FILE`,
`@docspace/shared`, `@onlyoffice/apps-ui-kit`. Defined in **two places that must
stay in sync**: `packages/client/config/resolve.ts` (Vite) and `paths` in
`packages/client/tsconfig.json`.

## Routing

react-router **v8, data-router API, no `react-router-dom`** — import from
`"react-router"`. Routes live in `packages/client/src/routes/`; lazy loading
uses the route `lazy()` property wrapped in `componentLoader` (handles stale
chunks), not `React.lazy`:

```js
async lazy() {
  const { Component } = await componentLoader(() => import("SRC_DIR/pages/Home"));
  return { Component };
}
```

Gating via `PrivateRoute` / `PublicRoute` / `ProtectedAppRoute` wrappers.

Theme types (`TTheme`, `TColorScheme`) are imported from
`@onlyoffice/apps-ui-kit/providers/theme/themes`.
