# apiuikit

## 2.6.2

### Patch Changes

- 15fc87a: Look up operations under `doc.webhooks` in `openApiEndpointToMarkdown` and pass `idPrefix` through `PathOperation` to `CodeSamples`, so the Agent Prompt code sample renders for OpenAPI webhooks too.

## 2.6.1

### Patch Changes

- eb9f778: Render root primitive and binary (`application/octet-stream` / `format: "binary"`) schemas in the Schema tree instead of returning `null`, and display a dedicated Binary payload representation instead of random ASCII strings on the Example tab and in generated request samples.

## 2.6.0

### Minor Changes

- 4a2fe80: Add an inbuilt light/dark theme mode toggle button beside Search in the document toolbar, configurable via `config.show.themeModeToggler` (defaults to `false`).

## 2.5.5

### Patch Changes

- 8bc74c2: Stack the schema section label above the Example/Schema/JSON toggle on narrow containers so request and response headers wrap cleanly on small screens.

## 2.5.4

### Patch Changes

- fa583cb: Scroll the clicked endpoint, webhook, or AsyncAPI operation row into view in the main list when selecting a search result, while preserving match highlighting inside its SidePanel.

## 2.5.3

### Patch Changes

- db55c04: Fix `require("apiuikit")` and `require("apiuikit/plugin")` failing in Node with `exports is not defined`. The CommonJS build is now `dist/apiuikit.cjs` instead of `dist/apiuikit.cjs.js`, which Node parsed as an ES module. Also requires `@apiuikit/openapi-try-it-plugin` 0.3.3 or later, which has the same fix.

## 2.5.2

### Patch Changes

- 7cf119c: Fix type resolution under `moduleResolution: node16`/`nodenext`: relative imports in the published `.d.ts` files now use explicit `.js` paths, so `apiuikit`, `apiuikit/markdown`, and `apiuikit/plugin` no longer resolve to `any`.

## 2.5.1

### Patch Changes

- 12f5c4a: Fix stacked sections to render side content above the main content.

## 2.5.0

### Minor Changes

- 1f67757: Support MDX and static site generators such as Docusaurus. See the new [MDX and Docusaurus](https://github.com/AceTheCreator/apiuikit/blob/master/docs/usage/mdx.md) guide.

  - Replace `isomorphic-dompurify` with `dompurify`. The server variant of `isomorphic-dompurify` pulls in jsdom, which can't be bundled, so Docusaurus builds failed with `ENOENT ... default-stylesheet.css`. It also drops jsdom from every install. Server rendering now produces Markdown whose raw HTML is reduced to escaped text, and DOMPurify sanitizes the full HTML in the browser after hydration. Client-only apps render exactly as before.
  - Markdown links with `javascript:`, `data:` or other non-web URL schemes render as plain text, and inline Markdown inside link text (`[**bold**](...)`) now renders.
  - `theme.mode: "system"` no longer causes a hydration mismatch for visitors whose OS prefers dark mode.
  - Remove an unused `@layer` statement from `style.css`. clean-css (the CSS minifier in Docusaurus's webpack build) misparsed it and silently dropped apiuikit's scoped `box-sizing`/`border`/`margin` reset.
  - The single-item components (`OpenAPIEndpoint`, `OpenAPIWebhook`, `AsyncAPIOperation`, `AsyncAPIMessage`, `Schema`) no longer add a 24px top and bottom margin or paint a page background around their card, which showed as a colored band when embedded in a page with a different background. They now render just the card, so add your own spacing between it and surrounding content if you relied on the old margin.
  - Rendered on their own (outside a provider), the list sections (`OpenAPIEndpoints`, `OpenAPIWebhooks`, `AsyncAPIOperations`, `AsyncAPIMessages`, `Schemas`) no longer paint a page background around their table, so the area around the "Expand all" toggle and below the table shows the host page's background.
  - Tables (endpoints, webhooks, operations, messages) now reset `display`, row backgrounds and header-cell colors inside apiuikit. Host CSS such as Docusaurus's `table { display: block }` made them shrink to their content instead of filling their bordered box, and striped every other row.

## 2.4.0

### Minor Changes

- 80de5e6: AsyncAPI operations: when an operation has a `title`, it now replaces the channel address instead of sitting above it. This applies to the Operations table rows and to the operation's side panel (and inline operation card) header. The address is still shown on hover. Operations without a title render as before.

### Patch Changes

- 80de5e6: Bump the built-in `@apiuikit/ws-try-it-plugin` to `^0.2.0`. WebSocket Try it tabs now show an operation's `title` instead of its channel address when it has one.

## 2.3.1

### Patch Changes

- 0d67165: Keep large, densely linked specs responsive by indexing and exporting each component schema once instead of re-expanding it at every reference.

  Fixed:

  - Large, densely linked specs no longer freeze the page while the search index builds. Each component schema re-indexed every schema it could reach through a `$ref`, and vendor extensions holding inlined schemas (Stripe's `x-expansionResources`) were flattened into each entry's search text. Stripe's spec produced 271k entries (some 1MB of text each) and took over a minute; it now produces 12.8k and builds in under 150ms. A reference to another component schema is still listed where it occurs, but its fields are found under that schema's own entry, and a schema's search text now covers only its own scalar keywords and scalar lists (description, type, enum, …).
  - Opening an operation in a large, densely linked spec no longer hangs the page. The default "Agent Prompt" code sample, and the "Copy for LLM" export, inlined every referenced schema at every place it was reached; on Stripe's spec one endpoint came to millions of nodes and never finished. Exported Markdown now refers to another component schema as `{ "$ref": "#/components/schemas/<name>" }` and renders each one once: the full-document exports already list every schema under "Schemas", and the single-endpoint and single-operation exports (`openApiEndpointToMarkdown`, `asyncApiOperationToMarkdown`) end with a new "Referenced Schemas" section. A body that is itself a component schema is still expanded at its own level. On Stripe, one endpoint's prompt now builds in under 20ms and the full export in under 150ms.

## 2.3.0

### Minor Changes

- 7fed283: Render usable OpenAPI and AsyncAPI content despite validation errors, with a shorter quick-nav rail and consistent section spacing on narrow layouts.

  Changed:

  - OpenAPI and AsyncAPI parser entry points now retain usable documents when validation reports errors. Diagnostics continue through `onDiagnostics` or the imperative helper's returned `diagnostics`, so consumers control their presentation without a built-in validation panel. Unreadable input, unsupported documents, or failures that prevent a usable document from being produced still return no view.
  - OpenAPI preserves the decoded document when reference resolution fails and reports the errors. AsyncAPI continues applying operation traits, resolving references, and converting Avro and Protobuf schemas when validation errors are allowed.
  - Render errors in content sections are contained so other sections remain accessible; OpenAPI operation details also have their own fallback. Error boundaries retry when the document or selected content changes. The exported `ErrorBoundary` accepts an optional `resetKey` to support this recovery in consumer integrations.
  - The desktop quick-nav rail is capped at 240px tall (and still never more than 70% of the viewport). It used to scale with the viewport, so a long document on a tall screen grew it to over a hundred ticks — about 700px of rail that read more like a scrollbar than a table of contents. It now tops out at roughly two dozen item ticks; past that, each tick stands for a run of items, the active one still highlights, and larger sections still get more ticks than smaller ones.
  - The rail now sits 12px from the widget's left edge, Notion-style, instead of against the content column. On an ultra-wide screen it stays out by the frame rather than beside the content. The point where it hands over to the floating button is unchanged: the rail still needs 48px of clearance from the content column.

  Fixed:

  - Missing OpenAPI metadata and malformed parameter lists no longer automatically blank otherwise usable documentation. A missing or non-string `info.version` is reported rather than silently accepted through the parser's default value.
  - Below the `@lg` breakpoint, the gap between the Servers section and the content tabs was 88px against 48px on large screens, from a mobile-only top margin on the tab bar. It is now 48px at every width.
  - A section with no side content still rendered its empty side column on narrow layouts, where the section's `gap-6` gave it 24px of space. That padded the space under the content tabs (56px against 32px on large screens, above the endpoints list and its "Expand all" toggle) and under every other section without side content. The empty column is now hidden below `@lg`; from `@lg` up it still reserves the right gutter.
  - OpenAPI diagnostics no longer repeat one defect at every ancestor. The generic "must have required property '$ref'" and "must match exactly one schema in oneOf" messages are dropped wherever a more specific error covers the same node, exact duplicates are removed, and `path` is now split into segments (`["paths", "/pets/{id}", "get"]`) instead of a single JSON-pointer string.

## 2.2.0

### Minor Changes

- cf88cc1: AsyncAPI Operations table: when an operation has a `title`, show it as the row's primary label with the channel address beneath in smaller text. Operations without a title render as before.

## 2.1.0

### Minor Changes

- 8522098: Add single-item sections that render one item inline instead of a whole list: `OpenAPIEndpoint` (by `operationId` or `method` + `path`), `OpenAPIWebhook`, `AsyncAPIOperation`, `AsyncAPIMessage`, and the spec-agnostic `Schema`. They work standalone with a `document` prop or composed under `OpenAPIProvider` / `AsyncAPIProvider`, default to the full-width `"stacked"` layout, and render nothing (with a console warning) when the item isn't found.

## 2.0.1

### Patch Changes

- 29a34bf: Add npm keywords so the packages are discoverable in npm search.

## 2.0.0

### Major Changes

- 5e5f909: v2: white background by default, themes that merge, and a quick nav that stays put

  Breaking:

  - The default light `background` is now white (`#ffffff`), not `#f8fafc`. Rendered full-page on a white page, the old grey read as a box ending wherever the content did. Hosts on a non-white page should set `theme.light.background` to their page's color — the sticky navbar, content tabs and side panels paint it too.
  - A `theme` you pass is now layered over the defaults per key and per shade, instead of replacing them wholesale. Anyone who passed a config without `theme.colors.primary` was getting the stylesheet's orange fallback and will now get the documented blue accent. The light/dark decision still reads your own theme, so "only `dark` given" still renders dark.
  - The desktop quick-nav rail hands over to the floating button whenever the gutter beside the content can't fit it, rather than at a fixed 1024px. Tablet and small-laptop widths (roughly 1024–1380px) previously kept the rail, where it overlapped the text; they now get the floating button.

  Fixed:

  - The document toolbar stuck 10px below its own painted background, so the document scrolled visibly through that strip on the way back up. It now sticks flush, with its breathing room as padding inside the bar.
  - The layouts reserved 72px above the toolbar, left from when it was `position: fixed`. As a sticky element it takes its own space, so that was dead space at the top of every document.
  - `.apiuikit-root` now fills a container that has a definite height, so a short document in a full-height pane no longer leaves its background — and a side panel using `sidePanel.containment: "component"` — stopping halfway down the pane.
  - The quick nav's floating button is pinned by a `position: sticky; bottom: 0` anchor, which only holds while the anchor sits below the fold. Rendered mid-document, the button scrolled off screen once the reader passed it; the nav is now last in the layout.
  - The desktop rail is placed against the content column rather than the widget's left edge, so on an ultra-wide screen it stays beside the content instead of drifting to the window edge, 48px clear of it.

## 1.12.0

### Minor Changes

- 41219e3: Add `initialLocation` and `onLocationChange` props to `<OpenAPI>`, `<AsyncAPI>`, and their parser counterparts `<OpenAPIRenderer>`/`<AsyncAPIRenderer>`, for deep linking. `initialLocation` seeds which nav tab and endpoint/webhook/operation/message/schema/server is selected on mount and scrolls it into view; `onLocationChange` fires whenever the selection changes (nav clicks, tab clicks, search-select), so a host app can keep a URL in sync. Both are additive and optional — existing usage is unaffected.

## 1.11.0

### Minor Changes

- 3626b9d: Add `openapi.document.topbar`/`asyncapi.document.topbar` plugin slots, rendered once per document in the top bar's controls area alongside the built-in search and markdown-export controls. Existing operation-scoped slots (`*.operation.tab`, `*.operation.reference.supplementary`) are unaffected — this is a new, document-level extension point for plugins that aren't tied to a single operation.

## 1.10.1

### Patch Changes

- f2bff6f: Fix the desktop sidebar rail (and its popover) rendering relative to the browser's own viewport instead of the widget. When embedded as part of a larger page, the rail vertically centered itself on the full screen rather than the widget's own visible bounds, so it could appear detached from — or entirely outside — the rendered doc component. It now centers on whichever part of the widget is actually on screen.

## 1.10.0

### Minor Changes

- 7f0b95e: Expose the resolved theme mode (`"light"` | `"dark"`) on `useDocumentContext()` as `resolvedMode`. Plugins that read raw hex values out of `config.theme` (rather than the recommended CSS custom properties) previously had no way to tell which of `theme.light`/`theme.dark` was actually active now that `mode` can make either one win — `resolvedMode` gives them the same answer apiuikit's own chrome uses.

## 1.9.0

### Minor Changes

- e545e4c: Add `theme.mode` (`"light" | "dark" | "system"`) so the library switches between `theme.light` and `theme.dark` itself, instead of requiring consumers to rebuild the `theme` config object every time their own toggle changes. `"system"` follows the OS `prefers-color-scheme` setting live. Left unset, `mode` preserves prior behavior exactly — whichever single one of `light`/`dark` you provided is used, with `light` winning if you provided both (or neither) — so existing configs render unchanged.

## 1.8.3

### Patch Changes

- 6a635b4: Fix the compact sidebar navigation toggle (the floating circular button shown when the widget is too narrow for the tick "spine") detaching from its bounded preview pane — the same `position: fixed` viewport-relative math already fixed for the document toolbar. The button now sits in a `position: sticky` anchor instead, so it stays bottom-right of the widget's own pane rather than the true browser viewport; the popover it opens now reads its position from the button's own measured on-screen rect instead of recomputing it independently, so the two can't drift out of sync.
- 44ded5c: Fix the document toolbar (search + "Copy as Markdown") still detaching from its bounded preview pane in some scroll combinations after the 1.8.2 fix — most visibly when scrolling back up past where the pane's own top had scrolled offscreen, which pinned the toolbar to the true viewport top and let it overlap the document's own heading. The previous fix computed the toolbar's `position: fixed` coordinates in JS from the nearest scrolling ancestor's rect, which can't account for every combination of outer-page scroll, an ancestor's own scroll, and a host's fixed navbar at once. The toolbar now uses CSS `position: sticky` instead, so the browser resolves its position against whichever ancestor is actually scrolling every frame, with no JS geometry math and no drift.
- d866aeb: Fix the document toolbar's empty middle space (between the logo and the search/Copy-as-Markdown controls) painting an opaque background that obscured document content scrolling underneath it. That background came from a row spanning the toolbar's full width, painted even where there was nothing to show — the search and Copy as Markdown buttons already carry their own background for legibility, so the row itself is now transparent.

## 1.8.2

### Patch Changes

- 32b5b40: Fix the document toolbar (search + "Copy as Markdown") pinning to the true browser viewport instead of the widget's own scrollable container when the widget is embedded in a bounded, independently-scrolling pane elsewhere on a host page (e.g. a settings-page preview). Scrolling inside such a pane moved the widget root's own rect deeply negative even though the pane itself hadn't moved, so the toolbar snapped to the top of the browser window instead of staying pinned to the pane's visible top edge. The toolbar now anchors to the nearest ancestor that's actually clipping/scrolling the widget, when one exists.

## 1.8.1

### Patch Changes

- 376d7d1: Fix `ReferenceError: self is not defined` when server-rendering apiuikit's components under Next.js (or any Node-based SSR). `isomorphic-dompurify` was being bundled into apiuikit's dist output, which locked in its browser-only implementation (an unguarded `self.DOMPurify` reference) at build time regardless of the environment actually loading it. It's now left external so each consumer's own bundler resolves the correct Node vs. browser implementation.

## 1.8.0

### Minor Changes

- cc6b149: Merge `AsyncAPISchemas` and `OpenAPISchemas` into a single spec-agnostic `Schemas` section. `components.schemas` has the identical shape in both document types and the section reads nothing else off the document, so the two variants only differed in which provider they set up and in a spec-mismatch warning that had nothing to warn about. `Schemas` accepts either document standalone (picking a provider from the document's own version key) and renders under an ambient provider of either spec type. The old names remain exported as deprecated aliases.

## 1.7.0

### Minor Changes

- 2a4e80f: Add a plugin architecture so hosts can extend a rendered document from a separately-installed package: `plugins` on `OpenAPI` / `AsyncAPI` (and providers/sections), a dedicated `apiuikit/plugin` entry (`definePlugin`, slot types, document-context hooks), and operation tab/actions slots. Custom elements do not accept `plugins` yet.

## 1.6.1

### Patch Changes

- 3637d2d: Add bottom spacing to the section wrapper so Operations and Endpoints tables no longer sit flush against content that follows them (e.g. a page footer) in standalone embeds.

## 1.6.0

### Minor Changes

- 094db5a: Rename the standalone AsyncAPI section exports to carry an `AsyncAPI` prefix, matching the existing OpenAPI equivalents: `Servers` → `AsyncAPIServers`, `Operations` → `AsyncAPIOperations`, `Messages` → `AsyncAPIMessages`, `Schemas` → `AsyncAPISchemas`, `Info` → `AsyncAPIInfo`. The old generic names were easy to confuse with their OpenAPI counterparts (`OpenAPIServers`, `OpenAPIInfo`, etc.); update imports from `apiuikit` accordingly.

## 1.5.3

### Patch Changes

- 31f1dfb: Fix responsive layout issues in the Operations table, Messages table, and Authorization dropdown: the Operations row no longer wastes space on a dead spacer column next to the method badge, the Messages table now scrolls horizontally instead of clipping its Details column, and the shared Tabs mobile `<select>` (used by Authorization and elsewhere) is now styled to match the rest of the design system instead of rendering as a bare native dropdown.

## 1.5.2

### Patch Changes

- 3644b18: Restore tab dividers and structural spacing after CSS isolation, and keep AsyncAPI operation content consistently spaced.

## 1.5.1

### Patch Changes

- b75a103: Isolate APIUIkit's Tailwind utilities and resets from host styles, add a widget-wide top offset for host navigation, improve contained side-panel and sticky-tab behavior, keep search available independently of sidebar visibility, unify document branding and search/Markdown actions in a responsive scrolling top bar, improve responsive information-title placement, and improve Markdown contrast across themes.

## 1.5.0

### Minor Changes

- Integrate `asyncsnippet` for AsyncAPI operation code samples (multi-language clients filtered by protocol), and replace the OpenAPI "Copy Markdown" control with an Agent Prompt sample via the existing `agent:prompt` entry backed by `openApiEndpointToMarkdown`.

## 1.4.0

### Minor Changes

- 4e755c6: Add a per-section `layout` prop (`"columns"` | `"stacked"`) on modular AsyncAPI and OpenAPI section components. Default `"columns"` keeps the reserved right gutter; `"stacked"` uses the full container width (no prose max-width), drops empty side space, and stacks Info/Servers side content below the main content.
- 4e755c6: Add `config.sidePanel.containment` (`"component"` | `"viewport"`) so SidePanel overlays can either clip to the widget's root element or cover the full browser viewport. The default remains `"viewport"` for backward compatibility; use `"component"` for contained embeds and section components.

### Patch Changes

- 4e755c6: Fix a hairline visible at the closed SidePanel's edge: `shadow-xl`'s blurred box-shadow was bleeding past the portal overlay's `overflow: hidden` clip even while the panel was translated off-screen. The shadow is now only applied while the panel is open.

## 1.3.0

### Minor Changes

- 463d671: Fix SidePanel not sliding fully off-screen when closed

## 1.2.0

### Minor Changes

- 0ea5049: Add `config.markdown.url`, pointing "View as Markdown" at a real hosted URL instead of a throwaway `blob:` URL, which is revoked on reload, can't be shared, and is invisible to crawlers and AI agents. Accepts a string, or a resolver that receives the target and can return `null` to keep the blob fallback for documents you don't serve.

  Add spec-agnostic helpers for publishing an AI-discoverable docs site, so a site built with apiuikit can be read by agents and crawlers rather than only in a browser:

  - `listDocumentTargets(doc)` — every linkable item in a document (OpenAPI endpoints, AsyncAPI operations)
  - `documentToMarkdown(doc, target?)` — Markdown for one target, or the whole document
  - `documentToLlmsTxt(doc, options?)` — an `llms.txt` index linking each target

  All three dispatch on the document's own version key, so the same build step handles AsyncAPI and OpenAPI unchanged, and a future spec is one adapter with no signature changes. The spec-specific serializers (`asyncApiToMarkdown`, `openApiToMarkdown`, `asyncApiOperationToMarkdown`, `openApiEndpointToMarkdown`) are exported too, and their `deref` argument is now optional, defaulting to resolving `$ref` pointers against the document itself.

  Use the DOM-free `apiuikit/markdown` entry from Node build scripts, server routes, and edge workers. The helpers remain available from the root entry for browser-side use.

  See [Markdown export](https://apiuikit.com/docs/usage/markdown-export.md) for the full flow.

## 1.1.0

### Minor Changes

- 75f3f1e: Wrap the OpenAPI render tree in an error boundary, matching AsyncAPI. `OpenAPI` and `OpenAPIRenderer` now accept `errorFallback` and `onError`, so a render-time throw from a malformed document is contained by the library instead of escaping into the host application. `AsyncAPIRenderer` now forwards both props too, which previously left the raw-string path stuck with the default fallback.

  The "Example Request" panel now defaults to the agent prompt target rather than cURL.

## 1.0.1

### Patch Changes

- 5454e21: fix for post v1 patches

## 1.0.0

### Major Changes

- 8da2291: apiuikit support for asyncapi/openapi document

## 0.5.0

### Minor Changes

- aaa04ed: add support for extension catalog

## 0.4.1

### Patch Changes

- 4be20f1: docs update

## 0.4.0

### Minor Changes

- e02cf61: Improve search panel UI with clearer Cmd/Ctrl+K shortcut hints for Mac and non-Mac users

## 0.3.0

### Minor Changes

- 58c3b5f: Added a search component and make the components like Operations, Servers, Messages an independent exported component

## 0.2.1

### Patch Changes

- 51fd232: better colour consistency and better dark mode

## 0.2.0

### Minor Changes

- eb12f5c: refactor local dereferencing($ref)

## 0.1.1

### Patch Changes

- fa0cfce: project readme update
