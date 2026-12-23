import { useEditorState } from "../useEditor";

/** Where the rail ends, and the panel when one is open, with a gap. See theme.css. */
const AFTER = { rail: 106, panel: 344 };

/** What follows the selection stays to the right of this, so that it never covers a control. */
export const useLeftEdge = (): number => useEditorState((state) => (state.panel ? AFTER.panel : AFTER.rail));
