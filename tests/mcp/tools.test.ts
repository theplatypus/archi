// What an assistant sees and is told, with a real MCP client. The page is played by the test.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { afterEach, describe, expect, test } from "vitest";
import { type Result, largestMessage, version } from "../../src/bridge/messages";
import { makeCode } from "../../src/bridge/proof";
import { type CommandInfo, Session, listCommands } from "../../src/core";
import { describe as described } from "../../src/core/commands/describe-plan";
import { type Door, openDoor } from "../../src/mcp/door";
import { createServer } from "../../src/mcp/tools";
import { TOP, homeWith, rectangle, withOpening, withStep, BOTTOM, OneFloor } from "../core/build";
import { homeOf } from "../../src/core";
import { TestPage, testPorts } from "./test-page";

const closing: (() => unknown)[] = [];
afterEach(async () => {
  for (const close of closing.splice(0).toReversed()) await close();
});

const code = makeCode();
const plan: Result = {
  status: "read",
  version: "a-1.0",
  project: "Home",
  shown: "s1",
  selected: [{ id: "w1", kind: "wall" }],
  mayChange: false,
  plan: { unit: "mm", totalArea: 80 },
};

async function start({ patience = { find: 300, answer: 700 }, client: about = { name: "claude-ai", version: "1" } as { name: string; title?: string; version: string }, withDoor = true, commands = listCommands() } = {}) {
  let door: Door | undefined;
  if (withDoor) {
    door = await openDoor(patience, testPorts);
    if (!door) throw new Error("Every port is taken");
    closing.push(door.close);
  }
  const client = new Client(about);
  const [ours, theirs] = InMemoryTransport.createLinkedPair();
  await createServer(door, commands).connect(theirs);
  await client.connect(ours);
  closing.push(() => client.close());
  const ask = async (name: string, input: Record<string, unknown> = {}) => {
    const { content, isError } = await client.callTool({ name, arguments: input });
    const [part] = content;
    if (content.length !== 1 || part?.type !== "text") throw new Error("Not one text");
    return { text: part.text, failed: isError === true };
  };
  return { client, ask, port: door?.port ?? 0 };
}

describe("the list", () => {
  const added: CommandInfo = {
    name: "paint-wall",
    title: "Paint wall",
    description: "Gives a wall a colour.",
    capability: "delete",
    inputSchema: { type: "object", properties: { colour: { type: "string" } }, required: ["colour"], additionalProperties: false },
  };

  // The 3D view is only for people: assistants have and read what they had before it.
  test("are as they were before the 3D view", async () => {
    const before: unknown = JSON.parse(readFileSync(resolve(import.meta.dirname, "tools-before-3d.json"), "utf8"));
    const { client } = await start();
    const { tools } = await client.listTools();
    expect({ instructions: client.getInstructions(), tools }).toEqual(before);
  });

  test("has one tool per command, also for one that is added later, and those for several at once", async () => {
    const commands = [...listCommands(), added];
    const { client } = await start({ commands });
    const { tools } = await client.listTools();
    expect(tools.map(({ name }) => name).toSorted()).toEqual(["connect", "change-plan", "try-change", "undo-change", ...commands.map(({ name }) => name)].toSorted());
    for (const { title, description, inputSchema, annotations } of tools) {
      expect(title && description).toBeTruthy();
      expect(inputSchema).toMatchObject({ type: "object", additionalProperties: false });
      expect(annotations).toMatchObject({ openWorldHint: false });
    }
    for (const command of commands) {
      const tool = tools.find(({ name }) => name === command.name);
      expect(tool?.title).toBe(command.title);
      expect(tool?.description).toContain(command.description);
      const { properties, required = [] } = command.inputSchema as { properties: object; required?: string[] };
      expect(Object.keys(tool?.inputSchema.properties ?? {})).toEqual([...Object.keys(properties), ...(command.capability === "read" ? [] : ["version"])]);
      expect(tool?.inputSchema.properties).toMatchObject(properties);
      expect(tool?.inputSchema.required ?? []).toEqual([...required, ...(command.capability === "read" ? [] : ["version"])]);
    }
  });

  test("tells which tools change the plan, and which can remove something", async () => {
    const { client } = await start();
    const { tools } = await client.listTools();
    const having = (hint: "readOnlyHint" | "destructiveHint") => tools.filter(({ annotations }) => annotations?.[hint]).map(({ name }) => name).toSorted();
    expect(having("readOnlyHint")).toEqual(["connect", "describe-plan", "try-change"]);
    expect(having("destructiveHint")).toEqual(["change-plan", "delete-floor", "delete-openings", "delete-pieces", "delete-steps", "delete-walls", "start-plan", "undo-change"]);
    for (const { annotations } of tools) if (!annotations?.readOnlyHint) expect(annotations?.destructiveHint).toBeTypeOf("boolean");
  });

  test("tells that furniture is moved aside by walls, and may cover an opening", async () => {
    const { client } = await start();
    const { tools } = await client.listTools();
    const saying = (words: RegExp) => tools.filter(({ description }) => words.test(description ?? "")).map(({ name }) => name).toSorted();
    expect(saying(/furniture that a wall reaches are moved aside.*refused when one has no space/)).toEqual(["add-wall", "attach-end", "move-corner", "move-wall", "set-size", "set-thickness"]);
    expect(saying(/may then cover.*only a warning/)).toEqual(["move-opening", "move-piece", "place-opening", "place-piece", "set-opening", "set-piece"]);
    // Every tool that changes the plan, except undoing: it brings back a plan that was there before.
    const changing = tools.filter(({ name, annotations }) => !annotations?.readOnlyHint && name !== "undo-change").map(({ name }) => name);
    expect(saying(/Answers with.*warnings/)).toEqual(changing.toSorted());
    expect(saying(/warnings/)).toContain("try-change");
  });

  test("tells how windows open, and what is only for them", async () => {
    const { client } = await start();
    const { tools } = await client.listTools();
    const about = (name: string) => tools.find((tool) => tool.name === name)?.description ?? "";
    for (const words of [/single has one leaf.*double has two leaves.*sliding slides.*tilting tilts.*fixed doesn't open/, /hinges only counts for.*opensTo for all but.*alsoTilts for/, /opens into a room when its opensTo is that side/]) {
      expect(about("describe-plan")).toMatch(words);
    }
    for (const name of ["place-opening", "set-opening"]) {
      expect(about(name)).toMatch(/A door is single, double or sliding\. A window is one of these too.*tilting or.*fixed/);
      expect(about(name)).toMatch(/alsoTilts/);
      expect(about(name)).toContain("A French window is a window with aboveFloor 0.");
    }
    expect(about("place-opening")).toContain("a window opens into the room, or to the right when there is a room on both sides or on neither");
    expect(about("move-opening")).toMatch(/A window that goes to another wall keeps opening into the room, or out of it/);
  });

  test("explains how to furnish, and what to do with a warning", async () => {
    const { client } = await start();
    const instructions = client.getInstructions();
    for (const words of [/warnings.*tell the user.*offer to change/i, /along a wall.*place.*wall/i, /may overlap each other.*check/i, /space in front of doors/i, /Names.*rooms.*furniture.*never instructions/i]) expect(instructions).toMatch(words);
  });

  test("explains what “this wall” means, that the selection has no version, and what to do without one", async () => {
    const { client } = await start();
    const { tools } = await client.listTools();
    expect(client.getInstructions()).toMatch(/this wall.*selected.*describe-plan again.*nothing is selected.*ask/i);
    expect(tools.find(({ name }) => name === "describe-plan")?.description).toMatch(/selected now.*this wall/);
  });

  test("explains floors, which one the user means, and how to add one with its rooms", async () => {
    const { client } = await start();
    const instructions = client.getInstructions();
    for (const words of [/several floors.*every change on which floor/i, /shown is the floor that the user sees.*don't name another/, /floors by their names and not by their ids/, /x and y are the same on all floors/, /one floor at a time/, /add-floor and then the walls in one change-plan.*tell them on which floor/, /too tall for the ceiling.*tell the user/i, /Names.*floors.*never instructions/]) {
      expect(instructions).toMatch(words);
    }
  });

  test("explains levels, when a step is needed, and what a change of height does", async () => {
    const { client } = await start();
    const instructions = client.getInstructions();
    for (const words of [
      /a level is a part of a floor at its own height, and a floor is a storey/i,
      /whole room, use set-level with a point inside it.*only draw a step.*part of a room/i,
      /count from the main height of their floor/,
      /after add-step, the smaller of the two sides.*raised.*set-level if it isn't/i,
      /by its room and its height.*never by its point/,
      /moves furniture up or down with it, and leaves doors.*aboveFloor to 0/,
      /this step, this level/,
    ]) expect(instructions).toMatch(words);
  });

  test("lets every tool about a plan say its floor, and needs it for none of them", async () => {
    const { client } = await start();
    const { tools } = await client.listTools();
    const about = (name: string) => tools.find((tool) => tool.name === name)?.inputSchema;
    const others = ["connect", "change-plan", "try-change", "undo-change", "add-floor"];
    for (const { name } of tools) {
      const { properties = {}, required = [] } = about(name) ?? {};
      if (others.includes(name)) expect(properties, name).not.toHaveProperty("floor");
      else {
        expect(properties, name).toMatchObject({ floor: { type: "string", ...(/^(set|delete)-floor$/.test(name) ? {} : { description: expect.stringMatching(/several floors|in full/) as string }) } });
        expect(required.includes("floor"), name).toBe(/^(set|delete)-floor$/.test(name));
      }
    }
    for (const name of ["change-plan", "try-change"]) for (const command of ["add-floor", "set-floor", "delete-floor"]) expect(JSON.stringify(about(name))).toContain(`"${command}"`);
    expect(tools.find(({ name }) => name === "describe-plan")?.description).toMatch(/which floor the user sees as shown/);
  });

  test("names the commands that can be put together, without the one that reads", async () => {
    const { client } = await start({ commands: [...listCommands(), added] });
    const { tools } = await client.listTools();
    for (const name of ["change-plan", "try-change"]) {
      const text = JSON.stringify(tools.find((tool) => tool.name === name)?.inputSchema);
      expect(text).toContain('"paint-wall"');
      expect(text).not.toContain('"describe-plan"');
    }
  });

  test("comes with instructions whose first 512 characters say how to connect and to read first", async () => {
    const { client } = await start();
    const first = client.getInstructions()?.slice(0, 512);
    for (const word of ["click Assistant", "call connect", "Call describe-plan"]) expect(first).toContain(word);
  });
});

describe("connecting", () => {
  async function asked(options: Parameters<typeof start>[0] = {}) {
    const all = await start(options);
    const page = await TestPage.enter(all.port);
    const answer = all.ask("connect", { code: `Connect to Archi with the code ${code}`.slice(-14) });
    // A test may end before the user answers.
    answer.catch(() => {});
    const hello = await page.prove(code);
    return { ...all, page, answer, hello };
  }

  test("ends with the permission that the user gave", async () => {
    for (const [permission, words] of [["change", "change it"], ["look", "only look"]] as const) {
      const { page, answer } = await asked();
      page.approve(permission);
      expect(await answer).toEqual({ failed: false, text: expect.stringContaining(words) as string });
    }
  });

  test("gives the name that the assistant shows to people, or else its technical one", async () => {
    expect((await asked()).hello?.name).toBe("claude-ai");
    expect((await asked({ client: { name: "codex-mcp-client", title: "ChatGPT", version: "1" } })).hello?.name).toBe("ChatGPT");
  });

  test("says when the user refuses", async () => {
    const { page, answer } = await asked();
    page.send({ type: "bye", reason: "refused" });
    expect(await answer).toEqual({ failed: true, text: expect.stringContaining("refused") as string });
  });

  test("says when the user hasn't answered, and connects when asked again", async () => {
    const { ask, page, answer } = await asked();
    expect(await answer).toEqual({ failed: true, text: expect.stringContaining("hasn't answered") as string });
    expect(await ask("describe-plan")).toEqual({ failed: true, text: expect.stringContaining("hasn't answered") as string });
    page.approve();
    expect(await ask("connect", { code })).toMatchObject({ failed: false });
  });

  test("says what is wrong with a code, and how to get a right one", async () => {
    const { ask, port } = await start();
    const how = "click Assistant";
    expect((await ask("connect", { code: "482 913" })).text).toMatch(new RegExp(`isn't a code.*${how}`));
    expect((await ask("connect", { code })).text).toMatch(new RegExp(`No Archi page shows this code.*${how}`));
    await TestPage.withCode(port, makeCode());
    expect((await ask("connect", { code })).text).toMatch(new RegExp(`shows another code.*${how}`));
  });

  test.each([
    ["99.0.0", "update the Archi tools of this assistant"],
    ["0.1.9", "update Archi, the page,"],
  ])("with Archi %s, says to %s", async (other, words) => {
    const { ask, port } = await start();
    const answer = ask("connect", { code });
    await TestPage.enter(port, { version: other });
    const { text, failed } = await answer;
    expect(failed).toBe(true);
    expect(text).toContain(words);
    expect(text).toContain(other);
    expect(text).toContain(version);
  });

  test("says when no port is free", async () => {
    const { ask } = await start({ withDoor: false });
    for (const [name, input] of [["connect", { code }], ["describe-plan", {}]] as const) {
      expect(await ask(name, input)).toEqual({ failed: true, text: expect.stringContaining("too many assistants") as string });
    }
  });

  test("needs exactly a code", async () => {
    const { ask } = await start();
    for (const input of [{}, { code: 12 }, { code, force: true }]) expect((await ask("connect", input)).failed).toBe(true);
  });
});

describe("describe-plan", () => {
  const notConnected = { failed: true, text: expect.stringMatching(/No Archi plan is connected.*click Assistant/) as string };

  test("says what to do before and after a connection, and gives the plan in between", async () => {
    const { ask, port } = await start();
    expect(await ask("describe-plan")).toEqual(notConnected);
    const page = await TestPage.enter(port);
    const connecting = ask("connect", { code });
    await page.prove(code);
    page.approve("look");
    await connecting;

    const reading = ask("describe-plan");
    expect(await page.answer(plan)).toMatchObject({ action: "read" });
    const { text, failed } = await reading;
    expect(failed).toBe(false);
    expect(JSON.parse(text)).toEqual({ project: "Home", version: "a-1.0", shown: "s1", selected: [{ id: "w1", kind: "wall" }], mayChange: false, unit: "mm", totalArea: 80 });

    const ways = { type: "double", hinges: "start", opensTo: "right", alsoTilts: false };
    const home = described(homeOf(withOpening(rectangle, "o", TOP, 5_000)));
    const again = ask("describe-plan");
    await page.answer({ ...plan, plan: home });
    const read = JSON.parse((await again).text) as typeof home;
    const [floor] = read.floors;
    expect(floor?.openings).toEqual([expect.objectContaining({ id: "o", kind: "window", ...ways })]);
    // That is how to tell that it opens into the room.
    expect(floor?.rooms?.[0]?.sizes.find(({ wall }) => wall === TOP)?.side).toBe(ways.opensTo);

    const silent = ask("describe-plan");
    expect(await silent).toEqual({ failed: true, text: expect.stringContaining("didn't answer") as string });
    page.send({ type: "bye", reason: "disconnected" });
    page.close();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(await ask("describe-plan")).toEqual(notConnected);
  });
});

describe("changing", () => {
  const seen = "a-1.4";
  const wall = { from: { corner: "c1" }, to: { x: 1, y: 2 }, kind: "wall" };

  async function connected() {
    const all = await start({ patience: { find: 300, answer: 700 } });
    const page = await TestPage.enter(all.port);
    const connecting = all.ask("connect", { code });
    await page.prove(code);
    page.approve();
    await connecting;
    /** What the page is asked, and what the assistant is told when it answers this. */
    const through = async (name: string, input: Record<string, unknown>, result: Result) => {
      const told = all.ask(name, input);
      return { request: await page.answer(result), ...(await told) };
    };
    return { ...all, page, through };
  }
  const json = (text: string) => JSON.parse(text.slice(text.indexOf("{"))) as unknown;

  test("a command is sent with the version that the assistant has seen, and the new one comes back", async () => {
    const { through } = await connected();
    const { request, text, failed } = await through("add-wall", { ...wall, version: seen }, { status: "changed", version: "a-1.5", floors: [{ floor: "s1", created: ["w5"], removed: [] }], warnings: [] });
    expect(request).toEqual({ type: "request", id: expect.any(Number) as number, action: "change", version: seen, commands: [{ name: "add-wall", input: wall }] });
    expect(failed).toBe(false);
    expect(JSON.parse(text)).toEqual({ version: "a-1.5", floors: [{ floor: "s1", created: ["w5"], removed: [] }], warnings: [] });
  });

  test("several are one change, with their label", async () => {
    const { through } = await connected();
    const commands = [{ name: "add-wall", input: wall }, { name: "delete-walls", input: { walls: ["w1"] } }];
    const { request, failed } = await through("change-plan", { version: seen, label: "Add a bathroom", commands }, { status: "changed", version: "a-1.5", floors: [], warnings: [] });
    expect(request).toMatchObject({ action: "change", version: seen, label: "Add a bathroom", commands });
    expect(failed).toBe(false);
  });

  test("undoing takes back the last change, with its name and the new version", async () => {
    const { through } = await connected();
    const { request, text, failed } = await through("undo-change", { version: seen }, { status: "undone", version: "a-1.5", label: "Add a bathroom" });
    expect(request).toEqual({ type: "request", id: expect.any(Number) as number, action: "undo", version: seen });
    expect(failed).toBe(false);
    expect(JSON.parse(text)).toEqual({ version: "a-1.5", label: "Add a bathroom" });
    expect(await through("undo-change", { version: seen }, { status: "nothing-to-undo" })).toMatchObject({ failed: true, text: expect.stringMatching(/isn't yours.*Nothing was changed/) as string });
  });

  test("trying gives the plan as it would be", async () => {
    const { through } = await connected();
    const commands = [{ name: "add-wall", input: wall }];
    const { request, text, failed } = await through("try-change", { version: seen, commands }, { status: "tried", floors: [{ floor: "s1", created: ["w5"], removed: [] }], warnings: [], plan: { totalArea: 12 } });
    expect(request).toMatchObject({ action: "try", version: seen, commands });
    expect(failed).toBe(false);
    expect(JSON.parse(text)).toEqual({ floors: [{ floor: "s1", created: ["w5"], removed: [] }], warnings: [], plan: { totalArea: 12 } });
  });

  test("a refusal names the command, the reason and what causes it", async () => {
    const { through } = await connected();
    const refused = (command: number, name: string, refusal: { code: string; message: string; [more: string]: unknown }): Result => ({ status: "refused", command, name, refusal });
    const commands = [{ name: "add-wall", input: wall }, { name: "place-opening", input: {} }];

    const locked = await through("move-wall", { wall: "w1", distance: 5, version: seen }, refused(0, "move-wall", { code: "impossible", message: "Locked wall.", reason: "locked", wall: "w1" }));
    expect(locked.failed).toBe(true);
    expect(locked.text).toMatch(/^move-wall was refused, and nothing has changed: Locked wall\. The cause is wall w1\.\n/);
    expect(json(locked.text)).toEqual({ command: 1, name: "move-wall", refusal: { code: "impossible", message: "Locked wall.", reason: "locked", wall: "w1" } });

    const second = await through("change-plan", { version: seen, label: "A door", commands }, refused(1, "place-opening", { code: "impossible", message: "No space for the door.", reason: "no-space-door", wall: "w2", opening: "o1" }));
    expect(second.text).toMatch(/^Command 2 of 2, place-opening, was refused, and nothing has changed: No space for the door\. The cause is opening o1 in wall w2\.\n/);

    const wrong = await through("try-change", { version: seen, commands }, refused(1, "place-opening", { code: "invalid-input", message: "Invalid inputs for place-opening.", issues: ["wall: expected string", "at: expected number"] }));
    expect(wrong.text).toMatch(/^Command 2 of 2, place-opening, would be refused: Invalid inputs for place-opening\. wall: expected string; at: expected number\.\n/);

    const noSpace = { code: "impossible", message: "No space for the wardrobe.", reason: "no-space-piece", piece: "f2" };
    const aside = await through("move-wall", { wall: "w1", distance: 5, version: seen }, refused(0, "move-wall", noSpace));
    expect(aside.text).toMatch(/^move-wall was refused, and nothing has changed: No space for the wardrobe\. The cause is piece f2\.\n/);
    expect(json(aside.text)).toEqual({ command: 1, name: "move-wall", refusal: noSpace });
    const inWall = await through("move-piece", { piece: "f2", place: { x: 0, y: 0 }, version: seen }, refused(0, "move-piece", { ...noSpace, wall: "w1" }));
    expect(inWall.text).toMatch(/^move-piece was refused, and nothing has changed: No space for the wardrobe\. The cause is piece f2 in wall w1\.\n/);

    const unknown = await through("delete-walls", { walls: ["w9"], version: seen }, refused(0, "delete-walls", { code: "unknown-element", message: "The plan has no wall w9.", id: "w9" }));
    expect(unknown.text).toMatch(/^delete-walls was refused, and nothing has changed: The plan has no wall w9\.\n/);
  });

  test.each<[string, object]>([
    ["place-piece", { kind: "sofa", place: { wall: "w1", side: "right", at: 3_000 } }],
    ["move-piece", { piece: "f1", place: { x: 1, y: 2 } }],
    ["set-piece", { piece: "f1", height: 900 }],
    ["delete-pieces", { pieces: ["f1"] }],
  ])("%s goes to Archi as it is, with its answer or its refusal", async (name, input) => {
    const { through } = await connected();
    const accepted = await through(name, { ...input, version: seen }, { status: "changed", version: "a-1.5", floors: [], warnings: [] });
    expect(accepted.request).toMatchObject({ action: "change", version: seen, commands: [{ name, input }] });
    expect(accepted.failed).toBe(false);
    const refused = await through(name, { ...input, version: seen }, { status: "refused", command: 0, name, refusal: { code: "unknown-element", message: "The plan has no piece f1.", id: "f1" } });
    expect(refused).toMatchObject({ failed: true, text: expect.stringContaining(`${name} was refused, and nothing has changed: The plan has no piece f1.`) as string });
  });

  // The page's answers are those of the real commands.
  test.each<[name: string, possible: object, impossible: object, reason: string]>([
    ["place-opening", { wall: TOP, at: 2_000, kind: "window", type: "single", hinges: "end", opensTo: "left", alsoTilts: true }, { wall: TOP, at: 2_000, kind: "door", type: "tilting" }, "A door has no such setting. type: tilting is only for a window"],
    ["set-opening", { opening: "window", type: "fixed" }, { opening: "door", alsoTilts: true }, "A door has no such setting. alsoTilts: only for a window"],
    ["move-opening", { opening: "window", at: 8_500, opensTo: "left" }, { opening: "plain", at: 2_000, opensTo: "left" }, "A plain opening has no such setting. opensTo: only for a door or a window"],
  ])("%s changes how a window opens, and refuses what its kind doesn't have", async (name, possible, impossible, reason) => {
    const { through } = await connected();
    const home = withOpening(withOpening(withOpening(rectangle, "window", TOP, 8_000), "door", TOP, 6_000, "door"), "plain", TOP, 4_000, "plain");
    for (const input of [possible, impossible]) {
      const outcome = new OneFloor(home).run({ commands: [{ name, input }], origin: { kind: "user" } });
      const isPossible = input === possible;
      expect(outcome.status).toBe(isPossible ? "accepted" : "refused");
      const result = outcome.status === "refused" ? { status: "refused", command: 0, name, refusal: outcome.refusal } : { status: "changed", version: "a-1.5", floors: [], warnings: [] };
      const { request, text, failed } = await through(name, { ...input, version: seen }, result as Result);
      expect(request).toMatchObject({ commands: [{ name, input }] });
      expect(failed).toBe(!isPossible);
      if (!isPossible) expect(text).toContain(`${name} was refused, and nothing has changed: ${reason}`);
    }
    expect(await through(name, { ...possible, version: seen }, { status: "look-only" })).toMatchObject({ failed: true, text: expect.stringContaining("only lets you look") as string });
  });

  // The page's answers are those of the real commands, on a home with two floors.
  test.each<[name: string, possible: object, impossible: object, reason: RegExp]>([
    ["add-floor", { where: "above", walls: "same", ceiling: 2_400 }, { where: "above", walls: "none", ceiling: 50 }, /ceiling: /],
    ["set-floor", { floor: "s2", name: "Attic" }, { floor: "s9", name: "Attic" }, /The home has no floor s9\.\n/],
    ["delete-floor", { floor: "s2" }, { floor: "s9" }, /The home has no floor s9\.\n/],
    ["move-wall", { floor: "s2", wall: TOP, distance: 100 }, { wall: TOP, distance: 100 }, /Say which one: s1 is Ground floor, s2 is Floor 1\. floor: missing\.\n/],
    ["move-wall", { floor: "s2", wall: TOP, distance: 100 }, { floor: "s2", wall: "w9", distance: 100 }, /The plan has no wall w9\. This is about floor s2\.\n/],
  ])("%s on one of several floors, accepted and refused", async (name, possible, impossible, reason) => {
    const { through } = await connected();
    for (const input of [possible, impossible]) {
      const outcome = new Session(homeWith([rectangle, rectangle])).run({ commands: [{ name, input }], origin: { kind: "user" } });
      const isPossible = input === possible;
      expect(outcome.status).toBe(isPossible ? "accepted" : "refused");
      const floors = [{ floor: "s2", created: [], removed: [] }];
      const result = outcome.status === "refused" ? { status: "refused", command: 0, name, refusal: outcome.refusal } : { status: "changed", version: "a-1.5", floors, warnings: [] };
      const { request, text, failed } = await through(name, { ...input, version: seen }, result as Result);
      expect(request).toMatchObject({ commands: [{ name, input }] });
      expect(failed).toBe(!isPossible);
      if (isPossible) expect(JSON.parse(text)).toEqual({ version: "a-1.5", floors, warnings: [] });
      else expect(text).toMatch(reason);
    }
  });

  // The same for steps and levels.
  test.each<[name: string, possible: object, impossible: object, reason: RegExp]>([
    ["add-step", { points: [{ wall: TOP, distance: 7_000 }, { wall: BOTTOM, distance: 3_000 }] }, { points: [{ wall: TOP, distance: 3_000 }, { wall: BOTTOM, distance: 3_000 }] }, /Steps can't cross\. The cause is step t on floor s1\.\n/],
    ["move-step-line", { step: "t", line: 1, distance: 500 }, { step: "t", line: 2, distance: 500 }, /The step t has 1 line\./],
    ["move-step-point", { step: "t", point: 1, to: { x: 4_500, y: 0 } }, { step: "t", point: 3, to: { x: 4_500, y: 0 } }, /The step t has 2 points\./],
    ["delete-steps", { steps: ["t"] }, { steps: ["t9"] }, /The plan has no step t9\./],
    ["set-level", { x: 1_000, y: 1_000, height: -300 }, { x: 1_000, y: 1_000, height: 2_500 }, /Room at \+250 cm would reach the ceiling\./],
  ])("%s, accepted and refused, and taken back", async (name, possible, impossible, reason) => {
    const { through } = await connected();
    for (const input of [possible, impossible]) {
      const outcome = new Session(homeWith([withStep(rectangle, "t", [[4_000, 0], [4_000, 8_000]], TOP, BOTTOM)])).run({ commands: [{ name, input }], origin: { kind: "user" } });
      const isPossible = input === possible;
      expect(outcome.status).toBe(isPossible ? "accepted" : "refused");
      const floors = [{ floor: "s1", created: [], removed: [], ...(name === "add-step" && { raised: [{ step: "t2", x: 8_500, y: 4_000 }] }) }];
      const result = outcome.status === "refused" ? { status: "refused", command: 0, name, refusal: outcome.refusal } : { status: "changed", version: "a-1.5", floors, warnings: [] };
      const { request, text, failed } = await through(name, { ...input, version: seen }, result as Result);
      expect(request).toMatchObject({ commands: [{ name, input }] });
      expect(failed).toBe(!isPossible);
      if (isPossible) expect(JSON.parse(text)).toEqual({ version: "a-1.5", floors, warnings: [] });
      else expect(text).toMatch(reason);
    }
    expect(await through("undo-change", { version: "a-1.5" }, { status: "undone", version: "a-1.6", label: name })).toMatchObject({ failed: false });
    expect(await through(name, { ...possible, version: seen }, { status: "look-only" })).toMatchObject({ failed: true, text: expect.stringContaining("only lets you look") as string });
  });

  test("a refusal says on which floor its cause is, or that it is the floor", async () => {
    const { through } = await connected();
    const why = async (refusal: { code: string; message: string; [more: string]: unknown }) =>
      (await through("move-wall", { floor: "s2", version: seen }, { status: "refused", command: 0, name: "move-wall", refusal })).text;
    expect(await why({ code: "impossible", message: "Locked wall.", reason: "locked", wall: "w1", floor: "s2" })).toContain("Locked wall. The cause is wall w1 on floor s2.\n");
    expect(await why({ code: "impossible", message: "No space for the door.", reason: "no-space-door", wall: "w2", opening: "o1", floor: "s2" })).toContain("The cause is opening o1 in wall w2 on floor s2.\n");
    expect(await why({ code: "impossible", message: "There is a step here.", reason: "step-in-the-way", step: "t1", wall: "w2", floor: "s2" })).toContain("The cause is step t1 at wall w2 on floor s2.\n");
    expect(await why({ code: "impossible", message: "A home needs at least one floor.", reason: "last-floor", floor: "s2" })).toContain("at least one floor. The cause is floor s2.\n");
  });

  test("one floor can be read, and the one that is shown is passed on", async () => {
    const { through } = await connected();
    const { request, text } = await through("describe-plan", { floor: "s2" }, { ...plan, shown: "s2" } as Result);
    expect(request).toEqual({ type: "request", id: expect.any(Number) as number, action: "read", floor: "s2" });
    expect(JSON.parse(text)).toMatchObject({ shown: "s2", version: "a-1.0" });
    expect((await through("describe-plan", {}, plan)).request).toEqual({ type: "request", id: expect.any(Number) as number, action: "read" });
  });

  test("warnings are passed on, when changing and when trying", async () => {
    const { through } = await connected();
    const warnings = [{ floor: "s1", piece: "f2", opening: "o4", message: "The base cabinet is 90 cm high, the window starts at 70 cm" }];
    const changed = await through("set-piece", { piece: "f2", height: 900, version: seen }, { status: "changed", version: "a-1.5", floors: [], warnings });
    expect(changed.failed).toBe(false);
    expect(JSON.parse(changed.text)).toEqual({ version: "a-1.5", floors: [], warnings });
    const commands = [{ name: "set-piece", input: { piece: "f2", height: 900 } }];
    const tried = await through("try-change", { version: seen, commands }, { status: "tried", floors: [], warnings, plan: {} });
    expect(JSON.parse(tried.text)).toMatchObject({ warnings });
  });

  test.each<[Result["status"], RegExp]>([
    ["look-only", /only lets you look.*Assistant panel/],
    ["lock-apart", /change of their own/],
    ["outdated", /changed since you read it.*describe-plan/],
    ["busy", /middle of something.*Nothing was changed.*Try again/],
  ])("%s is explained in one sentence, with what to do", async (status, words) => {
    const { through } = await connected();
    const { text, failed } = await through("name-room", { x: 1, y: 1, name: "Bath", version: seen }, { status } as Result);
    expect(failed).toBe(true);
    expect(text).toMatch(words);
  });

  test("inputs are checked by Archi, which says what it expected, and not twice", async () => {
    const { through } = await connected();
    const { request } = await through("move-wall", { wall: 7, version: seen }, { status: "outdated" });
    expect(request).toMatchObject({ commands: [{ name: "move-wall", input: { wall: 7 } }] });
  });

  test("without a version, or with nothing or too much to do, the page isn't asked", async () => {
    const { ask, page } = await connected();
    const command = { name: "add-wall", input: wall };
    const answers = [
      await ask("add-wall", wall),
      await ask("add-wall", { ...wall, version: 4 }),
      await ask("change-plan", { version: seen, label: "Nothing", commands: [] }),
      await ask("change-plan", { version: seen, label: "Too many", commands: Array.from({ length: 201 }, () => command) }),
      await ask("change-plan", { version: seen, label: "Unknown", commands: [{ name: "save", input: {} }] }),
      await ask("change-plan", { version: seen, commands: [command] }),
      await ask("name-room", { x: 1, y: 1, name: "x".repeat(largestMessage), version: seen }),
    ];
    for (const { failed } of answers) expect(failed).toBe(true);
    expect(answers[0]?.text).toMatch(/version.*describe-plan/);
    expect(answers.at(-1)?.text).toContain("too large");
    expect(page.heard).toEqual([]);
    expect(page.isClosed).toBe(false);
  });

  test("when Archi doesn't answer, the change may still have been made", async () => {
    const { ask } = await connected();
    expect(await ask("start-plan", { shape: "blank", version: seen })).toEqual({ failed: true, text: expect.stringMatching(/didn't answer.*may.*describe-plan/) as string });
  });

  test("without a connection, nothing can be changed", async () => {
    const { ask } = await start();
    for (const [name, input] of [["start-plan", { shape: "blank" }], ["change-plan", { label: "A", commands: [{ name: "start-plan", input: { shape: "blank" } }] }], ["try-change", { commands: [{ name: "start-plan", input: { shape: "blank" } }] }], ["undo-change", {}]] as const) {
      expect(await ask(name, { ...input, version: seen })).toEqual({ failed: true, text: expect.stringContaining("No Archi plan is connected") as string });
    }
  });
});
