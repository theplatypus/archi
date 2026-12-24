// What an assistant has just done, in a few words. See contracts/editor.md of the MCP server.
import { useEditorState } from "../useEditor";

/** Always there, because screen readers only read out what changes in something that they know. */
export function News() {
  const news = useEditorState((state) => state.news);
  return (
    <div className="news" role="status">
      {news && <p key={news.id}>{news.message}</p>}
    </div>
  );
}
