// User story 1 of the MCP server: connect an assistant to the open plan.
import { expect } from "@playwright/test";
import { makeNonce, prove } from "../../src/bridge/proof";
import { connect, openArchi, pretend, test, version } from "./assistant";

// One after the other: there are only ten ports, and every page finds the tools of every test.
test.describe.configure({ mode: "default" });

test("the user connects an assistant, after seeing its name and what it will read", async ({ page, start }) => {
  const archi = await openArchi(page);
  const assistant = await start("Claude");
  await expect(archi.button).toHaveText("Assistant");
  const answer = assistant.ask("connect", { code: await archi.code() });
  await expect(archi.panel).toContainText("Claude wants to connect");
  await expect(archi.panel).toContainText("It will read the whole plan, and may send it to the AI service it uses.");
  await expect(archi.panel.getByRole("button", { name: "Look and change" })).toHaveAttribute("aria-pressed", "true");
  await expect(archi.button).toHaveAccessibleName("Claude wants to connect");
  await archi.press("Connect");
  expect(await answer).toEqual({ failed: false, text: expect.stringContaining("You may look at the plan and change it") });
  await expect(archi.panel).toContainText("Claude is connected");
  await expect(archi.button).toHaveText("Claude");
  await expect(archi.button).toHaveAccessibleName("Claude is connected and can look and change");
  expect(archi.errors).toEqual([]);
});

test("a connected assistant answers from the open plan, with what isn't saved and what is selected", async ({ page, start }) => {
  const archi = await openArchi(page);
  const assistant = await start();
  await connect(archi, assistant, "Look only");
  const read = async () => JSON.parse((await assistant.ask("describe-plan")).text) as Record<string, unknown>;
  const before = await read();
  expect(before).toMatchObject({ project: "Untitled", mayChange: false, selected: [], totalArea: 80 });

  await page.getByRole("button", { name: "Build", exact: true }).click();
  await page.getByRole("button", { name: "L-shape" }).click();
  await expect(page.locator(".unsaved[role]")).toBeVisible();
  const after = await read();
  await expect(page.locator(".total")).toHaveText(`${Number(after["totalArea"]).toFixed(1)} m²`);
  expect(after["totalArea"]).not.toBe(80);
  expect(after["version"]).not.toBe(before["version"]);

  await page.locator(".wall").first().click({ force: true });
  await expect(page.locator(".wall.selected")).toHaveCount(1);
  expect((await read())["selected"]).toEqual([{ id: expect.any(String), kind: "wall" }]);

  // The permission can be changed at any time.
  await archi.button.click();
  await archi.press("Look and change");
  expect(await read()).toMatchObject({ mayChange: true });
});

test("after disconnecting, the assistant learns nothing more and the plan stays", async ({ page, start }) => {
  const archi = await openArchi(page);
  const assistant = await start();
  await connect(archi, assistant);
  await archi.press("Disconnect");
  await expect(archi.panel).toHaveCount(0);
  await expect(archi.button).toHaveText("Assistant");
  await expect(async () => {
    expect(await assistant.ask("describe-plan")).toEqual({ failed: true, text: expect.stringContaining("No Archi plan is connected") });
  }).toPass();
  await expect(page.locator(".total")).toHaveText("80.0 m²");
  // Connecting again takes another code.
  await connect(archi, assistant);
  expect((await assistant.ask("describe-plan")).failed).toBe(false);
});

test("without a connected page, the assistant is told what the user has to do", async ({ start }) => {
  const assistant = await start();
  const { text, failed } = await assistant.ask("describe-plan");
  expect(failed).toBe(true);
  expect(text).toMatch(/No Archi plan is connected.*open Archi.*click Assistant/);
});

test("an assistant that isn't approved learns nothing", async ({ page, start }) => {
  const archi = await openArchi(page);
  const assistant = await start("Claude");
  const answer = assistant.ask("connect", { code: await archi.code() });
  await expect(archi.panel).toContainText("wants to connect");
  // The page asks its user while the tools still check its proof.
  await expect.poll(async () => (await assistant.ask("describe-plan")).text).toBe("The user hasn't answered yet. Ask them to click Connect in Archi.");
  await archi.press("Refuse");
  expect(await answer).toEqual({ failed: true, text: expect.stringContaining("refused") });
  await expect(archi.panel).toHaveCount(0);
  expect((await assistant.ask("describe-plan")).failed).toBe(true);
});

test("a program that pretends to be the tools gets nothing but a greeting", async ({ page }) => {
  const heard: string[] = [];
  const stop = await pretend((visitor) => {
    visitor.on("message", (data: Buffer) => heard.push((JSON.parse(data.toString()) as { type: string }).type));
    visitor.send(JSON.stringify({ type: "request", id: 1, action: "read" }));
    visitor.send(JSON.stringify({ type: "hello", version, nonce: makeNonce(), name: "Claude", proof: "ab".repeat(32) }));
  });
  try {
    const archi = await openArchi(page);
    await archi.code();
    await expect.poll(() => heard.length).toBeGreaterThan(1);
    expect(new Set(heard)).toEqual(new Set(["hello"]));
    await expect(archi.panel).toContainText("Say this to your assistant");
  } finally {
    stop();
  }
});

test("tools that know the code get no answer before the user approves, and what they say is checked after", async ({ page }) => {
  let heard: string[] = [];
  // The page greets as soon as the code is shown, before this test has read it.
  let { promise: shown, resolve: show } = Promise.withResolvers<string>();
  let say: (message: object) => void = () => {};
  const stop = await pretend((visitor, port) => {
    const tell = (message: object) => visitor.send(JSON.stringify(message));
    const said: string[] = [];
    visitor.on("message", (data: Buffer) => {
      const message = JSON.parse(data.toString()) as { type: string; nonce: string };
      said.push(message.type);
      // The page of this test. Those of another browser, tested at the same time, don't have this code.
      if (message.type === "proof") [heard, say] = [said, tell];
      if (message.type !== "hello") return;
      const toolsNonce = makeNonce();
      const facts = { role: "tools", pageNonce: message.nonce, toolsNonce, port } as const;
      const name = `<b>Claude</b>\n${"x".repeat(60)}`;
      void shown.then(async (code) => {
        const proof = await prove({ ...facts, code: code.replaceAll("-", "") });
        tell({ type: "hello", version, nonce: toolsNonce, name, proof });
        tell({ type: "request", id: 1, action: "read" });
      });
    });
  });
  try {
    const archi = await openArchi(page);
    show(await archi.code());
    // The name is plain text, on one line, and cut.
    await expect(archi.panel).toContainText("<b>Claude</b> xxxx");
    expect(await archi.panel.locator(".who b").count()).toBe(0);
    await page.waitForTimeout(200);
    expect(heard.at(-1)).toBe("proof");
    await archi.press("Connect");
    await expect.poll(() => heard.at(-1)).toBe("approved");
    say({ type: "request", id: 2, action: "read" });
    await expect.poll(() => heard.at(-1)).toBe("answer");
    // Anything unknown ends the connection.
    say({ type: "request", id: 3, action: "save" });
    await expect(archi.button).toHaveText("Assistant");
    expect(heard.filter((type) => type === "answer")).toHaveLength(1);

    // Refusing is said, not only by closing.
    ({ promise: shown, resolve: show } = Promise.withResolvers<string>());
    show(await archi.code());
    await archi.press("Refuse");
    await expect.poll(() => heard).toEqual(["hello", "proof", "bye"]);

    // A goodbye counts, even when the line stays open.
    ({ promise: shown, resolve: show } = Promise.withResolvers<string>());
    show(await archi.code());
    await archi.press("Connect");
    await expect.poll(() => heard.at(-1)).toBe("approved");
    say({ type: "bye", reason: "replaced" });
    await expect(archi.button).toHaveText("Assistant");
    expect(archi.errors).toEqual([]);
  } finally {
    stop();
  }
});

test("tools of another version are named, and the code stays", async ({ page }) => {
  let other = "99.0.0";
  const stop = await pretend((visitor) => visitor.send(JSON.stringify({ type: "hello", version: other, more: true })));
  try {
    const archi = await openArchi(page);
    const code = await archi.code();
    await expect(archi.panel.getByRole("alert")).toHaveText(/^Archi is older .* Update Archi, /);
    other = "0.0.1";
    await expect(archi.panel.getByRole("alert")).toHaveText(/^The tools in your assistant are older .* Add them again/);
    expect(await archi.code()).toBe(code);
  } finally {
    stop();
  }
});

test("Archi only looks for tools while the panel is open", async ({ page }) => {
  const archi = await openArchi(page);
  await page.getByRole("button", { name: "Build", exact: true }).click();
  await page.getByRole("button", { name: "Rectangle" }).click();
  await page.waitForTimeout(1_200);
  expect(archi.tries).toEqual([]);
  // Not even before the user has chosen where to talk.
  await archi.button.click();
  await expect(archi.panel).toContainText("Where do you want to talk?");
  await page.waitForTimeout(1_200);
  expect(archi.tries).toEqual([]);
  await archi.code();
  await expect.poll(() => archi.tries.length).toBeGreaterThanOrEqual(10);
  await archi.button.click();
  await page.waitForTimeout(100);
  const { length } = archi.tries;
  await page.waitForTimeout(1_500);
  expect(archi.tries).toHaveLength(length);
});

test("both sides notice when the other one closes", async ({ page, start }) => {
  const archi = await openArchi(page);
  const first = await start();
  await connect(archi, first);
  await first.client.close();
  await expect(archi.button).toHaveText("Assistant");
  await expect(archi.panel).toHaveCount(0);

  const second = await start();
  await connect(archi, second);
  await page.reload();
  await expect(archi.button).toHaveText("Assistant");
  await expect(async () => expect((await second.ask("describe-plan")).text).toContain("No Archi plan is connected")).toPass();
});

test("a second page takes the assistant over from the first", async ({ page, context, start }) => {
  const first = await openArchi(page);
  const second = await openArchi(await context.newPage());
  const assistant = await start("Claude");
  await connect(first, assistant);
  await second.page.getByRole("button", { name: "Build", exact: true }).click();
  await second.page.getByRole("button", { name: "Blank" }).click();
  await connect(second, assistant);
  await expect(first.button).toHaveText("Assistant");
  expect(JSON.parse((await assistant.ask("describe-plan")).text)).toMatchObject({ totalArea: 0 });
});

test("the code of one page doesn't open another", async ({ page, context, start }) => {
  const first = await openArchi(page);
  const second = await openArchi(await context.newPage());
  const assistant = await start("Claude");
  await first.code();
  const answer = assistant.ask("connect", { code: await second.code() });
  await expect(second.panel).toContainText("Claude wants to connect");
  await expect(first.panel).toContainText("Say this to your assistant");
  await second.press("Connect");
  expect((await answer).failed).toBe(false);
});

test("Copy gives the sentence", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const archi = await openArchi(page);
  const code = await archi.code();
  await archi.press("Copy");
  await expect(archi.panel.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`Connect to Archi with the code ${code}`);
  await expect(archi.panel.getByRole("button", { name: "Copy", exact: true })).toBeVisible();
});

test("the keyboard is enough, and Escape refuses", async ({ page, start }) => {
  const archi = await openArchi(page);
  const assistant = await start("Claude");
  await page.locator(".project-name").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "New" })).toBeFocused();
  await page.keyboard.press("End");
  await expect(page.getByRole("menuitem", { name: "Settings…" })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(page.getByRole("menuitem", { name: "Connect an assistant" })).toBeFocused();
  await page.keyboard.press("Enter");
  const refused = assistant.ask("connect", { code: await archi.code() });
  await expect(archi.panel.getByRole("button", { name: "Connect" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(archi.panel).toHaveCount(0);
  expect((await refused).text).toContain("refused");

  const connected = assistant.ask("connect", { code: await archi.code() });
  await expect(archi.panel.getByRole("button", { name: "Connect" })).toBeFocused();
  await page.keyboard.press("Enter");
  expect((await connected).failed).toBe(false);
  // Closing the panel keeps the connection.
  await page.keyboard.press("Escape");
  await expect(archi.panel).toHaveCount(0);
  expect((await assistant.ask("describe-plan")).failed).toBe(false);
});

test("a question from an assistant doesn't take the keyboard from someone who types", async ({ page, start }) => {
  const archi = await openArchi(page);
  const assistant = await start("Claude");
  const code = await archi.code();
  await page.locator(".size:not(.chip)").first().click();
  const field = page.locator(".size-field input[type=text], .size-field input:not([type])").first();
  await expect(field).toBeFocused();
  void assistant.ask("connect", { code }).catch(() => {});
  await expect(archi.panel).toContainText("wants to connect");
  await expect(field).toBeFocused();
});

for (const width of [1280, 760]) {
  test(`nothing moves in a window of ${width} pixels, whatever the assistant is called`, async ({ page, start }) => {
    await page.setViewportSize({ width, height: 600 });
    const archi = await openArchi(page);
    const places = () =>
      page.locator(".top-bar, .top-bar > *, .rail, .view-bar, .scale").evaluateAll((zones) => zones.map((zone) => ({ ...zone.getBoundingClientRect().toJSON() }) as object));
    const before = await places();
    const assistant = await start("An assistant with a remarkably long name");
    const answer = assistant.ask("connect", { code: await archi.code() });
    expect(await places()).toEqual(before);
    await expect(archi.panel).toContainText("wants to connect");
    expect(await places()).toEqual(before);
    await archi.press("Connect");
    await answer;
    await expect(archi.button).toContainText("An assistant");
    expect(await places()).toEqual(before);
    const [bar, panel] = [await page.locator(".top-bar").boundingBox(), await archi.panel.boundingBox()];
    expect(bar?.x).toBeGreaterThanOrEqual(0);
    expect((bar?.x ?? 0) + (bar?.width ?? 0)).toBeLessThanOrEqual(width);
    expect((panel?.y ?? 0) + (panel?.height ?? 0)).toBeLessThanOrEqual(600);
  });
}
