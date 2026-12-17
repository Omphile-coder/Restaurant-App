const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { app } = require("../app.ts");

test("food photos are public and limited to the food directory", async t => {
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port + "/images/food/";
  for (const file of ["burger.jpg", "cake.jpg", "lemonade.jpg", "bun.png", "toastie.png", "cappuccino.png"]) {
    const response = await fetch(base + file);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), file.endsWith(".png") ? "image/png" : "image/jpeg");
    assert.match(response.headers.get("cache-control"), /max-age=3600/);
    assert.ok((await response.arrayBuffer()).byteLength > 0);
  }
  for (const path of ["", "absent.jpg", ".env", "..%2F..%2Fapp.ts"]) {
    assert.equal((await fetch(base + path)).status, 404);
  }
});
