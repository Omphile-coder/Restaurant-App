const test = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript");
const { readFileSync } = require("node:fs");

function setup() {
  const requests = [];
  let raw = null;
  const guestVault = {
    read: async () => raw,
    write: async value => { raw = value; },
    clear: async () => { raw = null; }
  };
  const helpers = {};
  const fetch = async (url, options) => {
    requests.push({ url, ...options });
    if (url.endsWith("/guest")) return Response.json({ guestToken: "guest" });
    if (url.endsWith("/claim")) return new Response(null, { status: 204 });
    if (options.headers.Authorization === "Bearer expired") return new Response(null, { status: 401 });
    return Response.json({ totalCents: 22000 });
  };
  for (const file of ["customisation", "cartApi"]) {
    const source = readFileSync(require.resolve("../" + file + ".ts"), "utf8");
    const js = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
    }).outputText;
    new Function("exports", "require", "fetch", js)(helpers, () => ({ api: "https://example.invalid", guestVault }), fetch);
  }
  return { ...helpers, requests, guestVault };
}

const sides = { minimum: 1, maximum: 1, options: [{id: 1, extraCents: 0}, {id: 2, extraCents: 0}] };
const drinks = { minimum: 0, maximum: 1, options: [{id: 3, extraCents: 1500}] };
const selection = { itemId: 1, quantity: 2, optionIds: [2, 3, 4] };
const signal = new AbortController().signal;

test("default to free required choices and allow plain dishes", () => {
  const { defaults } = setup();
  assert.deepEqual(defaults([]), []);
  assert.deepEqual(defaults([sides, drinks]), [1]);
  assert.deepEqual(defaults([{ ...drinks, minimum: 1 }]), []);
});

test("change sides without losing drinks and remove optional choices", () => {
  const { toggle } = setup();
  assert.deepEqual(toggle(sides, [1, 3], 2), [3, 2]);
  assert.deepEqual(toggle(sides, [2], 2), [2]);
  assert.deepEqual(toggle(drinks, [2, 3], 3), [2]);
  assert.deepEqual(toggle(sides, [1], 99), [1]);
});

test("respect the maximum and allow deselection at the limit", () => {
  const { toggle } = setup();
  const extras = { minimum: 0, maximum: 2, options: [{id: 4}, {id: 5}, {id: 6}] };
  assert.deepEqual(toggle(extras, [4, 5], 6), [4, 5]);
  assert.deepEqual(toggle(extras, [4, 5], 4), [5]);
});

test("quote uses IDs and quantity without sending prices", async () => {
  const { quote, rand, requests } = setup();
  assert.equal(rand(await quote(selection, signal)), "R220.00");
  assert.deepEqual(JSON.parse(requests[0].body), { quantity: 2, optionIds: [2, 3, 4] });
});

test("reuse a guest cart, transfer it and add as a signed-in customer", async () => {
  const { addItem, claimGuest, requests, guestVault } = setup();
  await addItem(selection, undefined, signal);
  await addItem(selection, undefined, signal);
  await claimGuest("customer", signal);
  assert.equal(await guestVault.read(), null);
  await addItem(selection, "customer", signal);
  assert.equal(requests.length, 5);
  assert.equal(requests[2].headers["X-Cart-Token"], "guest");
  assert.equal(requests[3].headers.Authorization, "Bearer customer");
  assert.equal(requests[3].headers["X-Cart-Token"], "guest");
  assert.equal(requests[4].headers.Authorization, "Bearer customer");
  assert.deepEqual(JSON.parse(requests[4].body), selection);
});

test("expired credentials never fall back to a guest cart", async () => {
  const { addItem, CartSessionEnded, requests } = setup();
  await assert.rejects(addItem(selection, "expired", signal), CartSessionEnded);
  assert.equal(requests.length, 1);
});
