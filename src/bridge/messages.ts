// What the page and the tools agree on. See contracts/bridge.md.

/** The tools listen on the first free one. The page looks at all of them. */
export const ports: readonly number[] = Array.from({ length: 10 }, (_, index) => 47_100 + index);
