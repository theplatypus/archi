// In the settings of a piece or an opening: what covers what, and what is too tall for the ceiling, with the heights that don't go together.
import { coveringsIn, tooTallIn } from "../../core";
import { shownCeiling, shownPlan } from "../../editor/store";
import { Icon } from "../Icon";
import { useEditorState } from "../useEditor";

/** Follows what is being typed. Stays on the page when it is empty, so that new reasons are announced. */
export function Reasons({ of: id }: { of: string }) {
  const plan = useEditorState(shownPlan);
  const ceiling = useEditorState(shownCeiling);
  return (
    <div className="reasons" role="status">
      {[...coveringsIn(plan), ...tooTallIn({ plan, ceiling })]
        .filter(({ piece, opening }) => piece === id || opening === id)
        .map(({ piece, opening, message }) => (
          <p key={`${piece} ${opening}`}>
            <Icon name="warning" />
            {message}.
          </p>
        ))}
    </div>
  );
}
