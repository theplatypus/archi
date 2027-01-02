// The home in 3D, in place of the plan.
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Editor } from "../../editor/store";
import { useEditor } from "../useEditor";
import { SolidMarks } from "./SolidMarks";
import { Picture } from "./picture";
import { useSolidGestures } from "./useSolidGestures";

const NOT_POSSIBLE = "This browser can’t show 3D. Everything else works";
const STOPPED = "3D stopped working in this browser. Your plan is still here";

/** Made at the first click on 3D, and again after it has stopped working. */
const kept = new WeakMap<Editor, Picture>();

const never = () => () => {};

function pictureOf(editor: Editor): Picture | undefined {
  const last = kept.get(editor);
  if (last?.works) return last;
  last?.close();
  const picture = new Picture(editor);
  if (picture.works) kept.set(editor, picture);
  else kept.delete(editor);
  return picture.works ? picture : undefined;
}

export function SolidView() {
  const editor = useEditor();
  const holder = useRef<HTMLDivElement>(null);
  const [picture] = useState(() => pictureOf(editor));
  const { cursor, handlers } = useSolidGestures(holder, picture);

  const isFlying = useSyncExternalStore(picture?.subscribe ?? never, () => picture?.progress().isFlying ?? false);

  useLayoutEffect(() => {
    const element = holder.current;
    if (!element) return undefined;
    const measure = () => editor.resize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    if (!picture) {
      editor.giveUpSolid(NOT_POSSIBLE);
      return undefined;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    const lost = () => editor.giveUpSolid(STOPPED);
    picture.canvas.addEventListener("webglcontextlost", lost);
    element.append(picture.canvas);
    picture.start();
    element.focus({ preventScroll: true });
    return () => {
      observer.disconnect();
      picture.canvas.removeEventListener("webglcontextlost", lost);
      picture.stop();
      picture.canvas.remove();
    };
  }, [editor, picture]);

  return (
    <>
      <div
        ref={holder}
        className={isFlying ? "solid flying" : "solid"}
        role="application"
        aria-label="3D view. Arrow keys turn it, Shift and arrow keys move it, plus and minus zoom"
        tabIndex={0}
        style={{ cursor }}
        {...handlers}
      />
      {picture && <SolidMarks picture={picture} />}
    </>
  );
}
