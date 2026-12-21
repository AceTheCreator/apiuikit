import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import OpenAPI from "../OpenAPI";
import { definePlugin } from "../../../plugins/types";
import type { OpenAPIDocumentData } from "../../../types/openapi";
import exampleDoc from "../../../config/examples/openapi-petstore.json";

const asDoc = (doc: unknown) => doc as OpenAPIDocumentData;

describe("OpenAPI", () => {
  it("renders the document title and endpoint list", () => {
    render(<OpenAPI openapi={asDoc(exampleDoc)} />);

    expect(screen.getByRole("heading", { name: "Petstore API" })).toBeInTheDocument();

    const panel = within(document.getElementById("panel-endpoints")!);
    expect(panel.getAllByText("/pets").length).toBeGreaterThan(0);
    expect(panel.getByRole("button", { name: "GET /pets" })).toBeInTheDocument();
  });

  it("resolves $refs into the schemas tab", () => {
    render(<OpenAPI openapi={asDoc(exampleDoc)} />);

    fireEvent.click(screen.getByRole("tab", { name: "Schemas" }));
    const panel = within(document.getElementById("panel-schemas")!);
    expect(panel.getByText("Pet")).toBeInTheDocument();
    expect(panel.getByText("NewPet")).toBeInTheDocument();
  });

  it("hides the servers section when show.servers is false", () => {
    render(<OpenAPI openapi={asDoc(exampleDoc)} config={{ show: { servers: false } }} />);

    expect(screen.queryByText("api.example.com", { exact: false })).not.toBeInTheDocument();
  });

  it("keeps the default theme for anything a partial theme leaves out", () => {
    // Regression: any `config` replaced the defaults wholesale, so a host
    // setting only one palette color also lost the default primary scale.
    const { container } = render(
      <OpenAPI openapi={asDoc(exampleDoc)} config={{ theme: { light: { background: "#fafafa" } } }} />,
    );
    const root = container.querySelector(".apiuikit-root") as HTMLElement;
    expect(root.style.getPropertyValue("--color-background")).toBe("250 250 250");
    expect(root.style.getPropertyValue("--color-primary-600")).toBe("31 111 235");
    expect(root.style.getPropertyValue("--color-text-primary")).toBe("30 41 59");
  });

  it("applies the default theme when config has no theme at all", () => {
    const { container } = render(
      <OpenAPI openapi={asDoc(exampleDoc)} config={{ show: { search: false } }} />,
    );
    const root = container.querySelector(".apiuikit-root") as HTMLElement;
    expect(root.style.getPropertyValue("--color-primary-600")).toBe("31 111 235");
  });

  it("hides the search panel when show.search is false", () => {
    render(<OpenAPI openapi={asDoc(exampleDoc)} config={{ show: { search: false } }} />);

    expect(screen.queryByPlaceholderText("Search document...")).not.toBeInTheDocument();
  });

  it("keeps search available when the sidebar is hidden", () => {
    const { container } = render(
      <OpenAPI openapi={asDoc(exampleDoc)} config={{ show: { sidebar: false } }} />,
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
      <OpenAPI
        openapi={asDoc(exampleDoc)}
        config={{ show: { endpoints: false, webhooks: false, schemas: false } }}
      />,
    );

    expect(screen.getByRole("button", { name: "Search" })).toBeInTheDocument();
    expect(screen.queryByRole("tablist", { name: "AsyncAPI sections" })).not.toBeInTheDocument();
    const widgetRoot = container.firstElementChild as HTMLElement;
    expect(widgetRoot.children[1].className).not.toMatch(/\bpt-/);
  });

  it("applies the host top offset to sticky tabs and component-contained panels", () => {
    render(
      <OpenAPI
        openapi={asDoc(exampleDoc)}
        config={{ topOffset: 72, sidePanel: { containment: "component" } }}
      />,
    );

    const tabBar = screen
      .getByRole("tablist", { name: "AsyncAPI sections" })
      .closest(".sticky") as HTMLElement;
    expect(tabBar.style.top).toBe("72px");

    fireEvent.click(screen.getByRole("button", { name: "GET /pets" }));
    const overlay = document.querySelector(".openapi-portal-root > .z-50") as HTMLElement;
    expect(overlay.style.top).toBe("72px");
  });

  it("sticks content tabs to the top of an embedded widget scroller", () => {
    const config = { topOffset: 72 };
    const { container, rerender } = render(
      <OpenAPI openapi={asDoc(exampleDoc)} config={config} />,
    );
    const widgetRoot = container.firstElementChild as HTMLElement;
    widgetRoot.style.overflowY = "auto";
    Object.defineProperties(widgetRoot, {
      clientHeight: { configurable: true, value: 400 },
      scrollHeight: { configurable: true, value: 800 },
    });

    // Re-render after the host establishes its scrolling layout so the sticky
    // bar resolves against the widget scroller rather than the document.
    rerender(<OpenAPI openapi={asDoc(exampleDoc)} config={config} />);

    const tabBar = screen
      .getByRole("tablist", { name: "AsyncAPI sections" })
      .closest(".sticky") as HTMLElement;
    expect(tabBar.style.top).toBe("0px");
  });

  it("opens an endpoint's detail panel with responses; its only parameter (a query param) surfaces via the header's query chip, not a Parameters tab", () => {
    render(<OpenAPI openapi={asDoc(exampleDoc)} />);

    fireEvent.click(screen.getByRole("button", { name: "GET /pets" }));
    const detail = within(document.getElementById("endpoint-get /pets-detail")!);
    expect(detail.getByText("List all pets")).toBeInTheDocument();

    // Query parameters live in the panel header's chip rather than being
    // spelled into the address — GET /pets has no other parameters and no
    // request body, so the Parameters/Body request card doesn't render at all.
    fireEvent.click(screen.getByRole("button", { name: "1 query parameter" }));
    expect(within(screen.getByRole("dialog", { name: "Query parameters" })).getByText("limit")).toBeInTheDocument();
    expect(detail.queryByText(/expects the following request/i)).not.toBeInTheDocument();
  });

  it("renders a curl code sample with the resolved server URL for an endpoint's detail panel", async () => {
    render(<OpenAPI openapi={asDoc(exampleDoc)} />);

    fireEvent.click(screen.getByRole("button", { name: "GET /pets" }));
    const select = await screen.findByLabelText("Code sample language");
    fireEvent.change(select, { target: { value: "shell:curl" } });
    const codeSamples = within(document.getElementById("endpoint-get /pets-code-samples")!);
    expect(codeSamples.getByText("https://api.example.com/v1/pets", { exact: false })).toBeInTheDocument();
  });

  it("renders the constructed endpoint Markdown for the default agent prompt selection", async () => {
    render(<OpenAPI openapi={asDoc(exampleDoc)} />);

    fireEvent.click(screen.getByRole("button", { name: "GET /pets" }));
    await screen.findByLabelText("Code sample language");
    const codeSamples = within(document.getElementById("endpoint-get /pets-code-samples")!);
    expect(codeSamples.getByText("Petstore API", { exact: false })).toBeInTheDocument();
    expect(codeSamples.getByText("GET `/pets`", { exact: false })).toBeInTheDocument();
  });

  it("hides the code samples panel when show.codeSamples is false", () => {
    render(<OpenAPI openapi={asDoc(exampleDoc)} config={{ show: { codeSamples: false } }} />);

    fireEvent.click(screen.getByRole("button", { name: "GET /pets" }));
    expect(document.getElementById("endpoint-get /pets-code-samples")).toBeNull();
  });

  it("switches away from the active tab when a config change hides it", () => {
    const { rerender } = render(<OpenAPI openapi={asDoc(exampleDoc)} />);

    expect(document.getElementById("panel-endpoints")).not.toBeNull();

    rerender(<OpenAPI openapi={asDoc(exampleDoc)} config={{ show: { endpoints: false } }} />);
    expect(document.getElementById("panel-endpoints")).toBeNull();
    expect(document.getElementById("panel-schemas")).not.toBeNull();
  });

  it("renders info-level x-* extensions (x-logo and catalog entries)", async () => {
    const doc = {
      ...(exampleDoc as Record<string, unknown>),
      info: {
        ...(exampleDoc.info as Record<string, unknown>),
        "x-logo": "https://example.com/logo.svg",
        "x-x": "@PetstoreAPI",
      },
    };
    render(<OpenAPI openapi={asDoc(doc)} />);

    const masthead = screen.getByLabelText("Document toolbar");
    const logo = await within(masthead).findByRole("img", { name: "logo" });
    expect(logo).toHaveAttribute("src", "https://example.com/logo.svg");
    expect(screen.getAllByRole("img", { name: "logo" })).toHaveLength(1);
    expect(within(document.getElementById("info-panel")!).queryByRole("img")).not.toBeInTheDocument();
    expect(await screen.findByRole("link", { name: /@PetstoreAPI on X/i })).toBeInTheDocument();
  });

  it("hides catalog extensions when show.extensions is false", () => {
    const doc = {
      ...(exampleDoc as Record<string, unknown>),
      info: {
        ...(exampleDoc.info as Record<string, unknown>),
        "x-x": "@PetstoreAPI",
      },
    };
    render(<OpenAPI openapi={asDoc(doc)} config={{ show: { extensions: false } }} />);

    expect(screen.queryByRole("link", { name: /@PetstoreAPI on X/i })).not.toBeInTheDocument();
  });

  it("follows a response link to the operation its operationId names", () => {
    const doc = {
      openapi: "3.0.0",
      info: { title: "Users", version: "1.0.0" },
      paths: {
        "/users": {
          post: {
            summary: "Create a user",
            responses: {
              "201": {
                description: "Created",
                links: {
                  GetCreatedUser: {
                    operationId: "getUser",
                    description: "Fetch the newly created user",
                    parameters: { userId: "$response.body#/id" },
                  },
                },
              },
            },
          },
        },
        "/users/{userId}": {
          get: { operationId: "getUser", summary: "Retrieve a user", responses: {} },
        },
      },
    };

    render(<OpenAPI openapi={asDoc(doc)} />);

    fireEvent.click(screen.getByRole("button", { name: "POST /users" }));
    expect(screen.getByText("Create a user")).toBeInTheDocument();

    // Following the link swaps the open panel over to the linked operation.
    fireEvent.click(screen.getByRole("button", { name: "Fetch the newly created user" }));

    expect(screen.getByText("Retrieve a user")).toBeInTheDocument();
    expect(screen.queryByText("Create a user")).not.toBeInTheDocument();
  });

  describe("webhooks (OpenAPI 3.1)", () => {
    const withWebhooks = {
      ...(exampleDoc as Record<string, unknown>),
      openapi: "3.1.0",
      webhooks: {
        newPet: {
          post: {
            summary: "New pet notification",
            description: "Sent when a pet is added to the store.",
            requestBody: {
              content: { "application/json": { schema: { type: "object" } } },
            },
            responses: { "200": { description: "Acknowledged" } },
          },
        },
      },
    };

    it("adds a Webhooks tab and lists each webhook by event name", () => {
      render(<OpenAPI openapi={asDoc(withWebhooks)} />);

      fireEvent.click(screen.getByRole("tab", { name: "Webhooks" }));
      const panel = within(document.getElementById("panel-webhooks")!);

      // Keyed by event name, not a URL path, so the column says so.
      expect(panel.getByText("Webhook")).toBeInTheDocument();
      expect(panel.getByRole("button", { name: "POST newPet" })).toBeInTheDocument();
    });

    it("opens a webhook's detail panel with its own anchor id, distinct from endpoint anchors", () => {
      render(<OpenAPI openapi={asDoc(withWebhooks)} />);

      fireEvent.click(screen.getByRole("tab", { name: "Webhooks" }));
      fireEvent.click(screen.getByRole("button", { name: "POST newPet" }));

      expect(document.getElementById("webhook-post newPet-detail")).not.toBeNull();
      expect(document.getElementById("endpoint-post newPet-detail")).toBeNull();
      expect(screen.getByText("New pet notification")).toBeInTheDocument();
    });

    it("shows no Webhooks tab for a document that declares none", () => {
      render(<OpenAPI openapi={asDoc(exampleDoc)} />);

      expect(screen.queryByRole("tab", { name: "Webhooks" })).not.toBeInTheDocument();
    });

    it("hides the Webhooks tab when show.webhooks is false", () => {
      render(<OpenAPI openapi={asDoc(withWebhooks)} config={{ show: { webhooks: false } }} />);

      expect(screen.queryByRole("tab", { name: "Webhooks" })).not.toBeInTheDocument();
    });

    it("renders the Agent Prompt code sample for a webhook operation", async () => {
      render(<OpenAPI openapi={asDoc(withWebhooks)} />);

      fireEvent.click(screen.getByRole("tab", { name: "Webhooks" }));
      fireEvent.click(screen.getByRole("button", { name: "POST newPet" }));

      const container = await waitFor(() => {
        const el = document.getElementById("webhook-post newPet-code-samples");
        expect(el).not.toBeNull();
        return el!;
      });

      const codeSamples = within(container);
      expect(codeSamples.getByText("POST `newPet`", { exact: false })).toBeInTheDocument();
      expect(codeSamples.getByText("Sent when a pet is added to the store.", { exact: false })).toBeInTheDocument();
    });
  });

  it('self-heals when kind="resolved" is passed a document that still has $refs, and warns about the false promise', () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      render(<OpenAPI kind="resolved" openapi={asDoc(exampleDoc)} />);

      fireEvent.click(screen.getByRole("tab", { name: "Schemas" }));
      const bodyText = document.body.textContent ?? "";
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
      openapi: "3.0.0",
      info: { title: "Cyclic API", version: "1.0.0" },
      components: { schemas: { schema } },
    };

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      render(<OpenAPI kind="resolved" openapi={asDoc(doc)} />);
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  describe("built-in try it", () => {
    // The panel itself lives in the internal `tryit` package and is loaded
    // through a dynamic import, so these assert the gate rather than the
    // panel: whether the lazy element is created at all. That boundary is
    // the whole point of the flag — see `ShowConfig.tryIt`.
    it("renders no Try it trigger by default", () => {
      render(<OpenAPI openapi={asDoc(exampleDoc)} />);
      fireEvent.click(screen.getByRole("button", { name: "GET /pets" }));
      expect(screen.queryByRole("button", { name: /try it/i })).not.toBeInTheDocument();
    });

    it("still renders none when show.tryIt is explicitly false", () => {
      render(<OpenAPI openapi={asDoc(exampleDoc)} config={{ show: { tryIt: false } }} />);
      fireEvent.click(screen.getByRole("button", { name: "GET /pets" }));
      expect(screen.queryByRole("button", { name: /try it/i })).not.toBeInTheDocument();
    });

    it("renders the trigger once show.tryIt is on", async () => {
      render(<OpenAPI openapi={asDoc(exampleDoc)} config={{ show: { tryIt: true } }} />);
      fireEvent.click(screen.getByRole("button", { name: "GET /pets" }));
      // Awaited: the panel arrives through `lazy()`, so it is absent on the
      // first paint by design and resolves a tick later.
      expect(await screen.findByRole("button", { name: /try it/i })).toBeInTheDocument();
    });
  });

  describe("initialLocation / onLocationChange", () => {
    beforeEach(() => {
      Element.prototype.scrollIntoView = vi.fn();
    });

    it("selects, highlights, and scrolls to the endpoint named by initialLocation", async () => {
      render(<OpenAPI openapi={asDoc(exampleDoc)} initialLocation={{ tab: "endpoints", key: "get /pets" }} />);

      const detail = within(document.getElementById("endpoint-get /pets-detail")!);
      expect(detail.getByText("List all pets")).toBeInTheDocument();

      await vi.waitFor(() => {
        expect(document.getElementById("endpoint-get /pets")!.scrollIntoView).toHaveBeenCalled();
      });
    });

    it("selects the schemas tab named by initialLocation", () => {
      render(<OpenAPI openapi={asDoc(exampleDoc)} initialLocation={{ tab: "schemas", key: "Pet" }} />);

      expect(screen.getByRole("tab", { name: "Schemas", selected: true })).toBeInTheDocument();
      expect(within(document.getElementById("panel-schemas")!).getByText("Pet")).toBeInTheDocument();
    });

    it("falls back to the default tab for a bogus initialLocation without crashing", () => {
      render(<OpenAPI openapi={asDoc(exampleDoc)} initialLocation={{ tab: "not-a-real-tab" as never, key: "x" }} />);

      expect(document.getElementById("panel-endpoints")).not.toBeNull();
    });

    it("calls onLocationChange when a nav item is selected", () => {
      const onLocationChange = vi.fn();
      render(<OpenAPI openapi={asDoc(exampleDoc)} onLocationChange={onLocationChange} />);
      onLocationChange.mockClear();

      fireEvent.click(screen.getByRole("button", { name: "GET /pets" }));

      expect(onLocationChange).toHaveBeenCalledWith({ tab: "endpoints", key: "get /pets" });
    });
  });

  describe("plugins", () => {
    it("wires a `plugins` prop through to an operation's supplementary slot", () => {
      const annotate = definePlugin({
        name: "annotate",
        slots: {
          "openapi.operation.reference.supplementary": ({ method, path }) => (
            <div>
              plugin annotation for {method} {path}
            </div>
          ),
        },
      });

      render(<OpenAPI openapi={asDoc(exampleDoc)} plugins={[annotate]} />);

      fireEvent.click(screen.getByRole("button", { name: "GET /pets" }));
      expect(screen.getByText("plugin annotation for get /pets")).toBeInTheDocument();
    });

    it("wires a `plugins` prop through to an operation's tab slot", () => {
      const tryItOut = definePlugin({
        name: "try-it-out",
        slots: {
          "openapi.operation.tab": {
            label: "Try it",
            component: ({ method, path }) => (
              <div>
                try it content for {method} {path}
              </div>
            ),
          },
        },
      });

      render(<OpenAPI openapi={asDoc(exampleDoc)} plugins={[tryItOut]} />);

      fireEvent.click(screen.getByRole("button", { name: "GET /pets" }));
      fireEvent.click(screen.getByRole("tab", { name: "Try it" }));
      expect(screen.getByText("try it content for get /pets")).toBeInTheDocument();
    });

    it("wires a `plugins` prop through to the document top bar slot", () => {
      const askAi = definePlugin({
        name: "ask-ai",
        slots: {
          "openapi.document.topbar": () => <button>Ask AI</button>,
        },
      });

      render(<OpenAPI openapi={asDoc(exampleDoc)} plugins={[askAi]} />);

      expect(within(screen.getByLabelText("Document toolbar")).getByRole("button", { name: "Ask AI" })).toBeInTheDocument();
    });

    it("still renders the top bar for a `document.topbar` plugin when search, markdown export, and the logo are all hidden", () => {
      const askAi = definePlugin({
        name: "ask-ai",
        slots: {
          "openapi.document.topbar": () => <button>Ask AI</button>,
        },
      });

      render(
        <OpenAPI
          openapi={asDoc(exampleDoc)}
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
        <OpenAPI
          openapi={asDoc(exampleDoc)}
          config={{ show: { search: false, copyMarkdown: false, info: false } }}
        />,
      );

      expect(screen.queryByLabelText("Document toolbar")).not.toBeInTheDocument();
    });

    it("hides the theme mode toggle by default and renders it beside search when enabled", () => {
      const { rerender } = render(<OpenAPI openapi={asDoc(exampleDoc)} />);

      const masthead = screen.getByLabelText("Document toolbar");
      expect(within(masthead).getByRole("button", { name: "Search" })).toBeInTheDocument();
      expect(within(masthead).queryByRole("button", { name: /switch to (light|dark) mode/i })).not.toBeInTheDocument();

      rerender(<OpenAPI openapi={asDoc(exampleDoc)} config={{ show: { themeModeToggler: true } }} />);

      const searchBtn = within(masthead).getByRole("button", { name: "Search" });
      const toggleBtn = within(masthead).getByRole("button", { name: "Switch to dark mode" });
      const copyBtn = within(masthead).getByRole("button", { name: "Copy as Markdown" });
      for (const btn of [searchBtn, toggleBtn, copyBtn]) {
        expect(btn).toHaveClass("panel-toggle-btn", "bg-neutral-100");
        expect(btn).not.toHaveClass("hover:bg-neutral-200");
      }
    });
  });

  describe("search result scroll", () => {
    it("scrolls the endpoint table row into view when clicking an endpoint search result", async () => {
      const scrolled: Array<{ id: string; options: unknown }> = [];
      const originalScrollIntoView = Element.prototype.scrollIntoView;
      Element.prototype.scrollIntoView = function (this: Element, options?: boolean | ScrollIntoViewOptions) {
        scrolled.push({ id: this.id, options });
      };

      try {
        render(<OpenAPI openapi={asDoc(exampleDoc)} />);

        fireEvent.click(screen.getByRole("button", { name: "Search" }));
        fireEvent.change(screen.getByRole("combobox", { name: "Search document" }), { target: { value: "List all pets" } });
        fireEvent.click(await screen.findByText("List all pets", { selector: "div.text-sm.font-semibold" }));

        expect(document.getElementById("endpoint-get /pets-detail")).not.toBeNull();
        await vi.waitFor(() => {
          expect(scrolled).toContainEqual({
            id: "endpoint-get /pets",
            options: { behavior: "smooth", block: "center" },
          });
        });
        expect(scrolled.some((entry) => entry.id === "endpoint-get /pets-detail")).toBe(false);
      } finally {
        Element.prototype.scrollIntoView = originalScrollIntoView;
      }
    });

    it("scrolls the webhook table row into view when clicking a webhook search result", async () => {
      const scrolled: Array<{ id: string; options: unknown }> = [];
      const originalScrollIntoView = Element.prototype.scrollIntoView;
      Element.prototype.scrollIntoView = function (this: Element, options?: boolean | ScrollIntoViewOptions) {
        scrolled.push({ id: this.id, options });
      };

      const withWebhooks = {
        ...(exampleDoc as Record<string, unknown>),
        openapi: "3.1.0",
        webhooks: {
          newPet: {
            post: {
              summary: "New pet notification",
              responses: { "200": { description: "Acknowledged" } },
            },
          },
        },
      };

      try {
        render(<OpenAPI openapi={asDoc(withWebhooks)} />);

        fireEvent.click(screen.getByRole("button", { name: "Search" }));
        fireEvent.change(screen.getByRole("combobox", { name: "Search document" }), { target: { value: "New pet" } });
        fireEvent.click(await screen.findByText("New pet notification", { selector: "div.text-sm.font-semibold" }));

        expect(document.getElementById("webhook-post newPet-detail")).not.toBeNull();
        await vi.waitFor(() => {
          expect(scrolled).toContainEqual({
            id: "webhook-post newPet",
            options: { behavior: "smooth", block: "center" },
          });
        });
        expect(scrolled.some((entry) => entry.id === "webhook-post newPet-detail")).toBe(false);
      } finally {
        Element.prototype.scrollIntoView = originalScrollIntoView;
      }
    });
  });
});
