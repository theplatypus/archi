// Archi on a plan of 50 walls and 30 openings, for speed.spec.ts. Only served to the tests.
import { createRoot } from "react-dom/client";
import { Session } from "../../src/core";
import { Editor } from "../../src/editor/store";
import { App } from "../../src/ui/App";
import { large } from "../core/fifty-walls";

const root = document.getElementById("root");
if (root) createRoot(root).render(<App editor={new Editor(new Session(large))} />);
