import { memo } from "react";
import { type Plan, type Point, type Wall, computed, directionOf, wallsAt } from "../../core";
import { gripAttributes } from "./useGestures";

export const pathOf = (points: readonly Point[]) => `M${points.map((p) => `${p.x} ${p.y}`).join("L")}Z`;

const NEARLY_STRAIGHT = 0.92;

function cursorFor(plan: Plan, wall: Wall) {
  if (wall.locked) return "default";
  const direction = directionOf(plan, wall);
  if (Math.abs(direction.y) > NEARLY_STRAIGHT) return "ew-resize";
  return Math.abs(direction.x) > NEARLY_STRAIGHT ? "ns-resize" : "move";
}

/** Drawn in millimetres, so that it only changes with the plan or the selection, and not with the view. */
export const Walls = memo(function Walls({ plan, selection }: { plan: Plan; selection: readonly string[] }) {
  const { walls, joints } = computed(plan);
  const isSelected = (wall: string) => selection.includes(wall);
  // Selected walls come last, so that they are drawn over their neighbours.
  const ordered = [...plan.walls.values()].sort((a, b) => Number(isSelected(a.id)) - Number(isSelected(b.id)));
  return (
    <>
      {ordered.map(({ id }) => (
        <path key={id} className={isSelected(id) ? "wall selected" : "wall"} d={pathOf(walls.get(id)?.points ?? [])} />
      ))}
      {[...joints.values()]
        .filter(({ corner, points }) => points.length > 4 || !wallsAt(plan, corner).some((wall) => isSelected(wall.id)))
        .map(({ corner, points }) => (
          <path key={corner} className="wall" d={pathOf(points)} />
        ))}
      {ordered.map((wall) => (
        <path
          key={`${wall.id} grip`}
          className="wall-grip"
          style={{ cursor: cursorFor(plan, wall) }}
          d={pathOf(walls.get(wall.id)?.points ?? [])}
          {...gripAttributes({ kind: "wall", id: wall.id })}
        />
      ))}
    </>
  );
});
