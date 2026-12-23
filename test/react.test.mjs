// The `react` parameter, with a stand-in for @react-email/render, which the SDK leaves to its user.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { register } from "node:module";
import { after, before, test } from "node:test";
import { Postilon } from "../dist/esm/index.js";

const element = (name) => ({ type: "p", props: { children: `Hi ${name}` }, key: null });
let server, postilon, body;

before(async () => {
  server = createServer((req, res) => {
    let data = "";
    req.on("data", (d) => (data += d));
    req.on("end", () => {
      body = JSON.parse(data);
      res.end("{}");
    });
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  postilon = new Postilon("ps_test_x", { baseUrl: `http://127.0.0.1:${server.address().port}` });
});
after(() => server.close());

test("without @react-email/render the error says what to install", async () => {
  await assert.rejects(postilon.emails.send({ from: "a@b.co", to: "c@d.co", subject: "Hi", react: element("Jane") }), /npm install @react-email\/render/);
  await postilon.emails.send({ from: "a@b.co", to: "c@d.co", subject: "Hi", html: "<p>Hi</p>" });
  assert.deepEqual(body, { from: "a@b.co", to: "c@d.co", subject: "Hi", html: "<p>Hi</p>" });
});

test("react becomes html and text", async () => {
  const stub = "export const render = async (e, o) => (o?.plainText ? e.props.children : `<p>${e.props.children}</p>`)";
  const hooks = `export const resolve = (name, context, next) =>
    name === "@react-email/render" ? { url: ${JSON.stringify("data:text/javascript," + encodeURIComponent(stub))}, shortCircuit: true } : next(name, context);`;
  register("data:text/javascript," + encodeURIComponent(hooks));

  await postilon.emails.send({ from: "a@b.co", to: "c@d.co", subject: "Hi", react: element("Jane") });
  assert.deepEqual(body, { from: "a@b.co", to: "c@d.co", subject: "Hi", html: "<p>Hi Jane</p>", text: "Hi Jane" });
  await postilon.emails.sendBatch([
    { from: "a@b.co", to: "c@d.co", subject: "Hi", react: element("Ann"), text: "Own text" },
    { from: "a@b.co", to: "e@d.co", subject: "Hi", text: "Plain" },
  ]);
  assert.deepEqual(body.map((e) => [e.html, e.text, e.react]), [["<p>Hi Ann</p>", "Own text", undefined], [undefined, "Plain", undefined]]);
  await postilon.emails.sendBatch({ from: "a@b.co", subject: "Hi", react: element("all"), batch: [{ to: "c@d.co" }] });
  assert.deepEqual([body.html, body.batch], ["<p>Hi all</p>", [{ to: "c@d.co" }]]);
  await postilon.broadcasts.create({ subject: "News", react: element("you") });
  assert.equal(body.html, "<p>Hi you</p>");
  await postilon.broadcasts.update("bc_1", { react: element("you two") });
  assert.equal(body.text, "Hi you two");
});
