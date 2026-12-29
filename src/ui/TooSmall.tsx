// Says what Archi is made for, on a phone or in a small window. Only in the page for the web, which people open from anywhere.
import { type ReactNode, useState, useSyncExternalStore } from "react";
import icon from "../../design/icon.svg?raw";
import { hasUnsavedChanges } from "../editor/store";
import { SOURCE } from "../online";
import { Away } from "./About";
import { useEditorState } from "./useEditor";

const fits = matchMedia("(min-width: 760px) and (any-pointer: fine)");
const onFits = (listener: () => void) => {
  fits.addEventListener("change", listener);
  return () => fits.removeEventListener("change", listener);
};

/** Shows the editor where there is room for it. It never takes away a plan with changes that aren't saved. */
export function TooSmall({ children }: { children: ReactNode }) {
  const isSmall = !useSyncExternalStore(onFits, () => fits.matches);
  const isUnsaved = useEditorState(hasUnsavedChanges);
  const [wasKept, setWasKept] = useState(false);
  // Once shown, the plan stays until there is room again: it would be gone right after saving otherwise.
  const isKept = isSmall && (wasKept || isUnsaved);
  if (isKept !== wasKept) setWasKept(isKept);
  if (isSmall && !isKept) return <MadeFor />;
  return (
    <>
      {isKept && (
        <p className="narrow" role="status">
          This window is narrow for Archi. Your plan is still here: make the window wider.
        </p>
      )}
      {children}
    </>
  );
}

function MadeFor() {
  return (
    <main className="too-small">
      <img src={`data:image/svg+xml,${encodeURIComponent(icon)}`} alt="" />
      <h1>Archi needs a computer</h1>
      <p>Archi is for drawing and furnishing a home, wall by wall, with a mouse or a trackpad.</p>
      <p>Open this address on a computer, in a window at least 760 pixels wide.</p>
      <p className="links">
        <Away to="/privacy">Privacy</Away>
        {SOURCE !== undefined && <Away to={SOURCE}>Source</Away>}
      </p>
    </main>
  );
}
