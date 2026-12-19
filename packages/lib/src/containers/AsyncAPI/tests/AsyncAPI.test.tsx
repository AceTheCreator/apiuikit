import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AsyncAPI from "../AsyncAPI";
import { definePlugin } from "../../../plugins/types";
import type { AsyncAPIDocumentData } from "../../../types/schema";
import exampleDoc from "../../../config/examples/example1.json";
import avroDoc from "../../../config/examples/avro-streetlight.json";

const asDoc = (doc: unknown) => doc as AsyncAPIDocumentData;

describe("AsyncAPI", () => {
  it("renders the document title and resolves $refs into the operations list", () => {
    render(<AsyncAPI asyncapi={asDoc(exampleDoc)} />);

    expect(screen.getByRole("heading", { name: "Streetlights Kafka API" })).toBeInTheDocument();

    // The "turnOn" operation only carries a `channel: { $ref: "#/channels/lightTurnOn" }` —
    // seeing the resolved address (not a raw "$ref" string) proves resolveDocument ran end-to-end.
    // ChannelAddress splits the address across sibling spans at each {param} boundary, so a
    // single getByText regex can't match it — check the rendered text as a whole instead.
    const bodyText = document.body.textContent ?? "";
    expect(bodyText).toContain("smartylighting.streetlights.1.0.action.");
    expect(bodyText).toContain(".turn.on");
    expect(bodyText).not.toContain("$ref");
  });

  it("spaces operation details consistently with OpenAPI endpoint details", () => {
    render(<AsyncAPI asyncapi={asDoc(exampleDoc)} />);

    fireEvent.click(
      screen.getByRole("button", {
        name: /receive.*lighting\.measured/i,
      }),
    );

    expect(document.getElementById("operation-receiveLightMeasurement-detail")).toHaveClass(
      "flex",
      "flex-col",
      "gap-6",
    );
  });

  it("hides the servers section when show.servers is false", () => {
    render(<AsyncAPI asyncapi={asDoc(exampleDoc)} config={{ show: { servers: false } }} />);

    expect(screen.queryByText("test.mykafkacluster.org", { exact: false })).not.toBeInTheDocument();
  });

  it("hides the search panel when show.search is false", () => {
    render(<AsyncAPI asyncapi={asDoc(exampleDoc)} config={{ show: { search: false } }} />);

    expect(screen.queryByPlaceholderText("Search document...")).not.toBeInTheDocument();
  });

  it("keeps search available when the sidebar is hidden", () => {
    const { container } = render(
      <AsyncAPI asyncapi={asDoc(exampleDoc)} config={{ show: { sidebar: false } }} />,
    );

    expect(screen.getByRole("button", { name: "Search" })).toBeInTheDocument();
    // The sticky masthead is in flow and takes its own space; nothing above
    // it should reserve more (a leftover from when it was position: fixed).
    const widgetRoot = container.firstElementChild as HTMLElement;
    expect(widgetRoot.className).not.toMatch(/\bpt-/);
    expect(widgetRoot.children[1].className).not.toMatch(/\bpt-/);
  });

  it("does not reserve the content-bar row when no content tabs are visible", () => {
    const { container } = render(
      <AsyncAPI
        asyncapi={asDoc(exampleDoc)}
        config={{ show: { operations: false, messages: false, schemas: false } }}
      />,
    );

    expect(screen.getByRole("button", { name: "Search" })).toBeInTheDocument();
    expect(screen.queryByRole("tablist", { name: "AsyncAPI sections" })).not.toBeInTheDocument();
    const widgetRoot = container.firstElementChild as HTMLElement;
    expect(widgetRoot.children[1].className).not.toMatch(/\bpt-/);
  });

  it("moves the complete document toolbar as one unit while scrolling", async () => {
    const { container } = render(<AsyncAPI asyncapi={asDoc(exampleDoc)} />);
    const widgetRoot = container.firstElementChild as HTMLElement;
    const toolbar = screen.getByLabelText("Document toolbar");
    let top = 0;

    vi.spyOn(widgetRoot, "getBoundingClientRect").mockImplementation(
      () =>
        ({
          x: 100,
          y: top,
          top,
          left: 100,
          right: 700,
          bottom: top + 1000,
          width: 600,
          height: 1000,
          toJSON: () => ({}),
        }) as DOMRect,
    );

    top = -20;
    fireEvent.scroll(window);

    // The hidden offset is computed from the bar's own geometry rather than
    // being a flat `-150%`, so it clears its sticky position at any host
    // topOffset — DocumentTopBar.test.tsx covers that property. With no
    // topOffset set it works out to the bar's 56px height (40px row + 16px
    // padding) plus 8px of slack.
    // Positioning itself is CSS `position: sticky` (index.css), not asserted
    // here since jsdom doesn't compute real layout for it.
    await waitFor(() => {
      expect(toolbar).toHaveStyle({ transform: "translateY(-64px)" });
    });
    expect(toolbar.querySelector(".document-logo")).not.toBeNull();
    expect(within(toolbar).getByRole("button", { name: "Search" })).toBeInTheDocument();
    expect(
      within(toolbar).getByRole("button", { name: "Copy as Markdown" }),
    ).toBeInTheDocument();

    top = -10;
    fireEvent.scroll(window);

    await waitFor(() => {
      expect(toolbar).toHaveStyle({ transform: "translateY(0px)" });
    });
  });

  /**
   * Regression: the compact nav toggle (the floating bottom-right circle
   * shown when the widget is too narrow for the tick "spine") used to be
   * `position: fixed` with its own `left` computed from the widget's rect
   * and `window.innerWidth` — viewport-relative math that drifts away from
   * the widget once it's embedded in a bounded, independently-scrolling host
   * pane, the same failure mode the document toolbar had. It's now wrapped
   * in a `position: sticky` anchor instead, with the button absolutely
   * positioned inside it — not asserted here since jsdom doesn't compute
   * real sticky/absolute layout, but the button itself must no longer carry
   * its own `position: fixed`, and the popover it opens must be anchored
   * from the button's own measured rect (DocumentTopBar.test.tsx-style),
   * not recomputed from the widget's rect independently.
   */
  it("wraps the compact nav toggle in a sticky anchor instead of positioning it via viewport math", async () => {
    const { container } = render(<AsyncAPI asyncapi={asDoc(exampleDoc)} />);
    const widgetRoot = container.firstElementChild as HTMLElement;

    // Narrow enough to trigger the compact (no-gutter) trigger.
    vi.spyOn(widgetRoot, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 500,
      bottom: 800,
      width: 500,
      height: 800,
      toJSON: () => ({}),
    } as DOMRect);
    fireEvent.scroll(window);

    const toggle = await screen.findByRole("button", { name: "Open navigation" });
    expect(toggle.style.position).not.toBe("fixed");
    expect(toggle.parentElement).toHaveStyle({ position: "sticky", bottom: "0px" });

    // The popover reads its anchor from the button's own measured rect, so
    // give that rect a distinctive value and confirm the popover's position
    // is actually derived from it (not from `widgetRoot`/viewport math,
    // which would ignore this mock entirely).
    vi.spyOn(toggle, "getBoundingClientRect").mockReturnValue({
      x: 400,
      y: 700,
      top: 700,
      left: 400,
      right: 444,
      bottom: 744,
      width: 44,
      height: 44,
      toJSON: () => ({}),
    } as DOMRect);
    fireEvent.scroll(window);
    fireEvent.click(toggle);

    await screen.findByRole("button", { name: "Close navigation" });
    const popover = document.querySelector(".shadow-xl") as HTMLElement;
    expect(popover).toHaveStyle({ position: "fixed" });
    await waitFor(() => {
      // window.innerHeight/innerWidth default to 768/1024 in jsdom.
      expect(popover.style.bottom).toBe(`${768 - 700 + 8}px`);
      expect(popover.style.right).toBe(`${1024 - 444}px`);
    });
  });

  it("applies the host top offset to the sticky content tabs", () => {
    render(<AsyncAPI asyncapi={asDoc(exampleDoc)} config={{ topOffset: 64 }} />);

    const tabBar = screen
      .getByRole("tablist", { name: "AsyncAPI sections" })
      .closest(".sticky") as HTMLElement;
    expect(tabBar.style.top).toBe("64px");
  });

  it("opens the search modal via Ctrl+K/Cmd+K when the widget is hovered", () => {
    const { container } = render(<AsyncAPI asyncapi={asDoc(exampleDoc)} />);
    expect(screen.queryByRole("combobox", { name: "Search document" })).not.toBeInTheDocument();

    // Most of the widget's content (headings, table rows, schema trees) isn't
    // a focusable element, so hovering — not DOM focus — is the realistic
    // "user is engaged with this widget" signal for a plain mouse-over.
    const widgetRoot = container.firstElementChild as Element;
    fireEvent.mouseEnter(widgetRoot);
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    expect(screen.getByRole("combobox", { name: "Search document" })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("combobox", { name: "Search document" })).not.toBeInTheDocument();

    fireEvent.keyDown(document, { key: "k", metaKey: true });
    expect(screen.getByRole("combobox", { name: "Search document" })).toBeInTheDocument();
  });

  it("opens the search modal via Ctrl+K when the last click landed inside the widget", () => {
    render(<AsyncAPI asyncapi={asDoc(exampleDoc)} />);

    const heading = screen.getByRole("heading", { name: "Streetlights Kafka API" });
    fireEvent.mouseDown(heading);
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    expect(screen.getByRole("combobox", { name: "Search document" })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });

    // A subsequent click outside the widget flips the "last click" signal —
    // Ctrl+K should stop firing until the widget is interacted with again.
    fireEvent.mouseDown(document.body);
    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    expect(screen.queryByRole("combobox", { name: "Search document" })).not.toBeInTheDocument();
  });

  it("ignores Ctrl+K/Cmd+K when the widget is neither hovered, clicked, nor focused", () => {
    render(<AsyncAPI asyncapi={asDoc(exampleDoc)} />);

    fireEvent.keyDown(document, { key: "k", ctrlKey: true });
    expect(screen.queryByRole("combobox", { name: "Search document" })).not.toBeInTheDocument();
  });

  it("applies an expand.schemas config change to already-mounted schema trees", () => {
    // Minimal doc with a nested object property — `source` only renders while its
    // parent `metadata` node is expanded, which is what expand.schemas controls.
    const nestedDoc = {
      asyncapi: "3.0.0",
      info: { title: "Nested", version: "1.0.0" },
      components: {
        schemas: {
          widget: {
            type: "object",
            properties: {
              metadata: {
                type: "object",
                properties: { source: { type: "string" } },
              },
            },
          },
        },
      },
    };

    const { rerender } = render(
      <AsyncAPI asyncapi={asDoc(nestedDoc)} config={{ expand: { schemas: false } }} />,
    );

    fireEvent.click(screen.getByRole("tab", { name: "Schemas" }));
    const panel = () => within(document.getElementById("panel-schemas")!);
    expect(panel().getByText("metadata")).toBeInTheDocument();
    expect(panel().queryByText("source")).not.toBeInTheDocument();

    rerender(<AsyncAPI asyncapi={asDoc(nestedDoc)} config={{ expand: { schemas: true } }} />);
    expect(panel().getByText("source")).toBeInTheDocument();

    rerender(<AsyncAPI asyncapi={asDoc(nestedDoc)} config={{ expand: { schemas: false } }} />);
    expect(panel().queryByText("source")).not.toBeInTheDocument();
  });

  it("converts Avro multi-format payloads at render time (without parser)", () => {
    render(<AsyncAPI asyncapi={asDoc(avroDoc)} />);

    expect(
      screen.getByRole("heading", { name: "Streetlights Avro API" }),
    ).toBeInTheDocument();

    // The message payload is a raw Avro record inside a { schemaFormat,
    // schema } wrapper — no parser ran, so the lib converts it when rendering.
    fireEvent.click(screen.getByRole("tab", { name: "Messages" }));
    const messagesPanel = within(document.getElementById("panel-messages")!);
    fireEvent.click(messagesPanel.getByRole("button", { name: /show more/i }));
    expect(messagesPanel.getByText("avro 1.9.0")).toBeInTheDocument();

    // Example is the default schema tab, but its generated sample renders
    // asynchronously (json-schema-faker); switch to Schema for the converted
    // tree, which renders synchronously.
    fireEvent.click(messagesPanel.getByRole("tab", { name: "Schema" }));
    expect(messagesPanel.getByText("streetlightId")).toBeInTheDocument();

    // components.schemas entries in wrappers convert too.
    fireEvent.click(screen.getByRole("tab", { name: "Schemas" }));
    const schemasPanel = within(document.getElementById("panel-schemas")!);
    expect(schemasPanel.getByText("tags[]")).toBeInTheDocument();
  });

  it("fails soft when an Avro schema is malformed", () => {
    const doc = {
      asyncapi: "3.0.0",
      info: { title: "Broken Avro", version: "1.0.0" },
      components: {
        schemas: {
          broken: {
            schemaFormat: "application/vnd.apache.avro;version=1.9.0",
            schema: { type: "record", name: "Broken" }, // record without fields
          },
        },
      },
    };

    render(<AsyncAPI asyncapi={asDoc(doc)} />);

    fireEvent.click(screen.getByRole("tab", { name: "Schemas" }));
    expect(
      screen.getByText(/Could not convert Avro schema/),
    ).toBeInTheDocument();
  });

  it("switches away from the active tab when a config change hides it", () => {
    const { rerender } = render(<AsyncAPI asyncapi={asDoc(exampleDoc)} />);

    expect(document.getElementById("panel-operations")).not.toBeNull();

    rerender(<AsyncAPI asyncapi={asDoc(exampleDoc)} config={{ show: { operations: false } }} />);
    expect(document.getElementById("panel-operations")).toBeNull();
    expect(document.getElementById("panel-messages")).not.toBeNull();
  });

  it('self-heals when kind="resolved" is passed a document that still has $refs, and warns about the false promise', () => {
    // The "resolved" promise is verified, not trusted: resolveDocument's
    // ref scan catches the leftover $ref and inlines it anyway, and the
    // caller gets told their upstream resolution isn't doing what they think.
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      render(<AsyncAPI kind="resolved" asyncapi={asDoc(exampleDoc)} />);

      const bodyText = document.body.textContent ?? "";
      expect(bodyText).toContain("smartylighting.streetlights.1.0.action.");
      expect(bodyText).not.toContain("$ref");
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(/kind="resolved".*still contains \$ref/));
    } finally {
      warn.mockRestore();
    }
  });

  it('does not warn for kind="resolved" parser output whose only quirk is object cycles', () => {
    const schema: Record<string, unknown> = { type: "object" };
    schema.properties = { self: schema };
    const doc = {
      asyncapi: "3.0.0",
      info: { title: "Cyclic API", version: "1.0.0" },
      components: { schemas: { schema } },
    };

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      render(<AsyncAPI kind="resolved" asyncapi={asDoc(doc)} />);
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it("renders recursive $ref schemas as a circular row instead of crashing", () => {
    const doc = {
      asyncapi: "3.0.0",
      info: { title: "Recursive API", version: "1.0.0" },
      components: {
        schemas: {
          treeNode: {
            type: "object",
            properties: {
              value: { type: "string" },
              children: {
                type: "array",
                items: { $ref: "#/components/schemas/treeNode" },
              },
            },
          },
        },
      },
    };

    // expand.schemas auto-expands every node — before upfront resolution and
    // ancestor tracking, this unrolled the self-reference forever.
    render(
      <AsyncAPI asyncapi={asDoc(doc)} config={{ expand: { schemas: true } }} />,
    );

    fireEvent.click(screen.getByRole("tab", { name: "Schemas" }));
    const schemasPanel = within(document.getElementById("panel-schemas")!);

    expect(schemasPanel.getByText("value")).toBeInTheDocument();
    expect(schemasPanel.getByText(/↩/)).toBeInTheDocument();
  });

  it("opens View as Markdown as a blob even when config.markdown.url is set", async () => {
    const open = vi.fn();
    vi.stubGlobal("open", open);
    const createObjectURL = vi.fn().mockReturnValue("blob:mock-url");
    Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() });

    render(<AsyncAPI asyncapi={asDoc(exampleDoc)} config={{ markdown: { url: "/docs/streetlights.md" } }} />);

    fireEvent.click(screen.getByRole("button", { name: "Copy as Markdown" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /View as Markdown/ }));

    const blob = createObjectURL.mock.calls[0][0] as Blob;
    expect(await blob.text()).toContain("> ## Agent Instructions");
    expect(open).toHaveBeenCalledWith("blob:mock-url", "_blank");

    vi.unstubAllGlobals();
  });

  describe("built-in try it", () => {
    // Mirrors OpenAPI's: these assert the gate rather than the WebSocket
    // panel itself, which lives in @apiuikit/ws-try-it-plugin.
    const wsDoc = asDoc({
      asyncapi: "3.0.0",
      info: { title: "Echo", version: "1.0.0" },
      servers: { local: { host: "localhost:8787", protocol: "ws" } },
      channels: { echo: { address: "/echo" } },
      operations: { echo: { action: "send", channel: { address: "/echo" } } },
    });
    const kafkaDoc = asDoc({
      asyncapi: "3.0.0",
      info: { title: "Kafka", version: "1.0.0" },
      servers: { broker: { host: "localhost:9092", protocol: "kafka" } },
      channels: { echo: { address: "/echo" } },
      operations: { echo: { action: "send", channel: { address: "/echo" } } },
    });
    const openOperation = () =>
      fireEvent.click(screen.getByRole("button", { name: /send.*\/echo/i }));

    it("renders no Try it trigger by default", () => {
      render(<AsyncAPI asyncapi={wsDoc} />);
      openOperation();
      expect(screen.queryByRole("button", { name: /try it/i })).not.toBeInTheDocument();
    });

    it("renders the trigger once show.tryIt is on", async () => {
      render(<AsyncAPI asyncapi={wsDoc} config={{ show: { tryIt: true } }} />);
      openOperation();
      // Awaited: the panel arrives through `lazy()`.
      expect(await screen.findByRole("button", { name: /try it/i })).toBeInTheDocument();
    });

    it("renders none for an operation with no WebSocket server", async () => {
      render(<AsyncAPI asyncapi={kafkaDoc} config={{ show: { tryIt: true } }} />);
      openOperation();
      // Let the lazy chunk resolve, so absence isn't just "not loaded yet".
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(screen.queryByRole("button", { name: /try it/i })).not.toBeInTheDocument();
    });
  });

  describe("plugins", () => {
    it("wires a `plugins` prop through to an operation's supplementary slot", () => {
      const annotate = definePlugin({
        name: "annotate",
        slots: {
          "asyncapi.operation.reference.supplementary": ({ operationId }) => <div>plugin annotation for {operationId}</div>,
        },
      });

      render(<AsyncAPI asyncapi={asDoc(exampleDoc)} plugins={[annotate]} />);

      fireEvent.click(
        screen.getByRole("button", { name: "SEND smartylighting.streetlights.1.0.action.{streetlightId}.turn.on" }),
      );
      expect(screen.getByText("plugin annotation for turnOn")).toBeInTheDocument();
    });

    it("wires a `plugins` prop through to an operation's tab slot", () => {
      const sendIt = definePlugin({
        name: "send-it",
        slots: {
          "asyncapi.operation.tab": {
            label: "Send it",
            component: ({ operationId }) => <div>send it content for {operationId}</div>,
          },
        },
      });

      render(<AsyncAPI asyncapi={asDoc(exampleDoc)} plugins={[sendIt]} />);

      fireEvent.click(
        screen.getByRole("button", { name: "SEND smartylighting.streetlights.1.0.action.{streetlightId}.turn.on" }),
      );
      fireEvent.click(screen.getByRole("tab", { name: "Send it" }));
      expect(screen.getByText("send it content for turnOn")).toBeInTheDocument();
    });

    it("wires a `plugins` prop through to the document top bar slot", () => {
      const askAi = definePlugin({
        name: "ask-ai",
        slots: {
          "asyncapi.document.topbar": () => <button>Ask AI</button>,
        },
      });

      render(<AsyncAPI asyncapi={asDoc(exampleDoc)} plugins={[askAi]} />);

      expect(within(screen.getByLabelText("Document toolbar")).getByRole("button", { name: "Ask AI" })).toBeInTheDocument();
    });

    it("still renders the top bar for a `document.topbar` plugin when search, markdown export, and the logo are all hidden", () => {
      const askAi = definePlugin({
        name: "ask-ai",
        slots: {
          "asyncapi.document.topbar": () => <button>Ask AI</button>,
        },
      });

      render(
        <AsyncAPI
          asyncapi={asDoc(exampleDoc)}
          config={{ show: { search: false, copyMarkdown: false, info: false } }}
          plugins={[askAi]}
        />,
      );

      const masthead = screen.getByLabelText("Document toolbar");
      expect(within(masthead).getByRole("button", { name: "Ask AI" })).toBeInTheDocument();
      expect(within(masthead).queryByPlaceholderText("Search document...")).not.toBeInTheDocument();
      expect(within(masthead).queryByRole("button", { name: /switch to (light|dark) mode/i })).not.toBeInTheDocument();
    });

    it("hides the top bar entirely when it has no controls, no logo, and no topbar plugin", () => {
      render(
        <AsyncAPI
          asyncapi={asDoc(exampleDoc)}
          config={{ show: { search: false, copyMarkdown: false, info: false } }}
        />,
      );

      expect(screen.queryByLabelText("Document toolbar")).not.toBeInTheDocument();
    });

    it("hides the theme mode toggle by default and renders and toggles it beside search when enabled", () => {
      const { container, rerender } = render(<AsyncAPI asyncapi={asDoc(exampleDoc)} />);

      const root = container.querySelector(".apiuikit-root") as HTMLElement;
      const masthead = screen.getByLabelText("Document toolbar");
      expect(within(masthead).getByRole("button", { name: "Search" })).toBeInTheDocument();
      expect(within(masthead).queryByRole("button", { name: /switch to (light|dark) mode/i })).not.toBeInTheDocument();

      rerender(<AsyncAPI asyncapi={asDoc(exampleDoc)} config={{ show: { themeModeToggler: true } }} />);

      const toggle = within(masthead).getByRole("button", { name: "Switch to dark mode" });
      expect(root.dataset.theme).toBe("light");

      fireEvent.click(toggle);
      expect(root.dataset.theme).toBe("dark");
      expect(within(masthead).getByRole("button", { name: "Switch to light mode" })).toBeInTheDocument();
    });
  });
});
