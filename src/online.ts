// The same source gives two pages: the downloaded one, and the one for the web. Fixed when building, so that each file holds only its own parts.

/** Whether this is the page for the web. It has no chat, and never reaches for programs on the user's computer. */
export const ONLINE = import.meta.env.MODE === "online";

/** Where the source of exactly this version is. Not there as long as the source isn't public. */
export const SOURCE = import.meta.env.VITE_SOURCE as string | undefined;

/** How to get the downloaded page, in the README of this version. */
export const DOWNLOAD = SOURCE === undefined ? undefined : `${SOURCE}#build-and-open-it`;

export const LICENCE = "https://www.gnu.org/licenses/agpl-3.0.html";
