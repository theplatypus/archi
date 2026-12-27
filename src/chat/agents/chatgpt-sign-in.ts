// "Sign in with ChatGPT": the user signs in on OpenAI's page, and Archi Chat gets a pass for their plan. It is kept in a file that
// only the user can read. See https://developers.openai.com/siwc/token-sharing-open-source/sign-in.
import { createHash, createPublicKey, randomBytes, randomUUID, verify } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { z } from "zod";
import { Offline } from "../agent";
import { readPrivate, writePrivate } from "../private-file";

export interface SignIn {
  /** True when the user has signed in and allows Archi to use their plan. */
  readonly open: (signal: AbortSignal) => Promise<boolean>;
  /** Renewed when it is needed. Nothing when the user has to sign in. Throws `Offline`. */
  readonly pass: () => Promise<{ readonly key: string; readonly goodUntil: number } | undefined>;
  /** The service doesn't accept the pass any more. */
  readonly forget: () => void;
  /** Tells OpenAI too. False when it couldn't be told. */
  readonly signOut: () => Promise<boolean>;
}

export interface SignInSettings {
  readonly file: string;
  readonly openPage: (address: string) => void;
  /** Where the identity service of OpenAI is. */
  readonly issuer?: string;
}

const RESOURCE = "https://api.openai.com/v1";
const PLAN = "chatgpt.tokens.use.direct";
const SCOPES = `openid profile email offline_access resource.invoke ${PLAN}`;
/** Milliseconds. A pass that ends sooner is renewed before a request, which may take a while. */
const MARGIN = 10 * 60_000;
/** Milliseconds for signing in. */
const PATIENCE = 10 * 60_000;

const kept = z.strictObject({
  /** Tells this computer apart from the user's others. Not a secret. */
  host: z.string(),
  /** Archi's registration for this account. Stays after signing out. */
  client: z.string().optional(),
  pass: z.strictObject({ key: z.string(), renewal: z.string(), until: z.number() }).optional(),
});
type Kept = z.infer<typeof kept>;

const tokens = z.looseObject({ access_token: z.string(), refresh_token: z.string().optional(), id_token: z.string().optional(), expires_in: z.number(), scope: z.string().optional() });
const service = z.looseObject({ issuer: z.string(), jwks_uri: z.string(), revocation_endpoint: z.string() });
const header = z.looseObject({ alg: z.literal("RS256"), kid: z.string() });
const identity = z.looseObject({ iss: z.string(), aud: z.union([z.string(), z.array(z.string())]), exp: z.number(), nonce: z.string() });
const keySet = z.looseObject({ keys: z.array(z.looseObject({ kid: z.string().optional() })) });

/** One try to sign in. Its secrets are never used twice. */
interface Attempt {
  readonly state: string;
  readonly nonce: string;
  readonly verifier: string;
  readonly back: string;
  readonly client: string | undefined;
}

export function signInWithChatGpt({ file, openPage, issuer = "https://auth.openai.com" }: SignInSettings): SignIn {
  const read = (): Kept => readPrivate(file, kept) ?? { host: `urn:uuid:${randomUUID()}` };
  const write = (content: Kept) => writePrivate(file, content);
  const forget = () => {
    const { pass: _, ...rest } = read();
    write(rest);
  };
  let renewing: Promise<void> | undefined;

  const tokenAddress = `${issuer}/api/accounts/oauth/token`;
  const about = async () => service.parse(await (await call(`${issuer}/.well-known/openid-configuration`)).json());

  function addressFor({ state, nonce, verifier, back, client }: Attempt): string {
    const address = new URL(`${issuer}/api/accounts/authorize`);
    const { host } = read();
    // Kept from now on, whatever comes of this try.
    write({ ...read(), host });
    const parameters = {
      client_id: client ?? "dynamic_agent_client",
      ...(client === undefined && { agent_name_hint: "Archi" }),
      ext_agent_host_id: host,
      response_type: "code",
      redirect_uri: back,
      scope: SCOPES,
      resource: RESOURCE,
      state,
      nonce,
      code_challenge_method: "S256",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    };
    // OpenAI's page doesn't take a plus for a space.
    address.search = new URLSearchParams(parameters).toString().replaceAll("+", "%20");
    return address.href;
  }

  /** What the browser brings back. Throws when it isn't right. */
  async function finish(answer: URLSearchParams, { nonce, verifier, back, client: known }: Attempt): Promise<void> {
    if (answer.has("error")) throw new Error("OpenAI says no");
    const client = answer.get("client_id") ?? known;
    const code = answer.get("code");
    if (client === undefined || code === null || (known !== undefined && client !== known)) throw new Error("Something is missing in the answer");
    const response = await call(tokenAddress, { grant_type: "authorization_code", client_id: client, code, code_verifier: verifier, redirect_uri: back, resource: RESOURCE });
    if (!response.ok) {
      // The user may have removed Archi in ChatGPT. The next try then registers it again.
      const { client: _, ...rest } = read();
      write(rest);
      throw new Error(`No pass: ${response.status}`);
    }
    const { access_token: key, refresh_token: renewal, id_token: id, expires_in: seconds, scope = "" } = tokens.parse(await response.json());
    await check(id ?? "", client, nonce);
    if (renewal === undefined || !scope.split(" ").includes(PLAN)) throw new Error("The plan may not be used");
    write({ ...read(), client, pass: { key, renewal, until: Date.now() + seconds * 1_000 } });
  }

  /** Whether OpenAI has signed this identity, for Archi and for this try. */
  async function check(token: string, client: string, nonce: string): Promise<void> {
    const [head = "", body = "", signature = ""] = token.split(".");
    const { kid } = header.parse(decode(head));
    const claims = identity.parse(decode(body));
    const { issuer: expected, jwks_uri: address } = await about();
    const { keys } = keySet.parse(await (await call(address)).json());
    const key = keys.find((one) => one.kid === kid);
    const isSigned = key !== undefined && verify("RSA-SHA256", Buffer.from(`${head}.${body}`), createPublicKey({ key, format: "jwk" }), Buffer.from(signature, "base64url"));
    const isRight = claims.iss === expected && [claims.aud].flat().includes(client) && claims.nonce === nonce && claims.exp * 1_000 > Date.now();
    if (!isSigned || !isRight) throw new Error("The identity isn't right");
  }

  async function renew({ client = "", pass }: Kept): Promise<void> {
    const response = await call(tokenAddress, { grant_type: "refresh_token", client_id: client, refresh_token: pass?.renewal ?? "", resource: RESOURCE });
    // Something is wrong there, not with the pass.
    if (response.status >= 500 || response.status === 429) throw new Offline();
    if (!response.ok) return forget();
    const { access_token: key, refresh_token: renewal = pass?.renewal ?? "", expires_in: seconds } = tokens.parse(await response.json());
    write({ ...read(), pass: { key, renewal, until: Date.now() + seconds * 1_000 } });
  }

  return {
    forget,
    async pass() {
      const isGood = ({ pass }: Kept) => pass !== undefined && pass.until - MARGIN > Date.now();
      const now = read();
      if (now.pass && !isGood(now)) {
        // One at a time: each renewal ends the one before.
        renewing ??= renew(now).finally(() => (renewing = undefined));
        await renewing;
      }
      const { pass } = read();
      return pass && { key: pass.key, goodUntil: pass.until - MARGIN };
    },
    open: (signal) =>
      new Promise((resolve) => {
        const secret = () => randomBytes(32).toString("base64url");
        let attempt: Attempt | undefined;
        const server = createServer((request, response) => {
          const { pathname, searchParams } = new URL(request.url ?? "/", "http://127.0.0.1");
          const say = (status: number, title: string, text: string) =>
            response
              .writeHead(status, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer", connection: "close" })
              .end(`<!doctype html><meta charset="utf-8"><title>Archi</title><body style="font:16px system-ui;max-width:480px;margin:80px auto;padding:0 20px"><h1>${title}</h1><p>${text}`);
          const given = attempt;
          if (pathname !== "/auth/callback" || !given || searchParams.get("state") !== given.state) return void response.writeHead(404, { connection: "close" }).end();
          // Used once.
          attempt = undefined;
          finish(searchParams, given).then(
            () => {
              say(200, "You are signed in", "You can close this page and go back to Archi.");
              end(true);
            },
            () => {
              say(400, "That didn’t work", "Close this page, go back to Archi and try again. Archi has to be allowed to use your ChatGPT plan.");
              end(false);
            },
          );
        });
        const end = (isDone: boolean) => {
          clearTimeout(timer);
          signal.removeEventListener("abort", giveUp);
          server.close();
          resolve(isDone);
        };
        const giveUp = () => {
          attempt = undefined;
          end(false);
          server.closeAllConnections();
        };
        const timer = setTimeout(giveUp, PATIENCE);
        if (signal.aborted) return giveUp();
        signal.addEventListener("abort", giveUp);
        server.once("error", giveUp);
        server.listen(0, "127.0.0.1", () => {
          const { port } = server.address() as AddressInfo;
          attempt = { state: secret(), nonce: secret(), verifier: secret(), back: `http://127.0.0.1:${port}/auth/callback`, client: read().client };
          openPage(addressFor(attempt));
        });
      }),
    async signOut() {
      const { client = "", pass } = read();
      if (!pass) return true;
      try {
        const { revocation_endpoint: address } = await about();
        return (await call(address, { token: pass.renewal, token_type_hint: "refresh_token", client_id: client })).ok;
      } catch {
        return false;
      } finally {
        forget();
      }
    },
  };
}

const decode = (part: string): unknown => JSON.parse(Buffer.from(part, "base64url").toString());

/** With a form, sends it. */
async function call(address: string, form?: Record<string, string>): Promise<Response> {
  try {
    return await fetch(address, { signal: AbortSignal.timeout(20_000), ...(form && { method: "POST", body: new URLSearchParams(form) }) });
  } catch {
    throw new Offline();
  }
}
