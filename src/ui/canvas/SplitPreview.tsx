import { computed } from "../../core";
import type { Cut } from "../../editor/modes";
import { type View, toScreen } from "../../editor/view";
import { AWAY, SizeLine } from "./Sizes";

/** The cut point, and the length on each side of it, inside and outside. */
export function SplitPreview({ cut, view }: { cut: Cut; view: View }) {
  const { rooms, outside, joints } = computed(cut.preview);
  const isHalf = ({ wall }: { wall: string }) => wall === cut.wall || wall === cut.newWall;
  const halves = [
    ...rooms.flatMap(({ faces }) => faces.filter(isHalf).map((face) => ({ face, away: AWAY.inside + 2 }))),
    ...outside.flatMap((faces) => faces.filter(isHalf).map((face) => ({ face, away: AWAY.outside + 2 }))),
  ];
  const joint = joints.get(cut.corner);
  const at = joint && toScreen(view, joint.middle);
  return (
    <>
      {halves.map(({ face, away }) => (
        <SizeLine
          key={[face.wall, face.side, face.from, face.to, away].join(" ")}
          from={toScreen(view, face.start)}
          to={toScreen(view, face.end)}
          away={away}
          name={face}
          length={face.length}
          look="chip"
        />
      ))}
      {at && (
        <g className="cut" transform={`translate(${at.x} ${at.y})`}>
          <circle r={8} />
          <path d="M-3.5 0h7M0-3.5v7" />
        </g>
      )}
    </>
  );
}
