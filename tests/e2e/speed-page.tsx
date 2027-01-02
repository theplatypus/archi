// Archi on a plan of 50 walls and 30 openings, for speed.spec.ts. With ?furnished, also 60 pieces. With ?levels, 10 steps too. With ?floors, five such floors, and with ?floors=up the lowest is the ground floor, so that the highest stands on four. Only served to the tests.
import { createRoot } from "react-dom/client";
import { downloadedEditor } from "../../src/editor/downloaded";
import { App } from "../../src/ui/App";
import { Session } from "../../src/core";
import { fiveFloors, furnished, large, withTenSteps } from "../core/fifty-walls";
import { OneFloor } from "../core/build";

const wanted = new URLSearchParams(location.search);
const session = wanted.has("floors") ? new Session(wanted.get("floors") === "up" ? { ...fiveFloors, ground: "s1" } : fiveFloors) : new OneFloor(wanted.has("levels") ? withTenSteps(furnished) : wanted.has("furnished") ? furnished : large);
const root = document.getElementById("root");
if (root) createRoot(root).render(<App editor={downloadedEditor(session)} />);
