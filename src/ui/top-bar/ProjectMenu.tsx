import { DropdownMenu, Toolbar } from "radix-ui";
import { useRef, useState } from "react";
import { hasUnsavedChanges, projectName } from "../../editor/store";
import { ONLINE } from "../../online";
import { About } from "../About";
import { Icon } from "../Icon";
import { shortcut } from "../shortcut";
import { useEditor, useEditorState } from "../useEditor";

export function ProjectMenu() {
  const editor = useEditor();
  const name = useEditorState(projectName);
  const isUnsaved = useEditorState(hasUnsavedChanges);
  const trigger = useRef<HTMLButtonElement>(null);
  const [isAboutOpen, setAboutOpen] = useState(false);
  // New has no shortcut, because the browser keeps that one for itself.
  const items = [
    { text: "New", run: () => editor.newProject() },
    { text: "Open…", keys: shortcut("O"), run: () => editor.open() },
    { text: "Save", keys: shortcut("S"), run: () => editor.save() },
    { text: "Save as…", keys: shortcut("S", { shift: true }), run: () => editor.saveAs() },
  ];
  return (
    <DropdownMenu.Root>
      <Toolbar.Button asChild>
        <DropdownMenu.Trigger className="tool project-name" title={name} ref={trigger}>
          <span className="name">{name}</span>
          {isUnsaved ? <span className="unsaved" role="img" aria-label="Unsaved changes" /> : <span className="unsaved" />}
          <Icon name="down" />
        </DropdownMenu.Trigger>
      </Toolbar.Button>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="card menu" align="start" sideOffset={12} alignOffset={-6}>
          {items.map(({ text, keys, run }) => (
            <DropdownMenu.Item key={text} onSelect={() => void run()}>
              {text}
              {keys && <kbd>{keys}</kbd>}
            </DropdownMenu.Item>
          ))}
          <DropdownMenu.Separator className="separator" />
          {ONLINE ? (
            <DropdownMenu.Item onSelect={() => setAboutOpen(true)}>About Archi</DropdownMenu.Item>
          ) : (
            <DropdownMenu.Item onSelect={() => editor.openAssistant()}>Connect an assistant</DropdownMenu.Item>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
      {ONLINE && <About isOpen={isAboutOpen} onClose={() => setAboutOpen(false)} onClosed={() => trigger.current?.focus()} />}
    </DropdownMenu.Root>
  );
}
