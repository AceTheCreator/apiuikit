import { useDocumentContext } from "../contexts";
import MoonIcon from "../icons/Moon";
import SunIcon from "../icons/Sun";

/**
 * Built-in toolbar button that toggles the rendered document's light/dark
 * mode via `DocumentContext.toggleThemeMode`. Hidden unless `DocumentContext`
 * provides a toggle handler; layouts gate it with `show.themeModeToggler`.
 */
export default function ThemeModeToggle() {
  const { resolvedMode, toggleThemeMode } = useDocumentContext();
  if (!toggleThemeMode) return null;

  const isDark = resolvedMode === "dark";
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      onClick={toggleThemeMode}
      title={label}
      aria-label={label}
      aria-pressed={isDark}
      className="panel-toggle-btn bg-neutral-100 hover:bg-neutral-200"
    >
      {isDark ? <SunIcon aria-hidden="true" /> : <MoonIcon aria-hidden="true" />}
    </button>
  );
}
