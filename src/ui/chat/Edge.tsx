// The left edge of the chat, which changes its width. The workspace takes what is left.
import { useLayoutEffect, useState, useSyncExternalStore } from "react";

const WIDTH = { min: 280, usual: 360, max: 900, step: 20 };
/** What the workspace needs for all its controls. */
const WORKSPACE = 480;

const onResize = (listener: () => void) => {
  window.addEventListener("resize", listener);
  return () => window.removeEventListener("resize", listener);
};

/** The width that the user wants, which a smaller window limits for as long as it is small. */
export function useChatWidth() {
  const [wanted, want] = useState(WIDTH.usual);
  const space = useSyncExternalStore(onResize, () => window.innerWidth);
  const max = Math.max(WIDTH.min, Math.min(WIDTH.max, space - WORKSPACE));
  const within = (width: number) => Math.round(Math.min(max, Math.max(WIDTH.min, width)));
  return { width: within(wanted), max, setWidth: (width: number) => want(within(width)) };
}

export function Edge({ width, max, setWidth }: ReturnType<typeof useChatWidth>) {
  // For the workspace too, which isn't inside the chat.
  useLayoutEffect(() => document.documentElement.style.setProperty("--chat", `${width}px`), [width]);
  return (
    <div
      className="edge"
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label="Width of the chat"
      aria-valuemin={WIDTH.min}
      aria-valuemax={max}
      aria-valuenow={width}
      aria-valuetext={`${width} pixels`}
      title="Drag to resize. Double-click for the usual width"
      onPointerDown={({ button, currentTarget, pointerId }) => {
        if (button === 0) currentTarget.setPointerCapture(pointerId);
      }}
      onPointerMove={({ currentTarget, pointerId, clientX }) => {
        if (currentTarget.hasPointerCapture(pointerId)) setWidth(window.innerWidth - clientX);
      }}
      onDoubleClick={() => setWidth(WIDTH.usual)}
      onKeyDown={(event) => {
        const by = { ArrowLeft: WIDTH.step, ArrowRight: -WIDTH.step }[event.key];
        if (by === undefined) return;
        event.preventDefault();
        setWidth(width + by);
      }}
    />
  );
}
