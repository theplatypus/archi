// The floor that is shown, and the list of all of them. See "Floors of the building" in design/README.md.
import { Popover, Toolbar } from "radix-ui";
import { useRef, useState } from "react";
import { FLOOR_LIMITS, type Floor, REASONS, computed, floorName, floorOf, formatArea, homeArea, outsideFaces } from "../../core";
import { othersOf } from "../../editor/floors";
import { Icon } from "../Icon";
import { useEditor, useEditorState } from "../useEditor";

export function FloorList() {
  const editor = useEditor();
  const home = useEditorState((state) => state.home);
  const shown = useEditorState((state) => state.floor);
  const [isOpen, setOpen] = useState(false);
  const current = useRef<HTMLButtonElement>(null);
  const name = floorName(home, shown);
  const areShown = useEditorState((state) => state.others);
  const faded = othersOf(home, shown).find(({ isWhole }) => isWhole);
  const isFull = home.floors.length >= FLOOR_LIMITS.count.max;
  const highest = home.floors.at(-1) ?? floorOf(home, shown);
  const lowest = home.floors[0] ?? highest;
  const open = (isNowOpen: boolean) => {
    // Like the panels: what is typed is kept, and a gesture or a tool ends.
    if (isNowOpen) {
      editor.finishTyping();
      editor.cancel();
    }
    setOpen(isNowOpen);
  };
  return (
    <Popover.Root open={isOpen} onOpenChange={open}>
      <Toolbar.Button asChild>
        <Popover.Trigger className="tool floor-name" aria-label={`Floor: ${name}`} title={name}>
          <span className="name">{name}</span>
          <Icon name="down" />
        </Popover.Trigger>
      </Toolbar.Button>
      {/* Always there, because screen readers only read out what changes in something that they know. */}
      <span className="unseen" role="status">
        {name}
      </span>
      <Popover.Portal>
        <Popover.Content
          className="card floors"
          aria-label="Floors of this home"
          align="start"
          sideOffset={12}
          collisionPadding={12}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            current.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            // This comes a moment after closing. By then the user may be in a field, which would end what they type there.
            if (document.activeElement !== document.body) event.preventDefault();
          }}
        >
          {isFull ? <p className="why">{REASONS["too-many-floors"]}.</p> : <Adding where="above" beside={highest} onDone={() => setOpen(false)} />}
          {home.floors.toReversed().map(({ id, plan }) => (
            <button
              key={id}
              type="button"
              className="floor-row"
              aria-current={id === shown || undefined}
              title={floorName(home, id)}
              ref={id === shown ? current : undefined}
              onClick={() => {
                editor.showFloor(id);
                setOpen(false);
              }}
            >
              <span>{floorName(home, id)}</span>
              <small>{formatArea(computed(plan).totalArea)}</small>
            </button>
          ))}
          {!isFull && <Adding where="below" beside={lowest} onDone={() => setOpen(false)} />}
          {home.floors.length === 1 ? (
            <hr />
          ) : (
            <>
              <p className="sum">
                <span>Whole home</span>
                <b>{formatArea(homeArea(home))}</b>
              </p>
              <label className="others">
                <input type="checkbox" checked={areShown} onChange={() => editor.toggleOthers()} />
                <span>{faded ? `Show ${faded.name} faded` : "Show where other floors differ"}</span>
              </label>
            </>
          )}
          <button
            type="button"
            className="floor-row"
            title={`Settings of ${name}`}
            onClick={() => {
              editor.openFloorSettings();
              setOpen(false);
            }}
          >
            <Icon name="settings" />
            <span>Settings of {name}</span>
          </button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** Both ways to add a floor at one end of the list. One click adds it and shows it. */
function Adding({ where, beside, onDone }: { where: "above" | "below"; beside: Floor; onDone: () => void }) {
  const editor = useEditor();
  const name = useEditorState((state) => floorName(state.home, beside.id));
  const canCopy = outsideFaces(beside.plan).length > 0;
  const add = (walls: "same" | "none") => () => {
    editor.addFloor(where, walls);
    onDone();
  };
  return (
    <>
      <div className="new-floor" role="group" aria-label={`Add ${where}`}>
        <span>Add {where}</span>
        <button type="button" disabled={!canCopy} title={`With the same outside walls as ${name}`} onClick={add("same")}>
          Same outside walls
        </button>
        <button type="button" onClick={add("none")}>
          Blank
        </button>
      </div>
      {!canCopy && <p className="why">{name} has no closed room, so there are no outside walls to copy.</p>}
    </>
  );
}
