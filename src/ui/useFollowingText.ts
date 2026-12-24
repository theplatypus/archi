import { useLayoutEffect, useRef } from "react";

/**
 * For the text of a field that something else than typing can change, such as an assistant. It is then selected again, so
 * that typing replaces it. While someone types, the cursor stays where it is.
 */
export function useFollowingText(text: string) {
  const input = useRef<HTMLInputElement>(null);
  const known = useRef(text);
  useLayoutEffect(() => {
    if (text !== known.current && document.activeElement === input.current) input.current?.select();
    known.current = text;
  }, [text]);
  /** To call with what is typed. */
  const typed = (value: string) => void (known.current = value);
  return { input, typed };
}
