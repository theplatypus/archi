// The usual sizes of a kind of furniture, as buttons.
import { PIECE_KINDS, type PieceKind, type PieceSize, formatLength } from "../../core";

export const writeSize = ([width, depth]: PieceSize, between = " × "): string => `${formatLength(width)}${between}${formatLength(depth)}`;

interface UsualSizesProps {
  readonly kind: PieceKind;
  readonly isPressed: (size: PieceSize) => boolean;
  readonly onPick: (size: PieceSize) => void;
}

export function UsualSizes({ kind, isPressed, onPick }: UsualSizesProps) {
  const { name, first, sizes } = PIECE_KINDS[kind];
  // Its depth is only worth reading when it isn't always the same.
  const hasDepths = sizes.some(([, depth]) => depth !== first[1]);
  return (
    <div className="usual" role="group" aria-label={`Usual sizes of ${name}`}>
      {sizes.map((size) => (
        <button key={size.join()} type="button" aria-label={`${name} ${writeSize(size, " by ")} cm`} aria-pressed={isPressed(size)} onClick={() => onPick(size)}>
          {hasDepths ? writeSize(size) : formatLength(size[0])}
        </button>
      ))}
    </div>
  );
}
