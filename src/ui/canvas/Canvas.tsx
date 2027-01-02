// The plan, seen from above.
import { useRef } from "react";
import { computed } from "../../core";
import { type OtherFloor, othersOf } from "../../editor/floors";
import { replacedFace } from "../../editor/openings";
import { lockInTheWay, shownCeiling, shownPlan } from "../../editor/store";
import type { View } from "../../editor/view";
import { useEditorState } from "../useEditor";
import { CoveringSigns, Coverings } from "./Coverings";
import { DrawingPreview } from "./DrawingPreview";
import { Fresh } from "./Fresh";
import { GestureMarks } from "./GestureHints";
import { Handles } from "./Handles";
import { LevelLabels } from "./LevelLabels";
import { Locks } from "./Locks";
import { OpeningHandles, OpeningMarks } from "./OpeningMarks";
import { Openings } from "./Openings";
import { FloorGaps, FloorTags, OtherFloors } from "./OtherFloors";
import { PieceHandles, PieceMarks } from "./PieceMarks";
import { PieceNames, Pieces } from "./Pieces";
import { RoomLabel } from "./RoomLabel";
import { Sills } from "./Sills";
import { Sizes } from "./Sizes";
import { SplitPreview } from "./SplitPreview";
import { StepMarks } from "./StepMarks";
import { StepPreview } from "./StepPreview";
import { StepHandles, Steps } from "./Steps";
import { useGestures } from "./useGestures";
import { useView } from "./useView";
import { Walls, pathOf } from "./Walls";

const NONE: readonly OtherFloor[] = [];

export function Canvas() {
  const canvas = useRef<SVGSVGElement>(null);
  const plan = useEditorState(shownPlan);
  const ceiling = useEditorState(shownCeiling);
  const view = useEditorState((state) => state.view);
  const selection = useEditorState((state) => state.selection);
  const news = useEditorState((state) => state.news);
  const allSizes = useEditorState((state) => state.allSizes);
  const mode = useEditorState((state) => state.mode);
  const lit = useEditorState(lockInTheWay);
  const cut = mode.kind === "splitting" ? mode.cut : undefined;
  const drawn = mode.kind === "drawing" ? mode.next?.wall : undefined;
  const selectedOpening = useEditorState((state) => state.opening);
  const opening = plan.openings.get((mode.kind === "placing" ? mode.place?.opening : selectedOpening) ?? "");
  const selectedPiece = useEditorState((state) => state.piece);
  const piece = plan.pieces.get((mode.kind === "furnishing" ? mode.place?.piece : selectedPiece) ?? "");
  const selectedStep = useEditorState((state) => state.step);
  const level = useEditorState((state) => state.level);
  const chosenStep = mode.kind === "moving-step" ? { id: mode.grip.id, line: mode.line } : selectedStep;
  const step = plan.steps.get(chosenStep?.id ?? "");
  const isAiming = mode.kind === "splitting" || mode.kind === "drawing" || mode.kind === "drawing-step" || mode.kind === "placing" || mode.kind === "furnishing";
  const hasHandles = mode.kind === "idle" || mode.kind === "dragging" || mode.kind === "thickness" || mode.kind === "floor-setting";
  const hasOpeningHandles = mode.kind === "idle" || mode.kind === "sliding" || mode.kind === "widening" || mode.kind === "opening-setting" || mode.kind === "floor-setting";
  const hasPieceHandles = mode.kind === "idle" || mode.kind === "moving-piece" || mode.kind === "stretching" || mode.kind === "piece-setting" || mode.kind === "floor-setting";
  const hasStepHandles = mode.kind === "idle" || mode.kind === "moving-step" || mode.kind === "floor-setting";
  const others = useEditorState((state) => (state.others ? othersOf(state.home, state.floor) : NONE));
  const [wall] = selection.length === 1 ? selection : [];
  const { rooms } = computed(plan);
  const { cursor, handlers } = useGestures();
  useView(canvas);
  return (
    <svg
      ref={canvas}
      className={isAiming ? "canvas aiming" : "canvas"}
      style={{ cursor }}
      role="group"
      aria-label="Floor plan"
      {...handlers}
    >
      <Grid view={view} />
      <g transform={`translate(${view.x} ${view.y}) scale(${view.scale})`}>
        {rooms.map((room, i) => (
          <path key={i} className="floor" d={pathOf(room.outline)} />
        ))}
        <OtherFloors plan={plan} others={others} />
        <Steps plan={plan} selected={mode.kind === "drawing-step" ? mode.next?.step : step?.id} scale={view.scale} />
        <Pieces plan={plan} ceiling={ceiling} selected={piece?.id} scale={view.scale} />
        <Walls plan={plan} selection={drawn === undefined ? selection : [drawn]} />
        <Openings plan={plan} selected={opening?.id} />
        {news && <Fresh plan={plan} news={news} />}
      </g>
      <PieceNames plan={plan} ceiling={ceiling} view={view} />
      {rooms.map((room, i) => (
        <RoomLabel key={i} plan={plan} room={room} view={view} naming={mode.kind === "naming" ? mode.at : undefined} />
      ))}
      <LevelLabels plan={plan} view={view} selected={level} step={chosenStep} />
      <Sizes
        plan={plan}
        view={view}
        selection={selection}
        all={allSizes}
        except={cut?.wall ?? drawn}
        replaced={opening && replacedFace(plan, opening)}
      />
      <Sills plan={plan} view={view} selected={opening?.id} hasSizes={(of) => allSizes || selection.includes(of)} />
      <FloorTags plan={plan} others={others} view={view} />
      {wall !== undefined && <FloorGaps plan={plan} others={others} wall={wall} view={view} />}
      <Coverings plan={plan} ceiling={ceiling} view={view} selected={piece?.id ?? opening?.id} />
      {opening && <OpeningMarks plan={plan} opening={opening} view={view} canType={mode.kind !== "placing"} />}
      {piece && <PieceMarks plan={plan} piece={piece} view={view} canType={mode.kind !== "furnishing"} />}
      {step && chosenStep && <StepMarks plan={plan} step={step} chosen={chosenStep} view={view} hasLengths={mode.kind !== "step-size"} />}
      <CoveringSigns plan={plan} ceiling={ceiling} view={view} selected={opening?.id} />
      <Locks plan={plan} view={view} lit={lit} />
      {cut && <SplitPreview cut={cut} view={view} />}
      <GestureMarks view={view} />
      {mode.kind === "drawing" && <DrawingPreview drawing={mode} view={view} />}
      {mode.kind === "drawing-step" && <StepPreview drawing={mode} view={view} />}
      {hasHandles && <Handles plan={plan} view={view} selection={selection} />}
      {hasOpeningHandles && opening && <OpeningHandles plan={plan} opening={opening} view={view} />}
      {hasPieceHandles && piece && <PieceHandles piece={piece} view={view} />}
      {hasStepHandles && step && <StepHandles step={step} view={view} />}
    </svg>
  );
}

/** One line per metre, or per 10 metres from far away. */
function Grid({ view }: { view: View }) {
  const step = view.scale * (view.scale < 0.012 ? 10_000 : 1_000);
  return (
    <>
      <defs>
        <pattern id="grid" width={step} height={step} patternUnits="userSpaceOnUse" x={view.x} y={view.y}>
          <path className="grid-line" d={`M0 0H${step}M0 0V${step}`} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#grid)" />
    </>
  );
}
