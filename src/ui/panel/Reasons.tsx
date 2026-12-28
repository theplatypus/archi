// In the settings of a piece or an opening: what covers what, with the heights that don't go together.
import { coveringsIn } from "../../core";
import { shownPlan } from "../../editor/store";
import { Icon } from "../Icon";
import { useEditorState } from "../useEditor";

/** Follows what is being typed. Stays on the page when it is empty, so that new reasons are announced. */
export function Reasons({ of: id }: { of: string }) {
  const plan = useEditorState(shownPlan);
  return (
    <div className="reasons" role="status">
      {coveringsIn(plan)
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
