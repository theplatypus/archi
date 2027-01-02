const PATHS = {
  build: "M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6",
  close: "m7 7 10 10M17 7 7 17",
  furnish: "M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M3 12a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v6H3zM5 18v2M19 18v2",
  back: "m14 8-4 4 4 4",
  turn: "M19 12a7 7 0 1 1-2.5-5.4M17 2.5v4.5h-4.5",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  warning: "M12 4 21.5 20H2.5zM12 10v4M12 17v.5",
  wall: "M3 6h18v12H3zM3 12h18M9 6v6M15 12v6",
  partition: "M3 10h18v4H3z",
  step: "M3 8h8v8h10M14 16v-2M17.5 16v-2M21 16v-2",
  height: "M3 9h8v7h10M16 12V5M13.5 7.5 16 5l2.5 2.5",
  door: "M2 20h3M19 20h3M5 20V6a14 14 0 0 1 14 14",
  window: "M3 9h18v6H3zM3 12h18",
  plain: "M3 9h4v6H3zM17 9h4v6h-4M9 9h1.5M13.5 9H15M9 15h1.5M13.5 15H15",
  rectangle: "M4 6h16v12H4z",
  "l-shape": "M5 4h7v8h7v8H5z",
  blank: "M4 6h3M10 6h4M17 6h3v3M20 11v2M20 15v3h-3M14 18h-4M7 18H4v-3M4 13v-2M4 9V6",
  settings: "M4 7h9M17 7h3M4 17h3M11 17h9M17 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM11 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0z",
  lock: "M8 11V8a4 4 0 0 1 8 0v3M6 11h12v9H6z",
  unlock: "M8 11V7a4 4 0 0 1 7.7-1.5M6 11h12v9H6z",
  "flip-level": "M12 4v2M12 9v2M12 14v2M12 19v1M9 8 4 12l5 4M15 8l5 4-5 4",
  "flip-upright": "M4 12h2M9 12h2M14 12h2M19 12h1M8 9l4-5 4 5M8 15l4 5 4-5",
  delete: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
  down: "m8 10 4 4 4-4",
  split: "M2 12h5M17 12h5M12 9v6M9 12h6M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0z",
  plug: "M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4",
  unplug: "M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4M3 21 21 3",
  pencil: "m4 20 1-5L16 4l4 4L9 19zM13 7l4 4",
  eye: "M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z",
  clip: "m20 11-8.5 8.5a5 5 0 0 1-7-7L13 4a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.6 1.6 0 0 1-2.3-2.3L14.5 7.3",
  page: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  undo: "M8 5 4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3",
  redo: "m16 5 4 4-4 4M20 9H10a6 6 0 0 0 0 12h3",
  sizes: "M3 8h18v8H3zM7 8v3M11 8v4M15 8v3M19 8v4",
  snap: "M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4zM6 8h4M14 8h4",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
