// Archi on a plan of 50 walls and 30 openings, for speed.spec.ts. With ?furnished, also 60 pieces. Only served to the tests.
import { createRoot } from "react-dom/client";
import { downloadedEditor } from "../../src/editor/downloaded";
import { App } from "../../src/ui/App";
import { furnished, large } from "../core/fifty-walls";
import { OneFloor } from "../core/build";

const plan = new URLSearchParams(location.search).has("furnished") ? furnished : large;
const root = document.getElementById("root");
if (root) createRoot(root).render(<App editor={downloadedEditor(new OneFloor(plan))} />);
