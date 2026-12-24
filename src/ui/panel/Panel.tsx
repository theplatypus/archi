import type { ReactNode } from "react";
import { Icon } from "../Icon";

/** The place on the left where a category or the settings of what is selected open. */
export function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <aside className="card panel" aria-label={title}>
      <header>
        <h2>{title}</h2>
        <button type="button" className="tool" aria-label="Close" onClick={onClose}>
          <Icon name="close" />
        </button>
      </header>
      {children}
    </aside>
  );
}
