// The field that opens on a size of the selected opening: its width and the side that moves, or its distance to a neighbour.
import { type Opening, directionOf, distanceAlong, wallOf } from "../../core";
import { farEnd } from "../../editor/modes";
import type { OpeningSizing } from "../../editor/openings";
import { useEditor, useEditorState } from "../useEditor";
import { FIELD_WIDTH, Sides, SizeFrame } from "./SizeFrame";
import { besideOpening } from "./place";
import { useLeftEdge } from "./useLeftEdge";

export function OpeningSizeField() {
  const mode = useEditorState((state) => state.mode);
  // As it was before typing, so that the field stays where it is.
  const opening = useEditorState((state) => state.plan.openings.get(state.opening ?? ""));
  if (mode.kind !== "opening-size" || !opening) return null;
  return <OpenField key={`${opening.id} ${mode.part}`} mode={mode} opening={opening} />;
}

/** With a reason, so that the field covers nothing when one appears. */
const HEIGHT = { width: 184, distance: 132 };

function OpenField({ mode, opening }: { mode: OpeningSizing; opening: Opening }) {
  const editor = useEditor();
  const plan = useEditorState((state) => state.plan);
  const view = useEditorState((state) => state.view);
  const window = useEditorState((state) => state.size);
  const leftEdge = useLeftEdge();

  const isWidth = mode.part === "width";
  const wall = wallOf(plan, opening.wall);
  const direction = directionOf(plan, wall);
  const place = besideOpening(plan, opening, view, window, leftEdge, {
    along: distanceAlong(plan, wall, mode.at),
    width: FIELD_WIDTH,
    height: isWidth ? HEIGHT.width : HEIGHT.distance,
  });
  return (
    <SizeFrame
      label={isWidth ? "Width" : "Distance"}
      text={mode.text}
      reason={mode.reason}
      place={place}
      onType={(text) => editor.typeOpeningSize({ text })}
    >
      {isWidth && (
        <Sides
          ends={farEnd(direction) === "to" ? ["start", "both", "end"] : ["end", "both", "start"]}
          direction={direction}
          value={mode.moves}
          onChoose={(moves) => editor.typeOpeningSize({ moves })}
        />
      )}
    </SizeFrame>
  );
}
