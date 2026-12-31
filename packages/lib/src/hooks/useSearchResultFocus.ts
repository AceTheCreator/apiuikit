import { useEffect, useRef } from "react";
import { highlightSearchMatch } from "../helpers/textHighlight";

export interface ActiveHighlight {
  targetId: string;
  /** Element id to scroll into view instead of `targetId` (e.g. an operation's table row behind a SidePanel detail block). */
  scrollTargetId?: string;
  /** Vertical alignment passed to `scrollIntoView` (defaults to `"start"`). */
  scrollBlock?: ScrollLogicalPosition;
  query: string;
  highlight: boolean;
}

/**
 * Scrolls to `scrollTargetId ?? targetId` and highlights a search result's
 * `targetId` element once each exists in the DOM, retrying since a target may
 * not be rendered yet (e.g. the tab holding it just changed or the SidePanel
 * detail mounted asynchronously). Shared behind both AsyncAPI/Layout.tsx and
 * OpenAPI/Layout.tsx, which otherwise duplicated this effect verbatim.
 *
 * `deps` should list every piece of state that changes which DOM subtree is
 * currently rendered (active tab, selected item keys, focus targets, ...) —
 * anything that could change whether `activeHighlight.targetId` already
 * exists in the DOM. Its length must stay constant across renders for a given
 * call site, same as any other hook dependency list.
 */
export function useSearchResultFocus(activeHighlight: ActiveHighlight | null, deps: readonly unknown[]) {
  const lastScrolledHighlightRef = useRef<ActiveHighlight | null>(null);

  useEffect(() => {
    if (!activeHighlight) return;
    const {
      targetId,
      scrollTargetId = targetId,
      scrollBlock = "start",
      query,
      highlight,
    } = activeHighlight;
    let cancelled = false;

    const waitForElement = (elementId: string, onFound: (element: HTMLElement) => void) => {
      let attempt = 0;
      const poll = () => {
        if (cancelled) return;
        const element = document.getElementById(elementId);
        if (element) {
          onFound(element);
          return;
        }
        if (attempt < 40) {
          attempt += 1;
          setTimeout(poll, 50);
        }
      };
      setTimeout(poll, 50);
    };

    const scrollIntoViewOnce = (element: HTMLElement) => {
      if (lastScrolledHighlightRef.current === activeHighlight) return;
      try {
        element.scrollIntoView({ behavior: "smooth", block: scrollBlock });
      } catch {
        // ignore, highlighting still proceeds below
      }
      lastScrolledHighlightRef.current = activeHighlight;
    };

    const refreshHighlight = (attempt: number) => {
      if (cancelled) return;
      const target = document.getElementById(targetId);
      if (target) highlightSearchMatch(target, query);
      if (attempt < 6) setTimeout(() => refreshHighlight(attempt + 1), 100);
    };

    if (scrollTargetId === targetId) {
      waitForElement(targetId, (target) => {
        scrollIntoViewOnce(target);
        if (highlight) refreshHighlight(0);
      });
    } else {
      waitForElement(scrollTargetId, scrollIntoViewOnce);
      if (highlight) {
        waitForElement(targetId, () => refreshHighlight(0));
      }
    }

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeHighlight, ...deps]);
}
