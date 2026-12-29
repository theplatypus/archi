// Has to be the first import of the page: zod looks at this when a schema is made. Without it, zod tries to write a
// program of its own, which the headers of the page for the web forbid, and the browser complains.
import { config } from "zod";
import { ONLINE } from "./online";

if (ONLINE) config({ jitless: true });
