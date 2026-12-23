import { SCALE, zoomTo } from "../../editor/view";
import { useEditor, useEditorState } from "../useEditor";

const STEP = 1.25;

export function ViewBar() {
  const editor = useEditor();
  const scale = useEditorState((state) => state.view.scale);
  const zoom = (wanted: number) => {
    const { width, height } = editor.getState().size;
    editor.look((view) => zoomTo(view, wanted, { x: width / 2, y: height / 2 }));
  };
  // The slider works in powers, so that each part of it zooms by as much.
  return (
    <div className="card view-bar" role="toolbar" aria-label="View">
      <button type="button" className="tool" aria-label="Zoom out" disabled={scale <= SCALE.min} onClick={() => zoom(scale / STEP)}>
        −
      </button>
      <input
        type="range"
        aria-label="Zoom"
        aria-valuetext={`${Math.round(scale * 1_000)} pixels per metre`}
        min={Math.log(SCALE.min)}
        max={Math.log(SCALE.max)}
        step="any"
        value={Math.log(scale)}
        onChange={(event) => zoom(Math.exp(event.target.valueAsNumber))}
      />
      <button type="button" className="tool" aria-label="Zoom in" disabled={scale >= SCALE.max} onClick={() => zoom(scale * STEP)}>
        +
      </button>
      <button type="button" className="tool" title="Fit the plan on screen" onClick={() => editor.fit()}>
        Fit
      </button>
    </div>
  );
}
