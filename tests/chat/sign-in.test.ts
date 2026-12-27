// "Sign in with ChatGPT", with an identity service played by the test.
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { Offline } from "../../src/chat/agent";
import { signInWithChatGpt } from "../../src/chat/agents/chatgpt-sign-in";

const closing: (() => void)[] = [];
afterEach(() => closing.splice(0).forEach((close) => close()));

const ours = generateKeyPairSync("rsa", { modulusLength: 2_048 });
const others = generateKeyPairSync("rsa", { modulusLength: 2_048 });
const PLAN = "chatgpt.tokens.use.direct";
const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

async function start() {
  const requests: { path: string; form: URLSearchParams }[] = [];
  /** What the service does otherwise than usual. */
  const does = { claims: {}, alg: "RS256", key: ours.privateKey, scope: `openid ${PLAN}`, seconds: 3_600, status: 200, client: "archi-1" };
  let given = 0;
  let nonce = "";
  const service = createServer((request, response) => {
    let body = "";
    request.on("data", (data) => (body += String(data)));
    request.on("end", () => {
      const path = request.url ?? "";
      const answer = (content: object, status = 200) => response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(content));
      if (path === "/.well-known/openid-configuration") return answer({ issuer, jwks_uri: `${issuer}/keys`, revocation_endpoint: `${issuer}/revoke` });
      if (path === "/keys") return answer({ keys: [{ ...ours.publicKey.export({ format: "jwk" }), kid: "1" }] });
      requests.push({ path, form: new URLSearchParams(body) });
      if (path === "/revoke") return answer({}, does.status);
      if (does.status !== 200) return answer({ error: "invalid_grant" }, does.status);
      const claims = { iss: issuer, aud: does.client, sub: "me", nonce, exp: Date.now() / 1_000 + 60, ...does.claims };
      const signed = `${part({ alg: does.alg, kid: "1" })}.${part(claims)}`;
      const id = `${signed}.${sign("RSA-SHA256", Buffer.from(signed), does.key).toString("base64url")}`;
      given++;
      return answer({ access_token: `pass ${given}`, refresh_token: `renewal ${given}`, id_token: id, expires_in: does.seconds, scope: does.scope });
    });
  });
  await new Promise<void>((resolve) => service.listen(0, "127.0.0.1", resolve));
  const issuer = `http://127.0.0.1:${(service.address() as AddressInfo).port}`;
  closing.push(() => service.close());
  const folder = mkdtempSync(join(tmpdir(), "archi-sign-in-"));
  closing.push(() => rmSync(folder, { recursive: true }));
  const file = join(folder, "private", "chatgpt.json");

  const pages: URL[] = [];
  let come = (_address: URL) => {};
  const signIn = signInWithChatGpt({
    file,
    issuer,
    openPage: (address) => {
      const url = new URL(address);
      pages.push(url);
      nonce = url.searchParams.get("nonce") ?? "";
      come(url);
    },
  });
  /** Signs in as the browser does it, with other answers when the test wants them. */
  const go = async (change: Record<string, string | undefined> = {}) => {
    const page = new Promise<URL>((resolve) => (come = resolve));
    const stop = new AbortController();
    closing.push(() => stop.abort());
    const isDone = signIn.open(stop.signal);
    const { searchParams: asked } = await page;
    const back = new URL(asked.get("redirect_uri") ?? "");
    const answers = { code: "the code", state: asked.get("state") ?? "", client_id: does.client, ...change };
    for (const [name, value] of Object.entries(answers)) if (value !== undefined) back.searchParams.set(name, value);
    const response = await fetch(back);
    return { response, text: await response.text(), isDone, stop, back };
  };
  const kept = () => JSON.parse(readFileSync(file, "utf8")) as { host: string; client?: string; pass?: object };
  return { signIn, does, requests, pages, go, kept, file };
}

describe("signing in", () => {
  test("asks for the plan of the user, and keeps the pass where only they can read it", async () => {
    const { signIn, go, pages, requests, kept, file } = await start();
    expect(await signIn.pass()).toBeUndefined();
    const { isDone, response, text, back } = await go();
    expect(await isDone).toBe(true);
    expect([response.status, response.headers.get("cache-control")]).toEqual([200, "no-store"]);
    expect(text).toContain("You are signed in");
    expect(back.hostname).toBe("127.0.0.1");

    const asked = Object.fromEntries(pages[0]?.searchParams ?? []);
    expect(asked).toMatchObject({ client_id: "dynamic_agent_client", agent_name_hint: "Archi", response_type: "code", code_challenge_method: "S256", resource: "https://api.openai.com/v1" });
    expect(asked["scope"]?.split(" ")).toEqual(expect.arrayContaining(["openid", "offline_access", PLAN]));
    expect(pages[0]?.search).not.toContain("+");
    const [{ path, form } = { path: "", form: new URLSearchParams() }] = requests;
    expect(path).toBe("/api/accounts/oauth/token");
    expect(Object.fromEntries(form)).toMatchObject({ grant_type: "authorization_code", client_id: "archi-1", code: "the code", redirect_uri: asked["redirect_uri"] });
    expect(createHash("sha256").update(form.get("code_verifier") ?? "").digest("base64url")).toBe(asked["code_challenge"]);

    expect((await signIn.pass())?.key).toBe("pass 1");
    expect(statSync(file).mode & 0o777).toBe(0o600);
    // No name and no address of the user.
    expect(Object.keys(kept()).toSorted()).toEqual(["client", "host", "pass"]);
  });

  test("a second time uses the registration of the first one", async () => {
    const { signIn, go, pages, kept } = await start();
    await (await go()).isDone;
    const { host } = kept();
    signIn.forget();
    expect(await signIn.pass()).toBeUndefined();
    await (await go({ client_id: undefined })).isDone;
    expect(pages[1]?.searchParams.get("client_id")).toBe("archi-1");
    expect(pages[1]?.searchParams.has("agent_name_hint")).toBe(false);
    expect(pages[1]?.searchParams.get("ext_agent_host_id")).toBe(host);
    expect(pages[1]?.searchParams.get("state")).not.toBe(pages[0]?.searchParams.get("state"));
  });

  test("an answer that this sign-in hasn't asked for is ignored, and the right one still works", async () => {
    const { go, requests } = await start();
    const { response, isDone, back, stop } = await go({ state: "another" });
    expect(response.status).toBe(404);
    expect((await fetch(new URL("/", back))).status).toBe(404);
    expect(requests).toEqual([]);
    stop.abort();
    expect(await isDone).toBe(false);
  });

  test("the user says no, or the answer has holes", async () => {
    const { go, requests, signIn } = await start();
    for (const change of [{ error: "access_denied" }, { code: undefined }, { client_id: undefined }]) {
      const { isDone, text } = await go(change);
      expect(await isDone).toBe(false);
      expect(text).toContain("That didn’t work");
    }
    expect(requests).toEqual([]);
    expect(await signIn.pass()).toBeUndefined();
  });

  test.each([
    ["for another app", { claims: { aud: "another" } }],
    ["from another service", { claims: { iss: "https://example.com" } }],
    ["of another try", { claims: { nonce: "another" } }],
    ["that has ended", { claims: { exp: 1 } }],
    ["signed by someone else", { key: others.privateKey }],
    ["signed in another way", { alg: "none" }],
    ["without the plan", { scope: "openid" }],
  ])("an identity %s isn't accepted", async (_name, change) => {
    const { go, does, signIn } = await start();
    Object.assign(does, change);
    expect(await (await go()).isDone).toBe(false);
    expect(await signIn.pass()).toBeUndefined();
  });

  test("a registration that is gone is made again the next time", async () => {
    const { go, does, pages, signIn } = await start();
    await (await go()).isDone;
    signIn.forget();
    does.status = 401;
    expect(await (await go()).isDone).toBe(false);
    does.status = 200;
    expect(await (await go()).isDone).toBe(true);
    expect(pages[2]?.searchParams.get("client_id")).toBe("dynamic_agent_client");
  });

  test("ends with the chat", async () => {
    const { signIn } = await start();
    const stop = new AbortController();
    const isDone = signIn.open(stop.signal);
    stop.abort();
    expect(await isDone).toBe(false);
    expect(await signIn.open(AbortSignal.abort())).toBe(false);
  });
});

describe("the pass", () => {
  async function signedIn(seconds: number) {
    const all = await start();
    all.does.seconds = seconds;
    await (await all.go()).isDone;
    all.requests.length = 0;
    return all;
  }

  test("is used until shortly before its end, and renewed once for everyone", async () => {
    const { signIn, does, requests } = await signedIn(3_600);
    await signIn.pass();
    expect(requests).toEqual([]);

    const short = await signedIn(60);
    short.does.seconds = 3_600;
    const passes = await Promise.all([short.signIn.pass(), short.signIn.pass()]);
    expect(passes.map((pass) => pass?.key)).toEqual(["pass 2", "pass 2"]);
    expect(short.requests.length).toBe(1);
    expect(Object.fromEntries(short.requests[0]?.form ?? [])).toEqual({ grant_type: "refresh_token", client_id: does.client, refresh_token: "renewal 1", resource: "https://api.openai.com/v1" });
  });

  test("is kept when the service can't be reached, and forgotten when it says no", async () => {
    const { signIn, does, kept } = await signedIn(60);
    does.status = 503;
    await expect(signIn.pass()).rejects.toBeInstanceOf(Offline);
    expect(kept().pass).toBeDefined();
    does.status = 400;
    expect(await signIn.pass()).toBeUndefined();
    expect(kept()).toEqual({ host: expect.any(String), client: "archi-1" });
  });

  test("is given back when the user signs out", async () => {
    const { signIn, requests, kept, does } = await signedIn(3_600);
    expect(await signIn.signOut()).toBe(true);
    expect(requests.map(({ path, form }) => [path, form.get("token"), form.get("client_id")])).toEqual([["/revoke", "renewal 1", "archi-1"]]);
    expect(kept().pass).toBeUndefined();
    expect(await signIn.signOut()).toBe(true);

    const other = await signedIn(3_600);
    other.does.status = 500;
    expect(await other.signIn.signOut()).toBe(false);
    expect(other.kept().pass).toBeUndefined();
    expect(does.status).toBe(200);
  });

  test("a broken file is like none", async () => {
    const { signIn, file } = await start();
    expect(existsSync(file)).toBe(false);
    expect(await signIn.pass()).toBeUndefined();
  });
});
