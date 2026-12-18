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
  const connect = pool.connect;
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
      address: "Demo Street", role: "admin" };
    await request("POST", "/auth/register", 400, { ...account, password: "short" });
    await request("POST", "/auth/register", 400, { ...account, email: "bad" });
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
      email: "NEW@example.com" };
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

    await client.query(readFileSync("database/cart.sql", "utf8")
      .replaceAll("CREATE TABLE IF NOT EXISTS", "CREATE TEMP TABLE IF NOT EXISTS"));
    // Keep claim transactions inside the test transaction on this temporary connection.
    await client.query(readFileSync("database/orders.sql", "utf8")
      .replaceAll("CREATE TABLE IF NOT EXISTS", "CREATE TEMP TABLE IF NOT EXISTS"));
    await client.query(readFileSync("database/admin.sql", "utf8")
      .replaceAll("CREATE TABLE IF NOT EXISTS", "CREATE TEMP TABLE IF NOT EXISTS"));
    await client.query(readFileSync("database/payments.sql", "utf8")
      .replaceAll("CREATE TABLE IF NOT EXISTS", "CREATE TEMP TABLE IF NOT EXISTS"));
    pool.connect = async () => ({
      query: (sql, args) => client.query(({ "BEGIN ISOLATION LEVEL REPEATABLE READ": "SAVEPOINT claim_cart", BEGIN: "SAVEPOINT claim_cart",
        COMMIT: "RELEASE SAVEPOINT claim_cart", ROLLBACK: "ROLLBACK TO claim_cart" })[sql] || sql, args),
      release() {}
    });
    const { guestToken } = await request("POST", "/cart/guest", 201);
    const otherGuest = await request("POST", "/cart/guest", 201);
    const guest = { "X-Cart-Token": guestToken };
    const stranger = { "X-Cart-Token": otherGuest.guestToken };
    const customer = { Authorization: "Bearer " + second.token };
    const customer2 = { Authorization: "Bearer " + token };
    async function cart(method, path, status, headers, body) {
      const r = await fetch(url + "/cart" + path, { method,
        headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
      assert.equal(r.status, status, method + " /cart" + path);
      if (status !== 204) return r.json();
    }
    await cart("GET", "", 401, {});
    await cart("GET", "", 401, { ...guest, Authorization: "Bearer invalid" });
    await cart("POST", "/checkout", 401, guest);
    await cart("POST", "/checkout", 400, customer);
    const combo = { itemId: options.id, quantity: 2, optionIds: ids("Chips", "Extra cheese"), totalCents: 1 };
    await cart("POST", "/items", 400, guest, { ...combo, optionIds: [] });
    const first = await cart("POST", "/items", 201, guest, combo);
    assert.equal(first.totalCents, 19000);
    const secondLine = await cart("POST", "/items", 201, guest, { ...combo, quantity: 1, optionIds: ids("Pap") });
    assert.notEqual(first.lineId, secondLine.lineId);
    const line = "/items/" + first.lineId;
    assert.equal((await cart("GET", "", 200, guest)).totalCents, 27500);
    await cart("PATCH", line, 404, stranger, { quantity: 9 });
    await cart("DELETE", line, 404, stranger);
    await cart("PATCH", line, 400, guest, { quantity: 0 });
    assert.equal((await cart("PATCH", line, 200, guest, { quantity: 1 })).totalCents, 9500);
    assert.equal((await cart("PATCH", line, 200, guest, { optionIds: ids("Salad", "Coke") })).totalCents, 10000);
    await cart("POST", "/items", 201, customer, { itemId: Number(drink.split("/").pop()) });
    await cart("POST", "/claim", 401, guest);
    await cart("POST", "/claim", 204, { ...guest, ...customer });
    await cart("GET", "", 401, guest);
    await cart("POST", "/claim", 404, { ...guest, ...customer });
    await cart("DELETE", line, 404, customer2);
    const checkout = await cart("POST", "/checkout", 200, customer);
    assert.equal(checkout.items.length, 3);
    assert.equal(checkout.totalCents, 21000);
    await cart("DELETE", line, 204, customer);
    assert.equal((await cart("GET", "", 200, customer)).totalCents, 11000);
    await cart("DELETE", "", 204, customer);
    assert.deepEqual(await cart("GET", "", 200, customer), { items: [], totalCents: 0 });
    assert.equal(checkout.address, other.address);

    await request("POST", "/orders", 401, {});
    await request("GET", "/orders", 401);
    await request("POST", "/orders", 400, { checkoutKey: "empty" }, second.token);
    await cart("POST", "/items", 201, customer, combo);
    await cart("POST", "/items", 201, customer, { itemId: Number(drink.split("/").pop()) });
    const details = { address: "45 Example Lane" };
    await cart("POST", "/checkout", 400, customer, { address: " " });
    await cart("POST", "/checkout", 400, customer, { testCard: "other" });
    const preview = () => cart("POST", "/checkout", 200, customer, details);
    const before = await preview();
    assert.equal(before.totalCents, 21500);
    const submit = (key, code) => request("POST", "/orders", code,
      { ...details, checkoutKey: key, userId: user.id, totalCents: 1 }, second.token);
    await submit(undefined, 400);
    await client.query("UPDATE menu_items SET price = 86 WHERE id = $1", [options.id]);
    await submit(before.checkoutKey, 409);
    const reviewed = await preview();
    assert.equal(reviewed.totalCents, 21700);
    // Fail on the second line, after writing the header and first line.
    await client.query("ALTER TABLE order_items ADD CONSTRAINT fail_drink CHECK (name <> 'Lemonade')");
    const originalFetch = global.fetch;
    process.env.PAYSTACK_SECRET_KEY = "sk_test_localonly";
    delete process.env.PAYSTACK_CALLBACK_URL;
    let transaction;
    global.fetch = async (url, options) => {
      if (!String(url).startsWith("https://api.paystack.co/")) return originalFetch(url, options);
      if (options.body) {
        const body = JSON.parse(options.body);
        transaction = {...body, customer:{email:body.email}, status:"pending", authorization_url:"https://checkout.paystack.com/local"};
      }
      return Response.json({status:true,data:transaction});
    };
    const payment = await submit(reviewed.checkoutKey, 201);
    assert.equal(transaction.callback_url,url+"/payments/callback");
    const verify = code => request("GET","/payments/"+payment.reference,code,undefined,second.token);
    assert.equal((await verify(200)).status,"pending");
    transaction.status = "success";
    transaction.amount++;
    await verify(409);
    transaction.amount--;
    await verify(500);
    assert.equal((await client.query("SELECT * FROM orders")).rowCount, 0);
    assert.equal((await client.query("SELECT * FROM order_items")).rowCount, 0);
    assert.equal((await cart("GET", "", 200, customer)).items.length, 2);
    await client.query("ALTER TABLE order_items DROP CONSTRAINT fail_drink");
    const returned = await fetch(transaction.callback_url+"?reference="+payment.reference);
    assert.equal(returned.status,200);
    assert.match(await returned.text(),/Payment confirmed/);
    const paid = await verify(200);
    assert.deepEqual(await verify(200),paid);
    const event = JSON.stringify({event:"charge.success",data:{reference:payment.reference}});
    const webhook = signature => fetch(url+"/payments/webhook",{method:"POST",body:event,
      headers:{"Content-Type":"application/json","x-paystack-signature":signature}});
    assert.equal((await webhook("bad")).status,401);
    const signature = require("node:crypto").createHmac("sha512","sk_test_localonly").update(event).digest("hex");
    assert.equal((await webhook(signature)).status,200);
    global.fetch = originalFetch;
    const order = await request("GET","/orders/"+paid.orderId,200,undefined,second.token);
    assert.equal(order.status, "placed");
    assert.equal(order.totalCents, 21700);
    assert.equal(order.address, details.address);

    assert.equal((await cart("GET", "", 200, customer)).items.length, 0);
    await submit(reviewed.checkoutKey, 400);
    assert.deepEqual(await request("GET", "/auth/me", 200, undefined, second.token), other);
    await request("GET", "/orders/" + order.id, 404, undefined, token);
    assert.deepEqual(await request("GET", "/orders", 200, undefined, token), []);
    await client.query("DELETE FROM menu_items WHERE id = $1", [options.id]);
    const receipt = await request("GET", "/orders/" + order.id, 200, undefined, second.token);
    assert.equal(receipt.items.length, 2);
    assert.equal(receipt.items[0].unitCents, 9600);
    assert.equal(receipt.items[0].choices.length, 2);
    assert.deepEqual(await request("GET", "/orders", 200, undefined, second.token), [receipt]);

    const getAdmin = path => request("GET", "/admin/" + path, 200, undefined, token);
    await request("GET", "/admin/dashboard", 401);
    await request("GET", "/admin/dashboard", 403, undefined, second.token);
    assert.equal(await getAdmin("restaurant"), null);
    const profile = { name: "Kitchen", address: "Main Road", phone: "0123456789", openingHours: "9-5", deliveryCents: 0 };
    const save = (body, code = 200) => request("PUT", "/admin/restaurant", code, body, token);
    await save({ ...profile, name: " " }, 400);
    assert.deepEqual(await save(profile), profile);
    await save({ ...profile, name: " New Kitchen " });
    assert.equal((await getAdmin("restaurant")).name, "New Kitchen");
    assert.equal((await getAdmin("orders"))[0].id, order.id);
    assert.deepEqual(await getAdmin("orders?before=" + order.id), []);
    assert.deepEqual(await getAdmin("orders/" + order.id), receipt);
    const statusPath = "/admin/orders/" + order.id + "/status";
    const change = (status, code = 200) => request("PATCH", statusPath, code, { status }, token);
    await request("PATCH", statusPath, 403, { status: "preparing" }, second.token);
    await change("unknown", 400);
    await change("delivered", 409);
    const initial = await getAdmin("dashboard");
    assert.equal(initial.revenueCents, 0);
    assert.deepEqual(initial.popularItems, []);
    for (const status of ["preparing", "ready", "delivered"]) {
      assert.equal((await change(status)).status, status);
    }
    await change("cancelled", 409);
    const extra = await client.query("INSERT INTO orders (user_id,address,total_cents) SELECT user_id,address,total_cents FROM orders RETURNING id");
    await request("PATCH", "/admin/orders/" + extra.rows[0].id + "/status", 200, { status: "cancelled" }, token);
    const stats = await getAdmin("dashboard");
    assert.equal(stats.customers, 1);
    assert.equal(stats.orders, 2);
    assert.equal(stats.revenueCents, 21700);
    assert.equal(stats.popularItems[0].quantity, 2);
    assert.equal(stats.daily.length, 7);
    assert.equal(stats.weekly.length, 8);
    for (const series of [stats.daily, stats.weekly]) {
      assert.equal(series.at(-1).totalCents, 21700);
      assert.ok(series.slice(0, -1).every(point => point.totalCents === 0));
    }
  } finally {
    server?.close();
    pool.query = query;
    pool.connect = connect;
    await client.query("ROLLBACK");
    client.release();
    await pool.end();
  }
});
