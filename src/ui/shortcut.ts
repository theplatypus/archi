const isMac = /mac/i.test(navigator.userAgent);

/** The way a shortcut is written on this computer. */
export function shortcut(letter: string, { shift = false } = {}): string {
  if (isMac) return `${shift ? "⇧" : ""}⌘${letter}`;
  return `Ctrl+${shift ? "Shift+" : ""}${letter}`;
}
