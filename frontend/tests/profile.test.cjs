const test = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript");
const { readFileSync } = require("node:fs");

function setup(status = 200) {
  const source = readFileSync(require.resolve("../profileApi.ts"), "utf8");
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  const helpers = {};
  const requests = [];
  const fetch = async (url, options) => {
    requests.push({ url, ...options });
    return Response.json({}, { status });
  };
  new Function("exports", "require", "fetch", js)(helpers, () => ({ api: "https://example.invalid" }), fetch);
  return { ...helpers, requests };
}

const saved = { name: "Alex", surname: "Morgan", email: "alex@example.com",
  contactNumber: "0123456789", address: "Test Road", testCard: "demo-visa" };

test("only changed editable values enter the patch", () => {
  const { changes } = setup();
  assert.deepEqual(changes(saved, { ...saved, role: "admin", id: 2, name: " Alex " }), {});
  assert.deepEqual(changes(saved, { ...saved, email: " NEW@example.com ", contactNumber: "+27 72 000 0001",
    address: "New Road", testCard: "demo-mastercard" }),
    { email: "new@example.com", contactNumber: "+27720000001", address: "New Road", testCard: "demo-mastercard" });
});

test("reject blank names, addresses, malformed emails and phone numbers", () => {
  const { changes } = setup();
  for (const bad of [{name:" "}, {surname:""}, {address:" "}, {email:"bad"}, {contactNumber:"123"}]) {
    assert.throws(() => changes(saved, { ...saved, ...bad }));
  }
});

test("GET and PATCH use the signed-in customer and only PATCH sends a body", async () => {
  const { request, requests } = setup();
  const signal = new AbortController().signal;
  await request("/auth/me", "demo", signal);
  await request("/auth/me", "demo", signal, { surname: "New" });
  assert.equal(requests[0].method, "GET");
  assert.equal(requests[0].body, undefined);
  assert.equal(requests[1].method, "PATCH");
  assert.equal(requests[1].headers.Authorization, "Bearer demo");
  assert.deepEqual(JSON.parse(requests[1].body), { surname: "New" });
});

test("rejected sessions and duplicate emails have distinct recovery paths", async () => {
  const expired = setup(401);
  const signal = new AbortController().signal;
  await assert.rejects(expired.request("/orders", "demo", signal), expired.SessionEnded);
  await assert.rejects(setup(409).request("/auth/me", "demo", signal, { email: saved.email }), /already registered/);
});
