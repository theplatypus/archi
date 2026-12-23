import { useEditorState } from "../useEditor";

const LONGEST = 200;
const LENGTHS = [
  { length: 10_000, label: "10 m" },
  { length: 1_000, label: "1 m" },
  { length: 100, label: "10 cm" },
] as const;

export function Scale() {
  const scale = useEditorState((state) => state.view.scale);
  const { length, label } = LENGTHS.find((choice) => choice.length * scale <= LONGEST) ?? LENGTHS[2];
  return (
    <div className="scale">
      <i style={{ width: length * scale }} />
      {label}
    </div>
  );
}
