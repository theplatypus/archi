import { useEditorState } from "../useEditor";

const LONGEST = 200;
const LENGTHS = [
  { length: 10_000, label: "10 m" },
  { length: 1_000, label: "1 m" },
  { length: 100, label: "10 cm" },
] as const;

export function Scale() {
  const scale = useEditorState((state) => state.view.scale);
  const isPlan = useEditorState((state) => state.shows === "plan");
  const { length, label } = LENGTHS.find((choice) => choice.length * scale <= LONGEST) ?? LENGTHS[2];
  // In 3D, what is further away is smaller.
  if (!isPlan) return null;
  return (
    <div className="scale">
      <i style={{ width: length * scale }} />
      {label}
    </div>
  );
}
