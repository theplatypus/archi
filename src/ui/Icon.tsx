const PATHS = {
  build: "M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6",
  close: "m7 7 10 10M17 7 7 17",
  partition: "M3 10h18v4H3z",
  down: "m8 10 4 4 4-4",
  split: "M2 12h5M17 12h5M12 9v6M9 12h6M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0z",
  undo: "M8 5 4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3",
  redo: "m16 5 4 4-4 4M20 9H10a6 6 0 0 0 0 12h3",
  sizes: "M3 8h18v8H3zM7 8v3M11 8v4M15 8v3M19 8v4",
  snap: "M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4zM6 8h4M14 8h4",
} as const;

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
