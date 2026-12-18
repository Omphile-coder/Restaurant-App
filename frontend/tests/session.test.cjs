const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const ts = require("typescript");

// Compile just the session helper. Supply an isolated API and network for each test.
function setup(raw, status = 200) {
  const source = readFileSync(require.resolve("../session.ts"), "utf8");
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  const helpers = {};
  const requests = [];
  const fetch = async (url, options) => {
    requests.push({ url, options });
    return Response.json({ email: "current@example.com" }, { status });
  };
  const load = new Function("exports", "require", "fetch", js);
  load(helpers, name => {
    assert.equal(name, "./api");
    return { api: "https://example.invalid" };
  }, fetch);
  const vault = {
    read: async () => raw,
    write: async value => { raw = value; },
    clear: async () => { raw = null; }
  };
  const restore = () => helpers.restore(vault, new AbortController().signal);
  return { vault, restore, requests, remember: helpers.remember };
}

const ticket = { token: "test-token", expiresAt: Date.now() + 60000 };

test("restore verifies the token and uses the current email", async () => {
  const { vault, remember, restore, requests } = setup(null);
  await remember(vault, { ...ticket, email: "old@example.com", password: "never-save" });
  assert.deepEqual(JSON.parse(await vault.read()), ticket);
  assert.deepEqual(await restore(), { ...ticket, email: "current@example.com" });
  assert.equal(requests[0].url, "https://example.invalid/auth/me");
  assert.equal(requests[0].options.headers.Authorization, "Bearer test-token");
});

test("missing, malformed and expired tickets never reach the server", async () => {
  for (const value of [null, "{", "{}", JSON.stringify({ ...ticket, expiresAt: 1 })]) {
    const { vault, restore, requests } = setup(value);
    assert.equal(await restore(), null);
    assert.equal(await vault.read(), null);
    assert.equal(requests.length, 0);
  }
});

test("401 removes the rejected ticket", async () => {
  const { vault, restore } = setup(JSON.stringify(ticket), 401);
  assert.equal(await restore(), null);
  assert.equal(await vault.read(), null);
});

test("an outage keeps the ticket for retry without granting access", async () => {
  const { vault, restore } = setup(JSON.stringify(ticket), 503);
  await assert.rejects(restore(), /Cannot check/);
  assert.deepEqual(JSON.parse(await vault.read()), ticket);
});
