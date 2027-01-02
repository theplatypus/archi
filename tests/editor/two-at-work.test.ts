// SC-004 and SC-005: a user and an assistant change the same plan in turn, at random. Nothing is lost, nothing is applied
// to a plan its author hadn't seen, every undo gives the exact plan, and nothing gets locked unasked.
import * as fc from "fast-check";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Result } from "../../src/bridge/messages";
import { type Call, type Home, type Plan, Session, call, cornerOf, coveringsIn, findFloor, floorName, floorsChanged, levelAt, nearestFloor, samePlan, tooTallIn } from "../../src/core";
import { USUAL_FLOOR } from "../../src/core/home/home";
import { problemIn } from "../../src/core/plan/rules";
import { Editor, isGesture, shownPlan } from "../../src/editor/store";
import { anyAction, anyHomeAction, plans } from "../core/random-actions";
import { FakeLink } from "./fake-link";
import { OneFloor, homeWith } from "../core/build";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** Fast enough to ask after every change. */
function must(isTrue: boolean, what: string, ...details: unknown[]) {
  if (!isTrue) throw new Error(`${what}: ${JSON.stringify(details)}`);
}

const seen = { changes: 0, byUser: 0, byAssistant: 0, outdated: 0, refused: 0, undone: 0, notYours: 0, waited: 0, busy: 0, dragged: 0, pieces: 0, typed: 0, closed: 0, warned: 0, tried: 0 };

const locked = (plan: Plan) => new Set([...plan.walls.values()].flatMap(({ id, locked: isLocked }) => (isLocked ? [id] : [])));

/** What is covered, and what is too tall for the usual ceiling. */
const warnedIn = (plan: Plan) => [...coveringsIn(plan), ...tooTallIn({ plan, ceiling: USUAL_FLOOR.ceiling })];

class TwoAtWork {
  readonly link = new FakeLink();
  readonly editor: Editor;
  /** What is expected to be in the history, oldest first. */
  readonly steps: { readonly before: Plan; readonly after: Plan; readonly by: "user" | "agent" }[] = [];
  /** What the assistant knows. */
  known: { readonly plan: Plan; readonly version: string };
  #sent = 0;

  constructor(plan: Plan) {
    this.editor = new Editor(new OneFloor(plan), undefined, undefined, this.link);
    this.editor.openAssistant();
    this.editor.connectApp();
    this.link.last.on.proved("Claude");
    this.editor.assistant.approve();
    this.known = this.read();
  }

  get plan(): Plan {
    return this.editor.getState().plan;
  }

  read() {
    const answer = this.ask({ action: "read" })();
    if (answer?.status !== "read") throw new Error("Reading is always answered at once");
    return { plan: this.plan, version: answer.version };
  }

  /** Gives a way to look at the answer, which may come later. */
  ask(request: Parameters<FakeLink["ask"]>[0]): () => Result | undefined {
    const id = ++this.#sent;
    this.link.ask(request);
    return () => this.link.answerTo(id);
  }

  /** Writes down what someone has just done to the plan. */
  note(before: Plan, by: "user" | "agent", names: readonly string[]) {
    const after = this.plan;
    if (after === before) return;
    this.steps.push({ before, after, by });
    seen.changes += 1;
    seen[by === "user" ? "byUser" : "byAssistant"] += 1;
    must(problemIn(after) === undefined, "The plan stays possible", names);
    if (names.includes("set-locked")) return;
    const was = names.includes("start-plan") ? new Set<string>() : locked(before);
    must([...locked(after)].every((id) => was.has(id)), "Nothing gets locked unasked", names);
  }

  /** Nothing is lost: the history holds exactly what was done, in order, with its author. */
  check() {
    const { done } = this.editor.session.history;
    must(done.length === this.steps.length, "Every change is one step", done.length, this.steps.length);
    const [step, last] = [done.at(-1), this.steps.at(-1)];
    must(step?.origin.kind === last?.by, "The step names its author", step?.label);
    must(this.plan === (last?.after ?? this.plan), "The plan is the one of the last step");
    must(this.editor.getState().plan === this.plan, "The screen shows the plan of the session");
  }

  /** After an answer to the assistant about a change it sent when it knew `known`. `before` is the plan until then. */
  settle(answer: Result | undefined, before: Plan, known: { plan: Plan; version: string }, commands: readonly Call[]) {
    if (answer?.status === "changed") {
      must(before === known.plan, "Applied only to the plan the assistant had seen");
      const pairs = (all: readonly { piece?: string | undefined; opening?: string | undefined }[]) => all.map(({ piece, opening }) => `${piece} ${opening}`);
      const [was, now, told] = [pairs(warnedIn(before)), pairs(warnedIn(this.plan)), pairs(answer.warnings)];
      must(told.every((pair) => now.includes(pair)), "Warned only of what is so", answer);
      must(now.every((pair) => was.includes(pair) || told.includes(pair)), "Warned of all that is new", answer);
      seen.warned += told.length;
      this.note(before, "agent", commands.map(({ name }) => name));
      this.known = { plan: this.plan, version: answer.version };
      return;
    }
    must(this.plan === before, "Without its answer, nothing changes", answer);
    if (answer?.status === "outdated") {
      must(before !== known.plan || this.known.version !== this.read().version, "Outdated only when it is");
      seen.outdated += 1;
    } else if (answer?.status === "busy") seen.busy += 1;
    else {
      must(answer?.status === "refused" || answer?.status === "lock-apart", "Refused with a reason", answer);
      seen.refused += 1;
    }
  }
}

type Turn = (at: TwoAtWork) => Promise<void> | void;
/** Nothing for undo and redo, which only the user does here. */
function callFor(action: "undo" | "redo" | ((plan: Plan) => Call), plan: Plan): Call | undefined {
  return typeof action === "string" ? undefined : action(plan);
}

const userChanges: fc.Arbitrary<Turn> = anyAction.map((action) => (at) => {
  const { plan, editor } = at;
  const command = callFor(action, plan);
  if (command) {
    editor.session.run({ commands: [command], origin: { kind: "user" } });
    at.note(plan, "user", [command.name]);
    return;
  }
  // One undo takes back exactly the last step, whoever made it. Redo brings it back.
  const last = at.steps.at(-1);
  editor.undo();
  must(at.plan === (last?.before ?? plan), "One undo gives the exact plan before");
  if (last) seen.undone += 1;
  if (action === "undo") at.steps.pop();
  else {
    if (last) editor.redo();
    must(at.plan === plan, "Redo gives the exact plan after");
  }
});

const assistantChanges: fc.Arbitrary<Turn> = fc
  .record({ actions: fc.array(anyAction, { minLength: 1, maxLength: 3 }), readsFirst: fc.nat({ max: 3 }).map((n) => n > 0), isTry: fc.nat({ max: 9 }).map((n) => n === 0) })
  .map(({ actions, readsFirst, isTry }) => (at) => {
    if (readsFirst) at.known = at.read();
    const { known, plan } = at;
    const commands = actions.flatMap((action) => callFor(action, known.plan) ?? []);
    if (commands.length === 0) return;
    const answer = at.ask({ action: isTry ? "try" : "change", version: known.version, commands })();
    if (isTry) {
      must(at.plan === plan, "Trying changes nothing");
      seen.tried += 1;
    } else at.settle(answer, plan, known, commands);
  });

const assistantUndoes: fc.Arbitrary<Turn> = fc.constant((at) => {
  at.known = at.read();
  const { plan } = at;
  const last = at.steps.at(-1);
  const answer = at.ask({ action: "undo", version: at.known.version })();
  if (last?.by === "agent") {
    must(answer?.status === "undone" && at.plan === last.before, "The assistant takes back exactly its own step", answer);
    at.steps.pop();
    seen.undone += 1;
  } else {
    must(answer?.status === "nothing-to-undo" && at.plan === plan, "Never a step of the user", answer);
    seen.notYours += 1;
  }
});

const duringDrag: fc.Arbitrary<Turn> = fc
  .record({
    pick: fc.nat(),
    grip: fc.constantFrom("piece", "turn", "left-side", "front-side"),
    x: fc.integer({ min: -2_000, max: 2_000 }),
    y: fc.integer({ min: -2_000, max: 2_000 }),
    action: anyAction,
    isDropped: fc.boolean(),
    isLong: fc.nat({ max: 5 }).map((n) => n === 0),
  })
  .map(({ pick, grip, x, y, action, isDropped, isLong }) => async (at) => {
    const { editor, plan } = at;
    const pieces = [...plan.pieces.values()];
    // A piece each other time, when there is one.
    const piece = pick % 2 === 0 ? pieces[(pick / 2) % (pieces.length || 1)] : undefined;
    const wall = [...plan.walls.values()][pick % (plan.walls.size || 1)];
    at.known = at.read();
    const { known } = at;
    const command = callFor(action, plan);
    if (!command || !(piece ?? wall)) return;
    const start = piece ?? cornerOf(plan, wall?.start ?? "");
    editor.grab(piece ? { kind: grip, id: piece.id } : { kind: "wall", id: wall?.id ?? "" }, start);
    if (piece) seen.pieces += 1;
    editor.dragTo({ x: start.x + x, y: start.y + y });
    must(isGesture(editor.getState().mode), "A wall or a piece is held");
    seen.dragged += 1;
    const held = editor.getState().mode;
    const answer = at.ask({ action: "change", version: known.version, commands: [command] });
    if (isLong) await vi.advanceTimersByTimeAsync(10_001);
    must(editor.getState().mode === held && at.plan === plan, "The drag isn't disturbed");
    must(isLong ? answer()?.status === "busy" : answer() === undefined, "The change waits, for 10 seconds at most", answer());
    const shown = shownPlan(editor.getState());
    if (isDropped) {
      editor.drop();
      must(samePlan(at.plan, shown), "What the user drops isn't lost");
    } else editor.escape();
    at.note(plan, "user", ["move-wall"]);
    // The change that waited comes now, unless the drop has changed the plan.
    const dropped = at.plan;
    await Promise.resolve();
    await Promise.resolve();
    seen.waited += 1;
    at.settle(answer(), dropped, known, [command]);
  });

const whileTyping: fc.Arbitrary<Turn> = fc
  .record({ pick: fc.nat(), what: fc.constantFrom("width", "back", "height", "name", "angle"), text: fc.constantFrom("80", "150", "250", "", "45"), action: anyAction, isDeleted: fc.nat({ max: 4 }).map((n) => n === 0), isApplied: fc.boolean() })
  .map(({ pick, what, text, action, isDeleted, isApplied }) => (at) => {
    const { editor, plan } = at;
    const wanted = [...plan.pieces.values()][pick % (plan.pieces.size || 1)];
    if (!wanted) return;
    // One above it is selected instead.
    editor.escape();
    editor.selectPieceAt(wanted);
    const id = editor.getState().piece ?? "";
    if (what === "width" || what === "back") {
      editor.openPieceSize(what);
      editor.typePieceSize(text);
    } else editor.typePieceSetting(what as "height" | "name" | "angle", text);
    const { mode } = editor.getState();
    // Nothing is ahead of its back.
    if (mode.kind !== "piece-size" && mode.kind !== "piece-setting") return;
    seen.typed += 1;
    at.known = at.read();
    const { known } = at;
    const command = isDeleted ? call("delete-pieces", { pieces: [id] }) : callFor(action, plan);
    if (command) at.settle(at.ask({ action: "change", version: known.version, commands: [command] })(), plan, known, [command]);
    const now = editor.getState();
    if (now.mode.kind === "idle") {
      must(!at.plan.pieces.has(id) || what === "back", "What is typed is lost only with its piece", command, what);
      seen.closed += 1;
    } else {
      // What it is already counts as not typed, and follows the plan.
      const isSame = !mode.transaction && mode.reason === undefined;
      must(now.mode.kind === mode.kind && "text" in now.mode && (isSame || now.mode.text === text) && now.piece === id, "What is typed stays", command, now.mode);
    }
    const before = at.plan;
    if (isApplied) {
      const shown = shownPlan(now);
      if (what === "width" || what === "back") editor.applySize();
      else editor.applySetting();
      must(samePlan(at.plan, shown), "Applying gives what was shown");
    }
    editor.escape();
    at.note(before, "user", ["set-piece"]);
  });

const turns = fc.array(
  fc.oneof({ weight: 9, arbitrary: userChanges }, { weight: 11, arbitrary: assistantChanges }, { weight: 1, arbitrary: assistantUndoes }, { weight: 2, arbitrary: duringDrag }, { weight: 1, arbitrary: whileTyping }),
  { minLength: 20, maxLength: 80 },
);

test("in 10,000 changes by both, nothing is lost, unseen, inexact or locked unasked", { timeout: 60_000 }, async () => {
  await fc.assert(
    fc.asyncProperty(fc.constantFrom(...plans), turns, async (start, all) => {
      const at = new TwoAtWork(start);
      for (const turn of all) {
        await turn(at);
        at.check();
      }
      for (const { before } of at.steps.toReversed()) {
        at.editor.undo();
        must(at.plan === before, "Each undo gives the exact plan before");
      }
      must(at.plan === start, "Undoing everything gives the first plan");
      vi.clearAllTimers();
    }),
    { numRuns: 1_300 },
  );
  // Guards against a test that sees too little of something.
  expect(seen.changes).toBeGreaterThan(10_000);
  expect(Math.min(seen.byUser, seen.byAssistant)).toBeGreaterThan(3_000);
  for (const often of [seen.outdated, seen.refused, seen.undone, seen.waited, seen.dragged, seen.pieces, seen.typed]) expect(often).toBeGreaterThan(300);
  for (const now of [seen.busy, seen.notYours, seen.tried, seen.closed, seen.warned]) expect(now).toBeGreaterThan(50);
});

const some = { elsewhere: 0, here: 0, gone: 0, refused: 0, kept: 0, undone: 0, warned: 0 };
let raisedSides = 0;
const warnedOn = (home: Home) => home.floors.flatMap((floor) => [...coveringsIn(floor.plan), ...tooTallIn(floor)].map(({ piece, opening }: { piece?: string; opening?: string }) => `${floor.id} ${piece} ${opening}`));
const homes = fc.array(fc.constantFrom(...plans), { minLength: 2, maxLength: 4 }).map((all) => homeWith(all, { ground: "s2" }));
type OnFloors = fc.Arbitrary<{ readonly action: typeof anyHomeAction extends fc.Arbitrary<infer T> ? T : never; readonly by: "user" | "agent"; readonly show: number; readonly isTyping: boolean }>;
const onFloors: OnFloors = fc.record({ action: anyHomeAction, by: fc.constantFrom("user" as const, "agent" as const, "agent" as const), show: fc.nat(), isTyping: fc.boolean() });

test("on several floors, an assistant says what it changed where, and the user stays on their floor as long as it is there", { timeout: 30_000 }, async () => {
  await fc.assert(
    fc.property(homes, fc.array(onFloors, { minLength: 10, maxLength: 30 }), (start, turns) => {
      const link = new FakeLink();
      const editor = new Editor(new Session(start), undefined, undefined, link);
      editor.openAssistant();
      editor.connectApp();
      link.last.on.proved("Claude");
      editor.assistant.approve();
      for (const { action, by, show, isTyping } of turns) {
        const { session } = editor;
        const wanted = session.home.floors[show % session.home.floors.length];
        // Applies what was typed before.
        editor.showFloor(wanted?.id ?? "none");
        const before = session.home;
        const shown = editor.getState().floor;
        const [wall] = editor.getState().plan.walls.keys();
        if (isTyping && wall !== undefined) {
          editor.select([wall]);
          editor.typeThickness("21");
        }
        const held = editor.getState();
        const version = `${session.id}.${session.revision}`;
        if (typeof action === "string") {
          const last = session.history.done.at(-1);
          const answer = link.ask({ action: "undo", version });
          must(answer?.status === (last?.origin.kind === "agent" ? "undone" : "nothing-to-undo"), "Only its own step", answer);
          must(session.home === (answer?.status === "undone" ? last?.before : before), "Exactly the home before");
          if (answer?.status === "undone") some.undone += 1;
        } else {
          const on = "edit" in action ? before.floors[action.on % before.floors.length] : undefined;
          const command: Call = "edit" in action ? action.edit(on?.plan ?? held.plan) : action.floors(before);
          const full = on ? { name: command.name, input: { ...(command.input as object), floor: on.id } } : command;
          if (by === "user") {
            editor.escape();
            session.run({ commands: [full], origin: { kind: "user" } });
            continue;
          }
          const answer = link.ask({ action: "change", version, commands: [full] });
          if (answer?.status !== "changed") {
            must(answer?.status === "refused" && session.home === before, "Refused, and nothing has changed", answer);
            some.refused += 1;
            continue;
          }
          const changed = floorsChanged(before, session.home);
          must(answer.floors.map(({ floor }) => floor).join() === changed.join(), "Says which floors changed", answer, changed);
          for (const { floor, isNew = false, isGone = false } of answer.floors) {
            must(isNew === !findFloor(before, floor) && isGone === !findFloor(session.home, floor), "Says what is new and gone", answer);
          }
          for (const { floor, created, raised = [] } of answer.floors) {
            const plan = findFloor(session.home, floor)?.plan;
            must(raised.every(({ step, x, y }) => created.includes(step) && plan?.steps.has(step) && levelAt(plan, { x, y }) !== undefined), "Says where a new step raised a level", answer);
            raisedSides += raised.length;
          }
          const [was, now, told] = [warnedOn(before), warnedOn(session.home), answer.warnings.map(({ floor, piece, opening }) => `${floor} ${piece} ${opening}`)];
          must(told.every((one) => now.includes(one)) && now.every((one) => was.includes(one) || told.includes(one)), "Warns of all that is new, and only of what is so", answer);
          some.warned += told.length;
        }
        const state = editor.getState();
        must(state.home === session.home, "The screen has the home of the session");
        must(state.floor === nearestFloor(before, session.home, shown), "The user stays, or goes to the nearest floor", shown, state.floor);
        if (!findFloor(session.home, shown)) {
          some.gone += 1;
          must(state.mode.kind === "idle", "Nothing is typed on a floor that is gone", state.mode);
          must(state.news?.message.endsWith(`is gone, this is ${floorName(session.home, state.floor)}`) ?? false, "Says so", state.news);
        } else if (session.home !== before && floorsChanged(before, session.home).includes(shown)) some.here += 1;
        else if (session.home !== before) {
          some.elsewhere += 1;
          must(state.mode === held.mode && state.plan === held.plan && state.selection.join() === held.selection.join(), "Nothing changes for the user");
          must(state.news?.walls.length === 0 && state.news.steps.length === 0 && state.news.levels.length === 0 && / on /.test(state.news.message), "Says where", state.news);
          if (held.mode.kind === "thickness") some.kept += 1;
        }
      }
      vi.clearAllTimers();
    }),
    { numRuns: 300 },
  );
  expect(raisedSides).toBeGreaterThan(10);
  for (const often of Object.values(some)) expect(often, JSON.stringify(some)).toBeGreaterThan(50);
});
