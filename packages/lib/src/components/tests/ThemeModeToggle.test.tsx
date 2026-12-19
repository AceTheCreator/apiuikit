import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import OpenAPI from "../../containers/OpenAPI/OpenAPI";
import AsyncAPI from "../../containers/AsyncAPI/AsyncAPI";
import ThemeModeToggle from "../ThemeModeToggle";
import { DocumentContext, useDocumentContext, type DocumentContextValue } from "../../contexts";
import { definePlugin } from "../../plugins/types";
import type { OpenAPIDocumentData } from "../../types/openapi";
import type { AsyncAPIDocumentData } from "../../types/schema";
import openapiDoc from "../../config/examples/openapi-petstore.json";
import asyncapiDoc from "../../config/examples/example1.json";

const asOpenAPI = (doc: unknown) => doc as OpenAPIDocumentData;
const asAsyncAPI = (doc: unknown) => doc as AsyncAPIDocumentData;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ThemeModeToggle", () => {
  it("renders nothing when DocumentContext provides no toggleThemeMode handler", () => {
    const value = {
      specType: "openapi",
      document: asOpenAPI(openapiDoc),
      deref: () => undefined,
      portalHost: null,
      rootElement: null,
      sidePanelContainment: "viewport",
      resolvedMode: "light",
      depthColors: [],
      showExtensions: true,
      showCodeSamples: true,
    } as DocumentContextValue;

    const { container } = render(
      <DocumentContext.Provider value={value}>
        <ThemeModeToggle />
      </DocumentContext.Provider>,
    );

    expect(container.firstChild).toBeNull();
  });

  it("initializes from config.theme.mode, toggles light/dark internally, and ignores subsequent config mode changes once clicked", () => {
    function ThemeProbe() {
      const { resolvedMode } = useDocumentContext();
      return <span data-testid="plugin-mode">{resolvedMode}</span>;
    }

    const modeProbe = definePlugin({
      name: "mode-probe",
      slots: {
        "openapi.document.topbar": () => <ThemeProbe />,
      },
    });

    const { container, rerender } = render(
      <OpenAPI
        openapi={asOpenAPI(openapiDoc)}
        config={{ show: { themeModeToggler: true }, theme: { mode: "dark" } }}
        plugins={[modeProbe]}
      />,
    );

    const root = container.querySelector(".apiuikit-root") as HTMLElement;
    expect(root.dataset.theme).toBe("dark");
    expect(screen.getByTestId("plugin-mode")).toHaveTextContent("dark");

    const lightBtn = screen.getByRole("button", { name: "Switch to light mode" });
    expect(lightBtn).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(lightBtn);
    expect(root.dataset.theme).toBe("light");
    expect(screen.getByTestId("plugin-mode")).toHaveTextContent("light");

    const darkBtn = screen.getByRole("button", { name: "Switch to dark mode" });
    expect(darkBtn).toHaveAttribute("aria-pressed", "false");

    // Re-rendering with config.theme.mode still "dark" must not overwrite the user's toggle state.
    rerender(
      <OpenAPI
        openapi={asOpenAPI(openapiDoc)}
        config={{ show: { themeModeToggler: true }, theme: { mode: "dark" } }}
        plugins={[modeProbe]}
      />,
    );
    expect(root.dataset.theme).toBe("light");
    expect(screen.getByTestId("plugin-mode")).toHaveTextContent("light");
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Switch to dark mode" }));
    expect(root.dataset.theme).toBe("dark");
    expect(screen.getByTestId("plugin-mode")).toHaveTextContent("dark");
  });

  it("supports system initial mode and freezes the user's toggle choice afterwards", () => {
    const mql = {
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal("matchMedia", vi.fn().mockReturnValue(mql));

    const { container } = render(
      <OpenAPI
        openapi={asOpenAPI(openapiDoc)}
        config={{ show: { themeModeToggler: true }, theme: { mode: "system" } }}
      />,
    );

    const root = container.querySelector(".apiuikit-root") as HTMLElement;
    expect(root.dataset.theme).toBe("dark");

    fireEvent.click(screen.getByRole("button", { name: "Switch to light mode" }));
    expect(root.dataset.theme).toBe("light");
  });

  it("hides the toggle by default and follows config.theme strictly", () => {
    const { container, rerender } = render(
      <AsyncAPI
        asyncapi={asAsyncAPI(asyncapiDoc)}
        config={{ theme: { mode: "light" } }}
      />,
    );

    const root = container.querySelector(".apiuikit-root") as HTMLElement;
    expect(root.dataset.theme).toBe("light");
    expect(screen.queryByRole("button", { name: /switch to (light|dark) mode/i })).not.toBeInTheDocument();

    rerender(
      <AsyncAPI
        asyncapi={asAsyncAPI(asyncapiDoc)}
        config={{ theme: { mode: "dark" } }}
      />,
    );
    expect(root.dataset.theme).toBe("dark");
    expect(screen.queryByRole("button", { name: /switch to (light|dark) mode/i })).not.toBeInTheDocument();
  });

  it("hides the toggle and follows config.theme strictly when show.themeModeToggler is false", () => {
    const { container, rerender } = render(
      <AsyncAPI
        asyncapi={asAsyncAPI(asyncapiDoc)}
        config={{ show: { themeModeToggler: false }, theme: { mode: "light" } }}
      />,
    );

    const root = container.querySelector(".apiuikit-root") as HTMLElement;
    expect(root.dataset.theme).toBe("light");
    expect(screen.queryByRole("button", { name: /switch to (light|dark) mode/i })).not.toBeInTheDocument();

    rerender(
      <AsyncAPI
        asyncapi={asAsyncAPI(asyncapiDoc)}
        config={{ show: { themeModeToggler: false }, theme: { mode: "dark" } }}
      />,
    );
    expect(root.dataset.theme).toBe("dark");
  });

  it("reverts to following config.theme if show.themeModeToggler flips from true to false after a toggle", () => {
    const { container, rerender } = render(
      <OpenAPI
        openapi={asOpenAPI(openapiDoc)}
        config={{ show: { themeModeToggler: true }, theme: { mode: "light" } }}
      />,
    );

    const root = container.querySelector(".apiuikit-root") as HTMLElement;
    fireEvent.click(screen.getByRole("button", { name: "Switch to dark mode" }));
    expect(root.dataset.theme).toBe("dark");

    rerender(
      <OpenAPI
        openapi={asOpenAPI(openapiDoc)}
        config={{ show: { themeModeToggler: false }, theme: { mode: "light" } }}
      />,
    );
    expect(root.dataset.theme).toBe("light");
    expect(screen.queryByRole("button", { name: /switch to (light|dark) mode/i })).not.toBeInTheDocument();
  });
});
