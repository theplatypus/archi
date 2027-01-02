// What an assistant has just done, or which floor was deleted, in a few words. See contracts/editor.md of the MCP server and of several levels.
import { useEditor, useEditorState } from "../useEditor";

/** Always there, because screen readers only read out what changes in something that they know. */
export function News() {
  const editor = useEditor();
  const news = useEditorState((state) => state.news);
  return (
    <div className="news" role="status">
      {news && (
        <p key={news.id}>
          {news.message}
          {news.undoes && (
            <button type="button" onClick={() => editor.undoNews()}>
              Undo
            </button>
          )}
        </p>
      )}
    </div>
  );
}
