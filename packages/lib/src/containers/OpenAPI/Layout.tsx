import { ErrorBoundary } from "../../components/ErrorBoundary";
import { useState } from "react";
import OpenAPIDocumentProvider from "./OpenAPIDocumentProvider";
import ContentTab, { ContentTabItem } from "../../components/ContentTab";
import DocumentTopBar from "../../components/DocumentTopBar";
import { OpenAPINavigation, OpenAPINavTab } from "../../components/Navigation";
import SearchPanel from "../../components/SearchPanel";
import ThemeModeToggle from "../../components/ThemeModeToggle";
import MarkdownExportMenu from "../../components/MarkdownExportMenu";
import { useOpenAPISearch } from "../../hooks/useOpenAPISearch";
import { useSpecLayoutController, SpecLocation } from "../../hooks/useSpecLayoutController";
import { openApiToMarkdown } from "../../helpers/toMarkdown";
import { ConfigInterface } from "../../config";
import type { ApiuikitPlugin } from "../../plugins/types";
import { PluginSlot } from "../../plugins/PluginSlot";
import IconConnection from "../../icons/Connection";
import IconOperation from "../../icons/Operation";
import IconSchema from "../../icons/Schema";
import OpenAPIInformation from "../Information/OpenAPIInformation";
import {
  hasInformationLogo,
  InformationLogo,
} from "../Information/InformationSection";
import OpenAPIServers from "../Server/OpenAPIServers";
import Paths from "../Path/Paths";
import Schemas from "../Schema/Schemas";
import { OpenAPIDocumentData } from "../../types/openapi";

export interface OpenAPILayoutProps {
  openapi: OpenAPIDocumentData;
  config: ConfigInterface;
  plugins?: ApiuikitPlugin[];
  initialLocation?: SpecLocation<OpenAPITabKey> | null;
  onLocationChange?: (location: SpecLocation<OpenAPITabKey> | null) => void;
}

type OpenAPITabKey = OpenAPINavTab;

const isOpenAPITabKey = (value: string): value is OpenAPITabKey =>
  value === "endpoints" || value === "webhooks" || value === "schemas";

/** Mirrors the id each section already renders its selected item under (see Paths.tsx, Schema/Schemas.tsx, Server/OpenAPIServers.tsx). */
const getTargetId = (section: OpenAPITabKey | "servers", key: string) => {
  switch (section) {
    case "webhooks":
      return `webhook-${key}`;
    case "schemas":
      return `schema-${key}`;
    case "servers":
      return `server-${key}`;
    default:
      return `endpoint-${key}`;
  }
};

export default function Layout({ openapi, config, plugins, initialLocation, onLocationChange }: OpenAPILayoutProps) {
  const show = config.show ?? {};
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMarkdownOpen, setIsMarkdownOpen] = useState(false);
  const hasTopControls =
    show.search !== false || show.copyMarkdown !== false || show.themeModeToggler !== false;
  const hasTopLogo = show.info !== false && hasInformationLogo(openapi.info);
  // A plugin filling the topbar slot earns the bar its own existence too —
  // otherwise a host that hides both built-in controls (and has no logo)
  // would silently hide every topbar plugin along with them, with no way
  // for the plugin to opt back in.
  const hasTopBarPlugin = plugins?.some((plugin) => Boolean(plugin.slots["openapi.document.topbar"])) ?? false;
  const hasMasthead = hasTopControls || hasTopLogo || hasTopBarPlugin;

  // Webhooks are 3.1-only and rare, so unlike the other tabs this one appears
  // only when the document actually declares some — an always-empty Webhooks
  // tab on every 3.0 document would be noise.
  const webhooks = openapi.webhooks ?? {};
  const hasWebhooks = Object.keys(webhooks).length > 0;

  const tabs: ContentTabItem[] = [
    ...(show.endpoints !== false ? [{ id: "endpoints", name: "Endpoints", icon: IconOperation }] : []),
    ...(hasWebhooks && show.webhooks !== false
      ? [{ id: "webhooks", name: "Webhooks", icon: IconConnection }]
      : []),
    ...(show.schemas !== false ? [{ id: "schemas", name: "Schemas", icon: IconSchema }] : []),
  ];

  const { query: searchQuery, setQuery: setSearchQuery, results: searchResults } =
    useOpenAPISearch(openapi, { threshold: 0.3, limit: 20 });

  const {
    effectiveTab,
    focusTab,
    navActiveSection,
    selected,
    setSelectedKey,
    selectedNavItem,
    handleSearchSelect,
    handleNavItemSelect,
    handleNavServerSelect,
    handleContentTabChange,
    schemaFocusTarget,
  } = useSpecLayoutController<OpenAPITabKey>({
    tabs,
    defaultTab: "endpoints",
    isTabKey: isOpenAPITabKey,
    sections: [
      { id: "endpoints", visible: show.endpoints !== false },
      { id: "webhooks", visible: hasWebhooks && show.webhooks !== false },
      { id: "schemas", visible: show.schemas !== false },
      { id: "servers", visible: show.servers !== false },
    ],
    searchQuery,
    initialLocation,
    onLocationChange,
    getTargetId,
  });

  const serverUrls = (openapi.servers ?? []).map((server) => server.url);

  const activeContent =
    effectiveTab === "endpoints" ? (
      <Paths
        paths={openapi.paths ?? {}}
        security={openapi.security}
        securitySchemes={openapi.components?.securitySchemes}
        selectedKey={selected.endpoints}
        onSelectKey={(key) => setSelectedKey("endpoints", key)}
      />
    ) : effectiveTab === "webhooks" ? (
      <Paths
        paths={webhooks}
        security={openapi.security}
        securitySchemes={openapi.components?.securitySchemes}
        selectedKey={selected.webhooks}
        onSelectKey={(key) => setSelectedKey("webhooks", key)}
        columnLabel="Webhook"
        idPrefix="webhook"
      />
    ) : effectiveTab === "schemas" ? (
      <Schemas
        schemas={openapi.components?.schemas ?? {}}
        selectedKey={selected.schemas}
        focusTarget={schemaFocusTarget}
      />
    ) : null;

  return (
    <OpenAPIDocumentProvider document={openapi} config={config} plugins={plugins}>
      <div className="px-4">
        {hasMasthead && (
          <DocumentTopBar
            logo={hasTopLogo ? <InformationLogo source={openapi.info} /> : undefined}
            forceVisible={isSearchOpen || isMarkdownOpen}
          >
            <PluginSlot name="openapi.document.topbar" context={{ document: openapi }} />
            {show.search !== false && (
              <SearchPanel
                query={searchQuery}
                onQueryChange={setSearchQuery}
                results={searchResults}
                onSelectResult={handleSearchSelect}
                onOpenChange={setIsSearchOpen}
              />
            )}
            {show.themeModeToggler !== false && <ThemeModeToggle />}
            {show.copyMarkdown !== false && (
              <MarkdownExportMenu
                serialize={(deref) => openApiToMarkdown(openapi, deref)}
                onOpenChange={setIsMarkdownOpen}
              />
            )}
          </DocumentTopBar>
        )}
        {show.info !== false && (
          <div id="info-panel">
            <OpenAPIInformation
              info={openapi.info}
              tags={openapi.tags}
              externalDocs={openapi.externalDocs}
              showLogo={false}
            />
          </div>
        )}
        {show.servers !== false && serverUrls.length > 0 && (
          <div id={selected.servers ?? "server-0"}>
            <OpenAPIServers
              servers={openapi.servers!}
              selectedServer={selected.servers}
              onSelectServer={(key) => setSelectedKey("servers", key)}
            />
          </div>
        )}
        <ContentTab tabs={tabs} current={effectiveTab} onChange={handleContentTabChange} />
        {effectiveTab && (
          <div id={`panel-${effectiveTab}`} role="tabpanel" aria-labelledby={`tab-${effectiveTab}`}>
            <ErrorBoundary
              resetKey={openapi}
              key={`${effectiveTab}-${selected.endpoints}-${selected.webhooks}-${selected.schemas}`}
              fallback={<p role="alert">This section could not be rendered. Other sections are still available.</p>}
            >
              {activeContent}
            </ErrorBoundary>
          </div>
        )}
        {/* Last on purpose: on narrow layouts the nav's floating button hangs
            off a zero-height `position: sticky; bottom: 0` anchor rendered
            here. Sticky only pulls an element *up* to the bottom edge, so the
            anchor has to sit at the end of the document — rendered mid-way,
            the button scrolled off with the content once you passed it. */}
        {show.sidebar !== false && (
          <OpenAPINavigation
            paths={show.endpoints !== false ? openapi.paths : undefined}
            webhooks={hasWebhooks && show.webhooks !== false ? webhooks : undefined}
            schemas={show.schemas !== false ? openapi.components?.schemas : undefined}
            servers={show.servers !== false ? serverUrls : undefined}
            hasInfo={show.info !== false}
            activeTab={navActiveSection}
            onTabChange={focusTab}
            onItemSelect={handleNavItemSelect}
            onSelectServer={handleNavServerSelect}
            selectedItem={selectedNavItem}
          />
        )}
      </div>
    </OpenAPIDocumentProvider>
  );
}
