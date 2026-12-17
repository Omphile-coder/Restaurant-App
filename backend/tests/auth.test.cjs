const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { randomUUID } = require("node:crypto");
const jwt = require("jsonwebtoken");
const { app } = require("../app.ts");
const { pool } = require("../config/db.ts");

test("registration, login, profiles and menu permissions", async () => {
  const client = await pool.connect();
  const query = pool.query;
  let server;
  try {
    await client.query("BEGIN");
    for (const table of ["users", "categories", "menu_items"]) {
      await client.query(`CREATE TEMP TABLE ${table} (LIKE public.${table} INCLUDING ALL) ON COMMIT DROP`);
    }
    await client.query("SET LOCAL search_path = pg_temp, pg_catalog");
    await client.query("INSERT INTO categories (name) VALUES ('Burgers')");
    pool.query = client.query.bind(client);
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const url = "http://127.0.0.1:" + server.address().port;

    async function request(method, path, status, body, token) {
      const headers = { "Content-Type": "application/json" };
      if (token) headers.Authorization = "Bearer " + token;
      const response = await fetch(url + path, { method, headers, body: JSON.stringify(body) });
      assert.equal(response.status, status, method + " " + path);
      if (status !== 204) return response.json();
    }

    const email = "Customer@example.com";
    const password = randomUUID();
    const account = { email, password, name: "Test", surname: "Guest", contactNumber: "0123456789",
      address: "Demo Street", testCard: "demo-visa", role: "admin" };
    await request("POST", "/auth/register", 400, { ...account, password: "short" });
    await request("POST", "/auth/register", 400, { ...account, testCard: "other" });
    const user = await request("POST", "/auth/register", 201, account);
    assert.equal(user.role, "customer");
    assert.equal(user.email, email.toLowerCase());
    assert.equal(Object.keys(user).some(k => /password|hash/i.test(k)), false);
    const stored = await client.query("SELECT password_hash FROM users");
    assert.ok(stored.rows[0].password_hash.startsWith("$2"));
    await request("POST", "/auth/register", 409, { ...account, email: user.email });
    await request("POST", "/auth/login", 401, { email, password: randomUUID() });
    const { token } = await request("POST", "/auth/login", 200, { email, password });
    await request("GET", "/auth/me", 401);
    await request("GET", "/auth/me", 401, undefined, token + "x");
    const expired = jwt.sign({}, process.env.JWT_SECRET, { subject: String(user.id),
      issuer: "restaurant-api", audience: "restaurant-app", expiresIn: -10 });
    await request("GET", "/auth/me", 401, undefined, expired);
    assert.deepEqual(await request("GET", "/auth/me", 200, undefined, token), user);
    const patch = (body, status = 200) => request("PATCH", "/auth/me", status, body, token);
    await request("PATCH", "/auth/me", 401, { name: "New" });
    await request("PATCH", "/auth/me", 401, { name: "New" }, expired);
    const other = await request("POST", "/auth/register", 201, { ...account, email: "other@example.com" });
    const second = await request("POST", "/auth/login", 200, { email: other.email, password });
    for (const invalid of [{}, [], { role: "admin" }, { id: other.id, name: "Wrong" },
      { password }, { address: null }, { surname: " " }, { name: 5 }, { email: "bad" },
      { contactNumber: "123" }, { testCard: "other" }]) {
      await patch(invalid, 400);
    }
    const moved = await patch({ address: "  45 Example Lane  " });
    assert.deepEqual(moved, { ...user, address: "45 Example Lane" });
    await client.query("SAVEPOINT email_conflict");
    await patch({ email: other.email.toUpperCase(), name: "Wrong" }, 409);
    await client.query("ROLLBACK TO email_conflict");
    assert.deepEqual(await request("GET", "/auth/me", 200, undefined, token), moved);
    const edits = { name: "Jane", surname: "Guest2", contactNumber: "+27712345678",
      testCard: "demo-mastercard", email: "NEW@example.com" };
    const updated = await patch(edits);
    assert.deepEqual(updated, { ...moved, ...edits, email: "new@example.com" });
    assert.deepEqual(await request("GET", "/auth/me", 200, undefined, second.token), other);
    await request("POST", "/auth/login", 401, { email, password });
    await request("POST", "/auth/login", 200, { email: updated.email, password });
    await request("GET", "/menu", 200);
    for (const [verb, path] of [["POST", "/menu"], ["PUT", "/menu/1"], ["DELETE", "/menu/1"]]) {
      await request(verb, path, 401);
      await request(verb, path, 403, undefined, token);
    }
    await client.query("UPDATE users SET role = 'admin' WHERE id = $1", [user.id]);
    const food = { name: "Burger", description: "Test", category: "Burgers", image: "test.jpg", price: 25 };
    const item = await request("POST", "/menu", 201, food, token);
    const path = "/menu/" + item.id;
    await request("GET", path, 200);
    await request("PUT", path, 200, { ...food, price: 30 }, token);
    await request("DELETE", path, 204, undefined, token);

    // The existing transaction uses temporary tables only.
    const { readFileSync } = require("node:fs");
    await client.query(readFileSync("database/setup.sql", "utf8"));
    const optionsSQL = readFileSync("database/options.sql", "utf8")
      .replaceAll("CREATE TABLE IF NOT EXISTS", "CREATE TEMP TABLE IF NOT EXISTS");
    await client.query(optionsSQL);
    await client.query(optionsSQL);
    const menu = await request("GET", "/menu", 200);
    const burger = "/menu/" + menu.find(m => m.name === "Beef Burger").id;
    const drink = "/menu/" + menu.find(m => m.name === "Lemonade").id;
    const options = await request("GET", burger + "/options", 200);
    assert.equal(options.groups.length, 4);
    const choices = options.groups.flatMap(g => g.options);
    assert.equal(choices.length, 10);
    const ids = (...names) => names.map(name => choices.find(o => o.name === name).id);
    const quote = (optionIds, quantity, status = 400) =>
      request("POST", burger + "/quote", status, { optionIds, quantity, totalCents: 1 });
    const bill = await quote(ids("Chips", "Extra cheese", "No tomato"), 2, 200);
    assert.equal(bill.unitCents, 9500);
    assert.equal(bill.totalCents, 19000);
    assert.equal((await quote(ids("Pap", "Coke"), 1, 200)).totalCents, 10000);
    await quote([], 1);
    await quote(ids("Chips", "Pap"), 1);
    await quote(ids("Pap", "Pap"), 1);
    await quote(ids("Pap", "Coke", "Lemonade"), 1);
    await quote(ids("Salad"), 0);
    await quote(ids("Salad"), 1.2);
    await request("POST", drink + "/quote", 400, { quantity: 1, optionIds: ids("Chips") });
    assert.equal((await request("POST", drink + "/quote", 200, { quantity: 2, optionIds: [] })).totalCents, 5000);
    await request("GET", "/menu/abc/options", 400);
    await request("GET", "/menu/99999/options", 404);
  } finally {
    server?.close();
    pool.query = query;
    await client.query("ROLLBACK");
    client.release();
    await pool.end();
  }
});
