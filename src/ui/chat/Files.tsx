// The pictures and text files of a message: above the field before it is sent, and in the conversation afterwards.
import { type ClipboardEvent, type DragEvent, memo, useState } from "react";
import type { ChatFile } from "../../bridge/chat";
import { Icon } from "../Icon";
import { useEditor, useEditorState } from "../useEditor";

/** A picture can be long, so it isn't compared again for every word of an answer. */
const Shown = memo(function Shown({ file, isSent = false }: { file: ChatFile; isSent?: boolean }) {
  const { kind, name } = file;
  if (kind === "picture") return <img src={`data:${file.type};base64,${file.data}`} alt={isSent ? name : ""} title={name} />;
  return <Icon name="page" />;
});

export function SentFiles({ files }: { files: readonly ChatFile[] }) {
  return (
    <div className="sent">
      {files.map((file, index) =>
        file.kind === "picture" ? (
          // They never change once they are sent.
          // oxlint-disable-next-line react/no-array-index-key
          <Shown key={index} file={file} isSent />
        ) : (
          // oxlint-disable-next-line react/no-array-index-key
          <div key={index} className="file">
            <Shown file={file} />
            <span title={file.name}>{file.name}</span>
          </div>
        ),
      )}
    </div>
  );
}

export function DraftFiles({ onRemoved }: { onRemoved: () => void }) {
  const { chat } = useEditor();
  const files = useEditorState((all) => all.chat.draft.files);
  if (files.length === 0) return null;
  return (
    <ul className="files" aria-label="Files to send">
      {files.map((file, index) => (
        // Two files can have the same name.
        // oxlint-disable-next-line react/no-array-index-key
        <li key={index} className="file">
          <Shown file={file} />
          <span title={file.name}>{file.name}</span>
          <button
            type="button"
            aria-label={`Remove ${file.name}`}
            onClick={() => {
              chat.removeFile(index);
              onRemoved();
            }}
          >
            <Icon name="close" />
          </button>
        </li>
      ))}
    </ul>
  );
}

const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes("Files");

/** Dropping and pasting anywhere in the chat, while something can be written there. */
export function useGivenFiles(isWriting: boolean) {
  const { chat } = useEditor();
  const [isOver, setOver] = useState(false);
  const add = (files: FileList) => void chat.addFiles([...files]);
  return {
    isOver: isOver && isWriting,
    handlers: {
      onDragOver: (event: DragEvent) => {
        if (!isWriting || !hasFiles(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        setOver(true);
      },
      onDragLeave: ({ currentTarget, relatedTarget }: DragEvent) => {
        if (!(relatedTarget instanceof Node && currentTarget.contains(relatedTarget))) setOver(false);
      },
      onDrop: (event: DragEvent) => {
        setOver(false);
        if (!isWriting || !hasFiles(event)) return;
        event.preventDefault();
        add(event.dataTransfer.files);
      },
      onPaste: (event: ClipboardEvent) => {
        const { files, types } = event.clipboardData;
        // Cells or words that were copied come with a picture of themselves.
        const isText = types.includes("text/html") && event.clipboardData.getData("text/plain").trim() !== "";
        if (!isWriting || files.length === 0 || isText) return;
        event.preventDefault();
        add(files);
      },
    },
  };
}
