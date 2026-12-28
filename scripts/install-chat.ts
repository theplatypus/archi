// Makes the application Archi Chat on this computer and puts it in the user's Applications folder, or removes it with all it has kept:
// npm run install-chat
// npm run install-chat -- remove
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const REGISTER = "/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister";

/** Other ones in tests, so that they never touch what the user has installed. */
export interface Place {
  /** Where the application goes. */
  readonly applications: string;
  /** What the helper has kept: the pass from OpenAI, and the pages that may use it. */
  readonly kept: string;
  /** The built helper. */
  readonly helper: string;
  readonly id: string;
  /** What its links begin with. */
  readonly scheme: string;
}

export const USUAL: Place = {
  applications: join(homedir(), "Applications"),
  kept: join(homedir(), "Library/Application Support/Archi Chat"),
  helper: join(root, "dist/archi-chat.mjs"),
  id: "org.archi.chat",
  scheme: "archi-chat",
};

/** Something for the user to read, not a mistake in Archi. */
export class CannotInstall extends Error {}

const run = (command: string, ...args: readonly string[]) => execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

const appIn = ({ applications }: Place) => join(applications, "Archi Chat.app");

/** True when it is there. Never touches another application of the same name. */
function isInstalled(place: Place): boolean {
  const app = appIn(place);
  if (!existsSync(app)) return false;
  let id = "";
  try {
    id = run("/usr/bin/plutil", "-extract", "CFBundleIdentifier", "raw", join(app, "Contents/Info.plist")).trim();
  } catch {
    // Not one of Archi's.
  }
  if (id !== place.id) throw new CannotInstall(`${app} isn't from Archi. Move it away or rename it first.`);
  return true;
}

/** Returns where it is. */
export function install(place: Place): string {
  if (!existsSync(place.helper)) throw new CannotInstall("Archi isn't built yet. Run “npm run build” first.");
  isInstalled(place);
  const app = appIn(place);
  mkdirSync(place.applications, { recursive: true });
  // Beside its place, so that the old one is replaced in one step, by a complete one.
  const workshop = mkdtempSync(join(place.applications, ".archi-chat-"));
  try {
    const made = join(workshop, "Archi Chat.app");
    const resources = join(made, "Contents/Resources");
    const text = (value: string) => `"${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
    const script = readFileSync(join(root, "app/archi-chat.applescript"), "utf8")
      .replace("property node : NODE", () => `property node : ${text(process.execPath)}`)
      .replace("property startLink : LINK", () => `property startLink : ${text(`${place.scheme}:start`)}`);
    const source = join(workshop, "archi-chat.applescript");
    writeFileSync(source, script);
    run("/usr/bin/osacompile", "-o", made, source);
    cpSync(place.helper, join(resources, "archi-chat.mjs"));
    drawIcon(workshop, join(resources, "applet.icns"));
    describe(join(made, "Contents/Info.plist"), place);
    // For this computer only. Without it, macOS doesn't start an application that was changed after it was made.
    run("/usr/bin/codesign", "--force", "--sign", "-", made);
    rmSync(app, { recursive: true, force: true });
    renameSync(made, app);
  } finally {
    rmSync(workshop, { recursive: true, force: true });
  }
  run(REGISTER, "-f", app);
  return app;
}

function drawIcon(workshop: string, file: string): void {
  const folder = join(workshop, "icon.iconset");
  mkdirSync(folder);
  for (const size of [16, 32, 128, 256])
    for (const scale of [1, 2]) {
      const pixels = `${size * scale}`;
      run("/usr/bin/sips", "-z", pixels, pixels, join(root, "design/icon.png"), "--out", join(folder, `icon_${size}x${size}${scale === 2 ? "@2x" : ""}.png`));
    }
  run("/usr/bin/iconutil", "-c", "icns", folder, "-o", file);
}

function describe(file: string, { id, scheme }: Place): void {
  const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { version: string };
  const plist = JSON.parse(run("/usr/bin/plutil", "-convert", "json", "-o", "-", file)) as Record<string, unknown>;
  // A script may ask for the camera, the contacts and more. This one never does. The other name is that of the usual icon.
  const kept = Object.entries(plist).filter(([key]) => !key.endsWith("UsageDescription") && key !== "CFBundleIconName");
  const described = {
    ...Object.fromEntries(kept),
    CFBundleIdentifier: id,
    CFBundleName: "Archi Chat",
    CFBundleShortVersionString: version,
    CFBundleURLTypes: [{ CFBundleURLName: "Archi Chat", CFBundleURLSchemes: [scheme] }],
    // Not in the Dock.
    LSUIElement: true,
  };
  writeFileSync(file, JSON.stringify(described));
  run("/usr/bin/plutil", "-convert", "xml1", file);
}

export interface Removed {
  readonly wasInstalled: boolean;
  /** What the helper said when it gave the pass back, if there was one. */
  readonly signOut?: string;
}

export function remove(place: Place, signOut: (helper: string) => string = (helper) => run(process.execPath, helper, "sign-out").trim()): Removed {
  const app = appIn(place);
  const wasInstalled = isInstalled(place);
  const helper = [join(app, "Contents/Resources/archi-chat.mjs"), place.helper].find((file) => existsSync(file));
  let said: string | undefined;
  if (existsSync(join(place.kept, "chatgpt.json")))
    try {
      if (helper !== undefined) said = signOut(helper);
    } catch {
      // Said below.
    } finally {
      said ??= "The pass is deleted here, but OpenAI couldn't be told. Remove Archi in the settings of ChatGPT.";
    }
  if (wasInstalled) {
    run(REGISTER, "-u", app);
    rmSync(app, { recursive: true });
  }
  rmSync(place.kept, { recursive: true, force: true });
  return { wasInstalled, ...(said !== undefined && { signOut: said }) };
}

function main([task, ...more]: readonly string[]): void {
  if (process.platform !== "darwin") throw new CannotInstall("Archi Chat only works on a Mac so far. Everything else in Archi works without it.");
  if (task === undefined) {
    install(USUAL);
    console.log("Archi Chat is installed. Open Archi, click Assistant, then “Here, next to my plan”.");
  } else if (task === "remove" && more.length === 0) {
    const { wasInstalled, signOut } = remove(USUAL);
    if (signOut !== undefined) console.log(signOut);
    console.log(wasInstalled ? "Archi Chat is removed." : "Archi Chat wasn't installed. Nothing of it is left.");
  } else throw new CannotInstall("Use “npm run install-chat” to install Archi Chat, or “npm run install-chat -- remove” to remove it.");
}

if (import.meta.main)
  try {
    main(process.argv.slice(2));
  } catch (error) {
    if (!(error instanceof CannotInstall)) throw error;
    console.error(error.message);
    process.exitCode = 1;
  }
