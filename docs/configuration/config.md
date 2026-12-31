# Configuration

## Overview

Learn how to use the various configuration options available in `ConfigInterface`.

## Definition

See the definition of the object that you must pass to the `config` prop to modify the component:

```ts
interface ConfigInterface {
  topOffset?: number;
  show?: {
    sidebar?: boolean;
    info?: boolean;
    servers?: boolean;
    search?: boolean;
    operations?: boolean;
    messages?: boolean;
    messageExamples?: boolean;
    schemas?: boolean;
    themeModeToggler?: boolean;
    tryIt?: boolean;
  };
  expand?: {
    messageExamples?: boolean;
    schemas?: boolean;
  };
  sidebar?: {
    useChannelAddressAsIdentifier?: boolean;
  };
  sidePanel?: {
    containment?: "component" | "viewport";
    topOffset?: number;
  };
  theme?: {
    colors?: ThemeColors;
    mode?: "light" | "dark" | "system";
    light?: ThemeModeColors;
    dark?: ThemeModeColors;
    depthColors?: string[];
  };
  requestLabel?: string;
  replyLabel?: string;
}

// Brand color scales — shared across light and dark.
interface ThemeColors {
  primary?: {
    50?: string; 100?: string; 200?: string;
    300?: string; 500?: string; 600?: string; 700?: string;
  };
  secondary?: {
    50?: string; 100?: string; 200?: string;
    300?: string; 500?: string; 600?: string; 700?: string;
  };
  neutral?: {
    50?: string; 100?: string; 200?: string;
    300?: string; 500?: string; 600?: string; 700?: string;
  };
}

// Semantic surface/text colors for a single mode.
interface ThemeModeColors {
  background?: string;
  surface?: string;
  border?: string;
  textPrimary?: string;
  textSecondary?: string;
  textMuted?: string;
}
```

- **show?: Partial\<ShowConfig\>**

  Controls which sections and tabs are rendered. Setting a tab (`operations`, `messages`, `schemas`) to `false` removes it from both the tab bar and the side navigation.

  `search` controls whether the search panel is shown, and `themeModeToggler` controls whether the built-in light/dark mode toggle button appears beside it. `schemas`, `messageExamples`, `themeModeToggler`, and `tryIt` default to `false`. All other fields default to `true`.

- **show.themeModeToggler?: boolean**

  Shows or hides the built-in light/dark mode toggle button in the document toolbar beside Search. Defaults to `false`.

  - When `false` (default), the button is hidden and the mode always comes from `config.theme`, avoiding conflicts with a host site's native theme toggle (e.g. Docusaurus).
  - When `true`, the rendered document starts in the mode resolved from `config.theme`, and clicking the toggle manages light/dark mode internally, overriding `config.theme.mode`.

- **show.tryIt?: boolean**

  Adds a **Try it** button to the operation side panel's header. Off by default.

  - **OpenAPI:** a request builder that fills in parameters, auth, and a body, sends the request from the reader's browser, and shows the response.
  - **AsyncAPI:** a WebSocket client that connects to the operation's `ws`/`wss` server, composes and validates messages, and logs frames in both directions. Operations with no WebSocket server show no button.

  ```ts
  const config = { show: { tryIt: true } };
  ```

  Nothing to install — apiuikit depends on both panels and loads the one it needs on demand. Off, its code is never fetched: the check happens before the lazy import is reached, so a site that leaves it alone ships nothing extra to readers.

  **Turn it on deliberately.** It changes a documentation page into one that collects credentials from readers — API keys, passwords, tokens, OAuth2 client secrets — and holds them in `sessionStorage` for the tab's lifetime, where any script on the page can read them. Requests go to whichever origin the *document's* `servers` entry names, so if you render specs you don't control, the spec decides where a reader's credentials are sent.

  The AsyncAPI panel keeps credentials in memory only, but the same caution applies: connections go to whichever host the document's `servers` entry names.

  For other layouts (a full operation tab, or a row inside the Reference panel) and for options such as a CORS proxy (OpenAPI) or `allowedHosts` and credential providers (AsyncAPI), install [`@apiuikit/openapi-try-it-plugin`](https://github.com/apiuikit/openapi-try-it-plugin) or `@apiuikit/ws-try-it-plugin` and register it via `plugins` — see [Plugins](../usage/plugins.md).

- **topOffset?: number**

  Reserves a host-page safe area above the widget's fixed and sticky controls. Set it to the height of a fixed or sticky site navbar. The navigation spine/popover, search, Copy-as-Markdown, search overlay, sticky content tabs, and component-contained side panels all respect it. Defaults to `0`.

- **sidebar?: Partial\<SideBarConfig\>**

  Controls the behaviour of the side navigation panel.

  `useChannelAddressAsIdentifier`: when `true`, operation items in the sidebar display the channel address instead of the operation key. Defaults to `false`.

- **sidePanel?: Partial\<SidePanelConfig\>**

  Controls where SidePanel overlays (opened from Operations / endpoints) are clipped.

  `containment`: `"viewport"` (default) covers the full browser viewport edge-to-edge, preserving the existing behavior. `"component"` clips the overlay to the widget's root element — useful for contained embeds and standalone sections. The widget fills its container's height when the container has one (`min-height: 100%`), so in a full-height pane the panel reaches the bottom even for a short document. In a container with no set height, the widget and a contained panel are only as tall as the content.

  `topOffset`: optionally overrides the widget-wide `topOffset` for component-contained panels. It does not affect `"viewport"` containment.

- **expand?: Partial\<ExpandConfig\>**

  Controls default expanded/collapsed state of collapsible sections. `messageExamples` defaults to `false`. `schemas` controls whether nested schema tree nodes (object properties, array items, etc.) start expanded, and defaults to `false`. The top-most level of each schema is always visible regardless of this setting.

- **theme?: Partial\<ThemeConfig\>**

  Customises the visual appearance of the component. All color values must be hex strings (e.g. `"#0EA5E9"`). Anything you set is layered over the default theme, so a partial theme only changes what it names: setting `light.background` alone keeps every other default color.

  - **colors?: ThemeColors** — Brand color scales, applied regardless of which mode is active (they typically don't change between light and dark).
    - **primary / secondary / neutral** — Color scales used for accents, interactive elements, and surface tones. Each scale accepts shades `50`, `100`, `200`, `300`, `500`, `600`, and `700`. You can override as few or as many shades as needed. When `dark` is the active mode, the neutral scale is inverted by default before your overrides are applied.

  - **mode?: "light" | "dark" | "system"** — Which palette to render. `"light"`/`"dark"` pick that palette outright; `"system"` follows the OS `prefers-color-scheme` setting and updates live if it changes while mounted. Left unset, resolution falls back to whichever single one of `light`/`dark` you provided — `light` wins if you provided both, or neither.

  - **light? / dark?: ThemeModeColors** — Semantic surface and text colors for each mode. Provide both to support switching between them via `mode`; provide just one if you never intend to switch. If neither is provided, the component's built-in light defaults are used untouched.
    - `background` — Page/component background. Defaults to white in light mode. The sticky navbar, content tabs and side panels paint it too, so if your page isn't white, set this to your page's color so the widget blends in.
    - `surface` — Card and panel backgrounds.
    - `border` — Dividers and input borders.
    - `textPrimary` — Primary body text.
    - `textSecondary` — Supporting text.
    - `textMuted` — Placeholders, disabled labels, faint text.

  - **depthColors?: string[]** — Colors for the schema tree's depth-indicator lines (the vertical lines on the left of nested schema properties), and their matching label/toggle text. Accepts any number of hex colors — they're cycled by nesting depth, so a tree nested deeper than the array you provide just repeats the palette from the start. Defaults to a built-in 6-color palette if omitted or empty.

- **requestLabel?: string**

  Customises the label for request operations.
  Defaults to `"Request"`.

- **replyLabel?: string**

  Customises the label for reply operations.
  Defaults to `"Reply"`.

## Examples

### TypeScript

```tsx
import { AsyncAPI } from "apiuikit";
import type { ConfigInterface } from "apiuikit";
import doc from "./asyncapi.json";

const config: ConfigInterface = {
  show: {
    schemas: false,
    messageExamples: true,
  },
  sidebar: {
    useChannelAddressAsIdentifier: true,
  },
  theme: {
    colors: {
      primary: {
        50:  "#F0F9FF",
        100: "#E0F2FE",
        200: "#BAE6FD",
        300: "#7DD3FC",
        500: "#0EA5E9",
        600: "#0284C7",
        700: "#0369A1",
      },
    },
    dark: {
      background:    "#0f172a",
      surface:       "#1e293b",
      border:        "#334155",
      textPrimary:   "#f8fafc",
      textSecondary: "#cbd5e1",
      textMuted:     "#94a3b8",
    },
    depthColors: [
      "#0EA5E9", "#22C55E", "#F59E0B",
      "#EC4899", "#8B5CF6", "#14B8A6",
    ],
  },
  requestLabel: "Request",
  replyLabel:   "Reply",
};

export default function App() {
  return <AsyncAPI asyncapi={doc} config={config} />;
}
```

### JavaScript

```jsx
import { AsyncAPI } from "apiuikit";
import doc from "./asyncapi.json";

const config = {
  show: {
    schemas: false,
    messageExamples: true,
  },
  sidebar: {
    useChannelAddressAsIdentifier: true,
  },
  theme: {
    dark: {
      background:    "#0f172a",
      surface:       "#1e293b",
      border:        "#334155",
      textPrimary:   "#f8fafc",
      textSecondary: "#cbd5e1",
      textMuted:     "#94a3b8",
    },
  },
};

export default function App() {
  return <AsyncAPI asyncapi={doc} config={config} />;
}
```

After merging with the default configuration, the resulting config looks as follows:

```js
{
  show: {
    sidebar:         true,
    info:            true,
    servers:         true,
    operations:      true,
    messages:        true,
    messageExamples: true,   // overridden from false
    schemas:         false,
  },
  sidebar: {
    useChannelAddressAsIdentifier: true,  // overridden from false
  },
  expand: {
    schemas: false,
  },
  theme: {
    dark: {
      background:    "#0f172a",
      surface:       "#1e293b",
      border:        "#334155",
      textPrimary:   "#f8fafc",
      textSecondary: "#cbd5e1",
      textMuted:     "#94a3b8",
    },
  },
  requestLabel: "Request",
  replyLabel:   "Reply",
}
```
