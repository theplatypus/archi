// The page for the web, as a visitor gets it: with its headers, from another address than the downloaded one.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { type Page, expect, test } from "@playwright/test";
import { furnished, large } from "../core/fifty-walls";
import { listenForFileWindows, openRoom } from "./plan-on-screen";
import { expectNames, outOfReach } from "./whole-screen";
import { writeProject } from "../../src/core";
import { homeWith, writePlan } from "../core/build";

const ONLINE = "http://localhost:4181/";
const DOWNLOADED = "http://localhost:4179/archi.html";
test.use({ baseURL: ONLINE });

const root = resolve(import.meta.dirname, "../..");
const inSpecs = (name: string) => resolve(root, `specs/${name}.archi`);
const EXAMPLE = inSpecs("008-several-levels/part-b/contracts/example");
/** From before doors and windows, before furniture, before the ways windows open, and before floors. Archi doesn't open them any more. */
const EARLIER = ["001-draw-and-reshape/contracts/example", "002-doors-and-windows/contracts/example", "005-furniture/contracts/example", "007-window-openings/contracts/example", "003-mcp-server/fifty-walls"].map(inSpecs);

const NARROW = { width: 700, height: 600 };
const WIDE = { width: 1_280, height: 800 };

/** Everything that the browser refuses because of the headers, and every other error. */
function troubles(page: Page): string[] {
  const all: string[] = [];
  page.on("pageerror", (error) => all.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") all.push(message.text());
  });
  return all;
}

/** The browser then gives a copy to save, and asks for a file to open, which tests can answer. */
const withoutFileWindows = (page: Page) => {
  listenForFileWindows(page);
  return page.addInitScript(() => {
    Reflect.deleteProperty(window, "showSaveFilePicker");
    Reflect.deleteProperty(window, "showOpenFilePicker");
  });
};

async function choose(page: Page, item: string | RegExp) {
  // On Linux, the browser slows a tab down that is behind another one.
  await page.bringToFront();
  await page.locator(".project-name").click();
  await page.getByRole("menuitem", { name: item }).click();
}

async function open(page: Page, file: string) {
  const chooser = page.waitForEvent("filechooser");
  await choose(page, "Open…");
  await (await chooser).setFiles(file);
  await expect(page.locator(".project-name")).toHaveText(file.replace(/^.*\/|\.archi$/g, ""));
}

async function save(page: Page): Promise<string> {
  const download = page.waitForEvent("download");
  await choose(page, "Save as…");
  return readFileSync(await (await download).path(), "utf8");
}

/** WebKit only tells whole pixels, and one is 15 mm here. */
const PULLED = /^72\.[01] m²$/;
/** Pulls the left wall one metre in. */
async function pull(room: Awaited<ReturnType<typeof openRoom>>) {
  await room.grab(-150, 3_000);
  await room.move(850, 3_000);
  await room.drop();
}

test("the page comes with headers that keep everything else out, and works with them", async ({ page }) => {
  const errors = troubles(page);
  const answer = await page.goto(ONLINE);
  const headers = answer?.headers() ?? {};
  expect(headers["content-security-policy"]).toMatch(/^default-src 'none'; script-src 'sha256-[^']+';/);
  expect(headers).toMatchObject({ "referrer-policy": "no-referrer", "cache-control": "no-cache", "x-content-type-options": "nosniff" });
  expect(headers["set-cookie"]).toBeUndefined();
  await expect(page.getByTitle("Total area")).toHaveText("80.0 m²");

  // A menu and a dialog add styles while they are open.
  await choose(page, "About Archi");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  expect(errors).toEqual([]);
  expect(await page.context().cookies()).toEqual([]);

  // What a mistake in Archi could let in: a script, and a message to another address.
  const refused = await page.evaluate(async () => {
    const blocked: string[] = [];
    document.addEventListener("securitypolicyviolation", ({ effectiveDirective }) => blocked.push(effectiveDirective));
    const script = document.createElement("script");
    script.textContent = "window.intruder = true";
    document.body.append(script);
    await fetch("https://website.example/").catch(() => undefined);
    await new Promise((resolve_) => setTimeout(resolve_, 100));
    return { blocked, ran: "intruder" in window };
  });
  expect(refused).toEqual({ blocked: ["script-src-elem", "connect-src"], ran: false });
});

test("another website can't show it in a frame", async ({ page }) => {
  // A page that is really served: Chrome refuses this computer's pages to a made-up one, whatever their headers say.
  await page.goto(DOWNLOADED);
  const errors = troubles(page);
  const show = (address: string) =>
    page.evaluate((src) => {
      const frame = document.createElement("iframe");
      Object.assign(frame, { src, width: 900, height: 600 });
      return new Promise<void>((resolve_) => {
        frame.addEventListener("load", () => resolve_());
        document.body.append(frame);
      });
    }, address);
  const shown = (index: number) => page.frameLocator("iframe").nth(index).getByTitle("Total area");
  // The downloaded page has no such header, so frames do work here.
  await show(DOWNLOADED);
  await expect(shown(0)).toHaveText("80.0 m²");
  expect(errors).toEqual([]);
  await show(ONLINE);
  await expect.poll(() => errors.join("\n")).toMatch(/frame-ancestors/);
  await expect(shown(1)).toHaveCount(0);
});

test("drawing, saving and opening send nothing once the page has loaded, and go on without the internet", async ({ page, context }) => {
  await withoutFileWindows(page);
  const errors = troubles(page);
  const sent: string[] = [];
  page.on("request", (request) => {
    if (!/^(data|blob):/.test(request.url())) sent.push(request.url());
  });
  page.on("websocket", (socket) => sent.push(socket.url()));
  const room = await openRoom(page);
  await expect(room.total).toHaveText("80.0 m²");
  expect(sent).toEqual([ONLINE]);

  await pull(room);
  await expect(room.total).toHaveText(PULLED);
  await context.setOffline(true);
  await room.undo.click();
  await expect(room.total).toHaveText("80.0 m²");
  await room.redo.click();
  await room.place("Door", 5_000, -150);
  const text = await save(page);
  expect(JSON.parse(text)).toBeTruthy();
  await open(page, EXAMPLE);
  await page.getByRole("button", { name: "Furnish", exact: true }).click();
  await choose(page, "New");
  await expect(room.total).toHaveText("80.0 m²");
  expect(sent).toEqual([ONLINE]);
  expect(errors).toEqual([]);
  room.expectNoSurprise();
});

test("a project file gives the same plan online and downloaded, in both directions", async ({ page, context }, info) => {
  const other = await context.newPage();
  for (const one of [page, other]) await withoutFileWindows(one);
  await page.goto(ONLINE);
  await other.goto(DOWNLOADED);
  const drawn = (one: Page) => one.locator(".canvas").innerHTML();
  const written = (name: string, text: string) => {
    const file = info.outputPath(`${name}.archi`);
    writeFileSync(file, text);
    return file;
  };
  const projects = [EXAMPLE, written("large", writePlan(large)), written("furnished", writePlan(furnished)), written("floors", writeProject({ ...homeWith([large, furnished, large]), ground: "s2" }))];
  for (const [index, file] of projects.entries()) {
    await open(page, file);
    await open(other, file);
    expect(await drawn(page), file).toBe(await drawn(other));
    const [online, downloaded] = [await save(page), await save(other)];
    expect(online, file).toBe(downloaded);
    // What one has saved, the other one opens.
    await open(other, written(`online-${index}`, online));
    await open(page, written(`downloaded-${index}`, downloaded));
    expect(await drawn(page), file).toBe(await drawn(other));
    expect(await save(other), file).toBe(online);
  }
  // Both refuse the same ones, for the same reason, and keep the plan.
  for (const file of EARLIER) {
    const reasons: (string | null)[] = [];
    for (const one of [page, other]) {
      const chooser = one.waitForEvent("filechooser");
      await choose(one, "Open…");
      await (await chooser).setFiles(file);
      const refusal = one.getByRole("alertdialog");
      reasons.push(await refusal.textContent());
      await refusal.getByRole("button", { name: "OK" }).click();
    }
    expect(reasons[0]).toMatch(/This project uses format [1234]/);
    expect(reasons[1]).toBe(reasons[0]);
    expect(await drawn(page)).toBe(await drawn(other));
  }
});

test("floors are added, drawn and saved online as in the downloaded page, and send nothing", async ({ page, context }) => {
  const other = await context.newPage();
  const files: string[] = [];
  const drawings: string[] = [];
  const sent: string[] = [];
  const errors = [page, other].map(troubles);
  page.on("request", (request) => {
    if (!/^(data|blob):/.test(request.url())) sent.push(request.url());
  });
  for (const [one, address] of [[page, ONLINE], [other, DOWNLOADED]] as const) {
    await one.bringToFront();
    await withoutFileWindows(one);
    await one.goto(address);
    const name = one.locator(".floor-name");
    const list = one.getByRole("dialog", { name: "Floors of this home" });
    await name.click();
    await list.getByRole("group", { name: "Add above" }).getByRole("button", { name: "Same outside walls" }).click();
    await expect(name).toHaveText("Floor 1");
    await name.click();
    await list.getByRole("group", { name: "Add below" }).getByRole("button", { name: "Blank" }).click();
    await expect(name).toHaveText("Basement");
    // The ground floor is seen faded, as there is nothing here.
    await expect(one.locator(".floor-tag").first()).toHaveText("Ground floor");
    await expect(one.locator(".wall-grip")).toHaveCount(0);
    drawings.push(await one.locator(".canvas").innerHTML());
    await name.click();
    await list.locator(".floor-row").filter({ hasText: "Floor 1" }).click();
    await expect(one.locator(".wall-grip")).toHaveCount(4);
    drawings.push(await one.locator(".canvas").innerHTML());
    files.push(await save(one));
  }
  expect(drawings.slice(0, 2)).toEqual(drawings.slice(2));
  expect(files[0]).toBe(files[1]);
  expect((JSON.parse(files[0] ?? "") as { floors: object[] }).floors).toHaveLength(3);
  expect(sent).toEqual([ONLINE]);
  expect(errors.flat()).toEqual([]);
});

test("a step is drawn and its height typed online as in the downloaded page, and sends nothing", async ({ page, context }) => {
  const other = await context.newPage();
  const sent: string[] = [];
  const results: { drawing: string; file: string }[] = [];
  const errors = [page, other].map(troubles);
  page.on("request", (request) => {
    if (!/^(data|blob):/.test(request.url())) sent.push(request.url());
  });
  for (const [one, address] of [[page, ONLINE], [other, DOWNLOADED]] as const) {
    await one.bringToFront();
    await withoutFileWindows(one);
    await one.goto(address);
    const floor = await one.locator(".floor").boundingBox();
    if (!floor) throw new Error("There is no floor on screen.");
    await one.getByRole("button", { name: "Build", exact: true }).click();
    await one.getByRole("button", { name: /^Level step/ }).click();
    for (const part of [0, 1]) {
      const [x, y] = [floor.x + floor.width * 0.3, floor.y + floor.height * part];
      await one.mouse.move(x, y, { steps: 8 });
      await one.mouse.click(x, y);
    }
    await expect(one.getByLabel("Height in centimetres")).toBeFocused();
    await one.keyboard.type("-30");
    await one.keyboard.press("Enter");
    await expect(one.locator(".step-sign")).toHaveCount(1);
    await expect(one.locator(".level.selected")).toHaveText(/−30 cm/);
    await one.mouse.move(2, 2);
    results.push({ drawing: await one.locator(".canvas").innerHTML(), file: await save(one) });
  }
  expect(results[0]).toEqual(results[1]);
  expect(JSON.parse(results[0]?.file ?? "")).toMatchObject({ floors: [{ steps: [{}], levels: [{ height: -300 }] }] });
  expect(sent).toEqual([ONLINE]);
  expect(errors.flat()).toEqual([]);
});

test("the browser asks before a plan with unsaved changes is left", async ({ page }) => {
  const room = await openRoom(page);
  await pull(room);
  const asked = page.waitForEvent("dialog");
  void page.reload().catch(() => undefined);
  expect((await asked).type()).toBe("beforeunload");
  await expect(room.total).toHaveText(PULLED);
});

test("there is no sign of the chat or Codex, nor of programs on this computer", async ({ page }) => {
  await page.goto(ONLINE);
  await page.locator(".project-name").click();
  await expect(page.getByRole("menuitem")).toHaveText([/^New/, /^Open/, /^Save/, /^Save as/, "Settings…", "About Archi"]);
  await page.keyboard.press("Escape");
  await page.locator(".assistant").click();
  await expect(page.getByRole("complementary", { name: "Assistant" })).toBeVisible();
  await expect(page.getByText(/chat(?!gpt)|codex|archi\.mcpb|readme/i)).toHaveCount(0);
});

test("the privacy notice is one click away, and says it in words", async ({ page, request }) => {
  const errors = troubles(page);
  await page.goto(`${ONLINE}privacy#without-a-server`);
  await expect(page.getByRole("heading", { name: "What happens to my plan" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Without a server" })).toBeInViewport();
  const text = await page.locator("body").innerText();
  for (const word of ["Cloudflare", "30 days", "European Union", "email address", "read\nwhat", "Disconnect"].map((part) => part.replace("\n", " "))) expect(text).toContain(word);
  expect(text).not.toMatch(/\*\*|\]\(|###/);
  expect(errors).toEqual([]);
  expect((await request.get(`${ONLINE}privacy`)).headers()["content-security-policy"]).toContain("default-src 'none'");
});

for (const [reason, title, action] of [
  ["full", "Assistants are used up for today", undefined],
  ["too-many", "Too many tries", "Try again"],
  ["other-number", "There is a newer Archi", "Save…"],
] as const) {
  test(`the panel says what to do when the relay says ${reason}, and the plan stays`, async ({ page }) => {
    await withoutFileWindows(page);
    await page.routeWebSocket(/\/page\//, (socket) => {
      socket.onMessage(() => {
        socket.send(JSON.stringify({ type: "bye", reason }));
        void socket.close();
      });
    });
    const room = await openRoom(page);
    await pull(room);
    await page.locator(".assistant").click();
    await page.getByRole("button", { name: "Show the code" }).click();
    const panel = page.getByRole("complementary", { name: "Assistant" });
    await expect(panel.locator(".trouble")).toContainText(title);
    await expect(panel.getByRole("link", { name: "What happens to my plan?" })).toHaveAttribute("href", "/privacy");
    if (reason === "full") await expect(panel).toContainText(/after midnight UTC, which is \d{1,2}:\d\d for you/);
    if (action === undefined) await expect(panel.locator(".primary")).toHaveCount(0);
    else await expect(panel.getByRole("button", { name: action })).toBeFocused();
    if (reason === "other-number") {
      const download = page.waitForEvent("download");
      await page.keyboard.press("Enter");
      expect((await download).suggestedFilename()).toMatch(/\.archi$/);
    }
    await expect(room.total).toHaveText(PULLED);
    room.expectNoSurprise();
  });
}

test("About Archi says what it is, and works with the keyboard without touching the plan", async ({ page }) => {
  const { version } = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")) as { version: string };
  const room = await openRoom(page);
  await room.click(5_000, -150);
  await expect(room.selected).toHaveCount(1);
  const name = page.locator(".project-name");
  await name.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "New" })).toBeFocused();
  await page.keyboard.press("End");
  await expect(page.getByRole("menuitem", { name: "About Archi" })).toBeFocused();
  await page.keyboard.press("Enter");
  const about = page.getByRole("dialog", { name: "About Archi" });
  await expect(about).toContainText(`Version ${version}. Free software, under the AGPL-3.0 licence.`);
  await expect(about).toContainText("isn’t made, endorsed or sponsored by OpenAI, Anthropic, Mistral AI or any other company");
  await expect(about.getByRole("link", { name: "What happens to my plan (privacy)" })).toHaveAttribute("href", "/privacy");
  const source = /^https:\/\/github\.com\/theplatypus\/archi\/tree\/[0-9a-f]{40}$/;
  await expect(about.getByRole("link", { name: "Source of this version" })).toHaveAttribute("href", source);
  await expect(about.getByRole("link", { name: "Archi for my own computer" })).toHaveAttribute("href", new RegExp(`${source.source.slice(0, -1)}#build-and-open-it$`));
  await expect(about.getByRole("link", { name: "Licence" })).toHaveAttribute("href", "https://www.gnu.org/licenses/agpl-3.0.html");
  await expectNames(page, "[role=dialog]");
  expect((await outOfReach(page)).filter((found) => found.startsWith("Close"))).toEqual([]);
  // These would delete the wall, and take back a step.
  await page.keyboard.press("Delete");
  await page.keyboard.press("Escape");
  await expect(about).toHaveCount(0);
  await expect(name).toBeFocused();
  await expect(room.total).toHaveText("80.0 m²");
  await expect(room.selected).toHaveCount(1);
  room.expectNoSurprise();
});

test.describe("too small", () => {
  const madeFor = (page: Page) => page.getByRole("heading", { name: "Archi needs a computer" });
  const line = (page: Page) => page.getByRole("status").filter({ hasText: "This window is narrow for Archi" });

  test("a small window says what Archi is made for, and a wide one brings the plan back", async ({ page }) => {
    await page.setViewportSize(NARROW);
    await page.goto(ONLINE);
    await expect(madeFor(page)).toBeVisible();
    await expect(page.getByText("in a window at least 760 pixels wide")).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".workspace")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/privacy");
    await page.setViewportSize({ width: 760, height: 600 });
    await expect(madeFor(page)).toHaveCount(0);
    await expect(page.getByTitle("Total area")).toHaveText("80.0 m²");
  });

  test("keys do nothing to a plan that isn't shown", async ({ page }) => {
    const room = await openRoom(page);
    await room.click(5_000, -150);
    await page.setViewportSize(NARROW);
    await expect(madeFor(page)).toBeVisible();
    await page.keyboard.press("Delete");
    await page.setViewportSize(WIDE);
    await expect(room.total).toHaveText("80.0 m²");
    await expect(room.undo).toBeDisabled();
  });

  test("a plan with unsaved changes stays, with a line above it, and the pointer is still where it seems", async ({ page }) => {
    await withoutFileWindows(page);
    const room = await openRoom(page);
    await pull(room);
    await page.setViewportSize(NARROW);
    await expect(line(page)).toBeVisible();
    await expect(madeFor(page)).toHaveCount(0);
    const [above, workspace] = [await line(page).boundingBox(), await page.locator(".workspace").boundingBox()];
    expect(above).toMatchObject({ x: 0, y: 0, width: NARROW.width });
    expect(workspace).toEqual({ x: 0, y: above?.height, width: NARROW.width, height: NARROW.height - (above?.height ?? 0) });
    expect(await outOfReach(page)).toEqual([]);

    // The wall under the pointer follows it to the pixel, and the wheel keeps what is under it.
    const wall = page.locator(".wall-grip").first();
    const centre = async () => {
      const box = await wall.boundingBox();
      return { x: (box?.x ?? 0) + (box?.width ?? 0) / 2, y: (box?.y ?? 0) + (box?.height ?? 0) / 2 };
    };
    const from = await centre();
    await page.mouse.move(from.x, from.y);
    await page.mouse.wheel(0, -120);
    await expect(async () => expect(Math.hypot((await centre()).x - from.x, (await centre()).y - from.y)).toBeLessThan(1)).toPass();

    // It doesn't vanish when it is saved.
    await save(page);
    await expect(line(page)).toBeVisible();
    await expect(page.locator(".workspace")).toBeVisible();
    await page.setViewportSize(WIDE);
    await expect(line(page)).toHaveCount(0);
    await expect(room.total).toHaveText(PULLED);
  });

  test("a door goes where the pointer is, below the line", async ({ page }) => {
    const room = await openRoom(page);
    await pull(room);
    await page.getByRole("button", { name: "Build", exact: true }).click();
    await page.setViewportSize(NARROW);
    await expect(line(page)).toBeVisible();
    await room.tool("Door").click();
    const top = await page.locator(".wall-grip").evaluateAll((walls) => {
      const boxes = walls.map((wall) => wall.getBoundingClientRect()).filter(({ width, height }) => width > height);
      const [highest] = boxes.sort((a, b) => a.top - b.top);
      return { x: (highest?.right ?? 0) - 60, y: (highest?.top ?? 0) + (highest?.height ?? 0) / 2 };
    });
    await page.mouse.move(top.x, top.y, { steps: 4 });
    await page.mouse.down();
    await page.mouse.up();
    const door = await page.locator(".opening.selected").boundingBox();
    expect(Math.abs((door?.x ?? 0) + (door?.width ?? 0) / 2 - top.x)).toBeLessThan(12);
    room.expectNoSurprise();
  });

  test("a phone, which has no mouse, says so too, also when it is wide", async ({ browser }) => {
    const phone = await browser.newContext({ baseURL: ONLINE, viewport: { width: 900, height: 420 }, hasTouch: true, isMobile: true });
    const page = await phone.newPage();
    await page.goto("");
    await expect(madeFor(page)).toBeVisible();
    await phone.close();
  });
});
