// The application Archi Chat: made, started by its link, replaced and removed. In a folder of the test, with a link of its own and a
// helper that only writes down that it was started, so that nothing of the user is touched.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { CannotInstall, type Place, install, remove } from "../../scripts/install-chat";

let folder: string;
let place: Place;
const started = () => join(folder, "started");
const app = () => join(place.applications, "Archi Chat.app");
const info = (key: string) => execFileSync("/usr/bin/plutil", ["-extract", key, "raw", join(app(), "Contents/Info.plist")], { encoding: "utf8" }).trim();
/** macOS goes on counting it as open for a moment after its process is gone, and refuses links meanwhile. */
const isOpen = () =>
  execFileSync("/bin/ps", ["-axo", "command"], { encoding: "utf8" }).includes(join(app(), "Contents/MacOS")) ||
  execFileSync("/usr/bin/lsappinfo", ["find", `bundleid=${place.id}`], { encoding: "utf8" }).trim() !== "";
/** Until the application has quit again: macOS loses a link that comes in the middle of that. */
const open = async (link: string) => {
  execFileSync("/usr/bin/open", ["-g", "-a", app(), link]);
  await vi.waitFor(() => expect(isOpen()).toBe(false), { timeout: 10_000, interval: 50 });
};

beforeEach(() => {
  // With what would end a text or a command that isn't written with care.
  folder = mkdtempSync(join(tmpdir(), `archi "install" $HOME 'it' `));
  const helper = join(folder, "archi-chat.mjs");
  writeFileSync(helper, `import { appendFileSync } from "node:fs"; appendFileSync(${JSON.stringify(started())}, JSON.stringify(process.argv.slice(2)) + "\\n");`);
  place = { applications: join(folder, "Applications"), kept: join(folder, "kept"), helper, id: "org.archi.chat.test", scheme: "archi-chat-test" };
});
afterEach(() => {
  if (process.platform === "darwin" && existsSync(app())) remove(place);
  rmSync(folder, { recursive: true, force: true });
});

const keep = (...names: readonly string[]) => {
  mkdirSync(place.kept, { recursive: true });
  for (const name of names) writeFileSync(join(place.kept, name), "{}");
};

test("it says to build Archi first", () => {
  expect(() => install({ ...place, helper: join(folder, "nothing.mjs") })).toThrow("npm run build");
  expect(existsSync(place.applications)).toBe(false);
});

describe.runIf(process.platform === "darwin")("on a Mac", { timeout: 30_000 }, () => {
  test("its link starts the helper, and no other link does", async () => {
    expect(install(place)).toBe(app());
    // Nothing else is left beside it.
    expect(readdirSync(place.applications)).toEqual(["Archi Chat.app"]);
    execFileSync("/usr/bin/codesign", ["--verify", "--strict", app()]);
    expect([info("CFBundleIdentifier"), info("CFBundleURLTypes.0.CFBundleURLSchemes.0"), info("LSUIElement")]).toEqual(["org.archi.chat.test", "archi-chat-test", "true"]);
    expect(readFileSync(join(app(), "Contents/Info.plist"), "utf8")).not.toContain("UsageDescription");

    for (const link of ["archi-chat-test:stop", "archi-chat-test:start?a=1", `archi-chat-test:start';touch%20${encodeURIComponent(join(folder, "broken"))};'`]) await open(link);
    expect(existsSync(started())).toBe(false);
    await open("archi-chat-test:start");
    await vi.waitFor(() => expect(readFileSync(started(), "utf8")).toBe("[]\n"), { timeout: 5_000 });
    expect(existsSync(join(folder, "broken"))).toBe(false);
  });

  test("installing again replaces it, and keeps the sign-in", () => {
    install(place);
    keep("chatgpt.json");
    writeFileSync(place.helper, "// The next version");
    install(place);
    expect(readFileSync(join(app(), "Contents/Resources/archi-chat.mjs"), "utf8")).toBe("// The next version");
    expect(existsSync(join(place.kept, "chatgpt.json"))).toBe(true);
  });

  test("removing it signs out, and leaves nothing", () => {
    install(place);
    keep("chatgpt.json", "pairings.json");
    const signOut = vi.fn(() => "Signed out.");
    expect(remove(place, signOut)).toEqual({ wasInstalled: true, signOut: "Signed out." });
    expect(signOut).toHaveBeenCalledExactlyOnceWith(join(app(), "Contents/Resources/archi-chat.mjs"));
    expect([existsSync(app()), existsSync(place.kept)]).toEqual([false, false]);
    // Without a sign-in, OpenAI isn't asked. Twice does no harm.
    expect(remove(place, signOut)).toEqual({ wasInstalled: false });
    expect(signOut).toHaveBeenCalledOnce();
  });

  test("it is removed too when signing out fails, and says what is left to do", () => {
    install(place);
    keep("chatgpt.json");
    const removed = remove(place, () => {
      throw new Error("No internet");
    });
    expect(removed).toMatchObject({ wasInstalled: true, signOut: expect.stringContaining("settings of ChatGPT") as string });
    expect([existsSync(app()), existsSync(place.kept)]).toEqual([false, false]);
  });

  test("another application of the same name is left alone", () => {
    mkdirSync(join(app(), "Contents"), { recursive: true });
    writeFileSync(join(app(), "Contents/Info.plist"), '<?xml version="1.0"?><plist version="1.0"><dict><key>CFBundleIdentifier</key><string>com.example.other</string></dict></plist>');
    keep("chatgpt.json");
    expect(() => install(place)).toThrow(CannotInstall);
    expect(() => remove(place)).toThrow(CannotInstall);
    expect([existsSync(app()), existsSync(join(place.kept, "chatgpt.json"))]).toEqual([true, true]);
    rmSync(app(), { recursive: true });
  });
});
