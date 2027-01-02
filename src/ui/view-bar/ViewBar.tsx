import { OUTSIDE_LIMITS, zoomedTo } from "../../editor/solid/viewpoint";
import { SCALE, zoomTo } from "../../editor/view";
import { useEditor, useEditorState } from "../useEditor";

const STEP = 1.25;
/** The slider rounds a little before its ends. */
const CLOSE = 1.000_001;

export function ViewBar() {
  const editor = useEditor();
  const isSolid = useEditorState((state) => state.shows === "solid");
  const scale = useEditorState(({ shows, outside, view }) => (shows === "solid" ? (outside?.scale ?? view.scale) : view.scale));
  const isInside = useEditorState((state) => state.inside !== undefined);
  const isEntering = useEditorState((state) => state.mode.kind === "entering");
  const limits = isSolid ? OUTSIDE_LIMITS.scale : SCALE;
  const zoom = (wanted: number) => {
    const { width, height } = editor.getState().size;
    if (isSolid) editor.lookFrom((outside, home, size) => zoomedTo(outside, wanted, size, home));
    else editor.look((view) => zoomTo(view, wanted, { x: width / 2, y: height / 2 }));
  };
  // The slider works in powers, so that each part of it zooms by as much.
  return (
    <div className="card view-bar" role="toolbar" aria-label="View">
      <button type="button" className="tool" aria-label="Zoom out" disabled={isInside || scale <= limits.min * CLOSE} onClick={() => zoom(scale / STEP)}>
        −
      </button>
      <input
        type="range"
        disabled={isInside}
        aria-label="Zoom"
        aria-valuetext={`${Math.round(scale * 1_000)} pixels per metre`}
        min={Math.log(limits.min)}
        max={Math.log(limits.max)}
        step="any"
        value={Math.log(scale)}
        onChange={(event) => zoom(Math.exp(event.target.valueAsNumber))}
      />
      <button type="button" className="tool" aria-label="Zoom in" disabled={isInside || scale * CLOSE >= limits.max} onClick={() => zoom(scale * STEP)}>
        +
      </button>
      <button type="button" className="tool" title={isSolid ? "Fit the home on screen" : "Fit the plan on screen"} onClick={() => editor.fit()}>
        Fit
      </button>
      <span className="separator" />
      <button type="button" className="tool" aria-pressed={!isSolid} title="Show the plan" onClick={() => editor.showPlan()}>
        2D
      </button>
      <button type="button" className="tool" aria-pressed={isSolid} title="Show the home in 3D" onClick={() => editor.showSolid()}>
        3D
      </button>
      {isSolid && (
        <>
          <span className="separator" />
          <button type="button" className="tool" aria-pressed={isInside ? undefined : isEntering} title={isInside ? "Back to the view from outside" : "Stand in a room and walk around"} onClick={() => (isInside ? editor.goOut() : editor.toggleEntering())}>
            {isInside ? "Go out" : "Go inside"}
          </button>
        </>
      )}
    </div>
  );
}
