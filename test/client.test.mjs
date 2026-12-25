// Runs against the built package (dist), imported by its own name so the exports map is tested too.
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { Postilon, PostilonError } from "@postilon/node";

const KEY = "ps_test_abc123";
const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

/** Replaces fetch with one that records each call and answers with `respond(call)`. */
function mockFetch(respond = () => json(200, {})) {
  const calls = [];
  globalThis.fetch = async (input, init = {}) => {
    const call = {
      url: String(input),
      method: init.method,
      headers: new Headers(init.headers),
      body: init.body === undefined || init.body instanceof FormData ? init.body : JSON.parse(init.body),
    };
    calls.push(call);
    return respond(call);
  };
  return calls;
}

function json(status, body, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
}

describe("requests", () => {
  it("sends an email with auth, JSON body and Idempotency-Key header only", async () => {
    const accepted = { id: "msg_1", status: "queued", from: "hello@acme.com", to: ["jane@example.com"] };
    const calls = mockFetch(() => json(202, accepted));
    const params = {
      from: "Acme <hello@acme.com>",
      to: ["jane@example.com"],
      cc: "cc@example.com",
      bcc: ["bcc@example.com"],
      reply_to: "support@acme.com",
      subject: "Receipt",
      html: "<p>Hi</p>",
      text: "Hi",
      headers: { "X-Entity-Ref-ID": "order-123" },
      tags: [{ name: "category", value: "receipt" }],
      attachments: [
        { filename: "a.pdf", content_type: "application/pdf", content: "JVBERi0=" },
        { file_id: "file_1" },
      ],
      template_id: "tmpl_1",
      variables: { name: "Jane" },
      scheduled_at: "2026-11-01T09:00:00Z",
      stream: "receipts",
    };

    const res = await new Postilon(KEY).emails.send(params, { idempotencyKey: "receipt-order-123" });

    assert.deepEqual(res, accepted);
    assert.equal(calls.length, 1);
    const [call] = calls;
    assert.equal(call.url, "https://api.postilon.com/v1/emails");
    assert.equal(call.method, "POST");
    assert.equal(call.headers.get("authorization"), `Bearer ${KEY}`);
    assert.equal(call.headers.get("content-type"), "application/json");
    assert.equal(call.headers.get("idempotency-key"), "receipt-order-123");
    assert.deepEqual(call.body, params);
    assert.ok(!("idempotencyKey" in call.body) && !("idempotency_key" in call.body));
  });

  it("sends a batch's validation mode and Idempotency-Key as headers", async () => {
    const answer = { object: "batch_result", count: 0, data: [], errors: [{ index: 0, code: "validation_error", message: "m" }] };
    const calls = mockFetch(() => json(202, answer));
    const emails = [{ from: "a@acme.com", to: "b", subject: "s", text: "t" }];
    const client = new Postilon(KEY);
    assert.deepEqual(await client.emails.sendBatch(emails, { batchValidation: "permissive", idempotencyKey: "batch-1" }), answer);
    await client.emails.sendBatch(emails);
    assert.deepEqual(calls.map((c) => [c.headers.get("x-batch-validation"), c.headers.get("idempotency-key")]), [["permissive", "batch-1"], [null, null]]);
    assert.deepEqual(calls[0].body, emails);
  });

  it("leaves out Idempotency-Key when none is given", async () => {
    const calls = mockFetch(() => json(202, {}));
    await new Postilon(KEY).emails.send({ from: "a@acme.com", to: "b@example.com", subject: "s" });
    assert.equal(calls[0].headers.get("idempotency-key"), null);
  });

  it("sends no body or Content-Type on GET, and builds list queries", async () => {
    const calls = mockFetch(() => json(200, { object: "list", data: [], count: 0, total: 0, has_more: false }));
    await new Postilon(KEY).emails.list({ status: "bounced", q: "jane", source: "api", stream: "receipts", api_key_id: "key_1", days: 7, limit: 50, offset: 100 });
    const [call] = calls;
    assert.equal(call.method, "GET");
    assert.equal(call.body, undefined);
    assert.equal(call.headers.get("content-type"), null);
    const url = new URL(call.url);
    assert.equal(url.pathname, "/v1/emails");
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      status: "bounced",
      q: "jane",
      source: "api",
      stream: "receipts",
      api_key_id: "key_1",
      days: "7",
      limit: "50",
      offset: "100",
    });
  });

  it("omits undefined query parameters", async () => {
    const calls = mockFetch(() => json(200, {}));
    await new Postilon(KEY).webhooks.listDeliveries({ webhook_id: undefined, limit: 10 });
    assert.equal(calls[0].url, "https://api.postilon.com/v1/webhooks/deliveries?limit=10");
  });

  it("uses a custom base URL without a trailing slash and encodes ids", async () => {
    const calls = mockFetch(() => json(200, {}));
    await new Postilon(KEY, { baseUrl: "http://localhost:8080/" }).emails.get("msg_a/b?c");
    assert.equal(calls[0].url, "http://localhost:8080/v1/emails/msg_a%2Fb%3Fc");
  });

  it("refuses a missing API key", () => {
    assert.throws(() => new Postilon(""), /API key is required/);
  });

  // [description, call, method, path, body]
  const routes = [
    ["emails.validate", (p) => p.emails.validate("ann@example.com"), "POST", "/v1/emails/validate", { email: "ann@example.com" }],
    ["emails.share", (p) => p.emails.share("msg_1"), "POST", "/v1/emails/msg_1/share"],
    ["emails.validateBatch", (p) => p.emails.validateBatch(["ann@example.com"]), "POST", "/v1/emails/validate/batch", { emails: ["ann@example.com"] }],
    ["domains.getDmarcReport", (p) => p.domains.getDmarcReport("dom_1", { days: 7 }), "GET", "/v1/domains/dom_1/dmarc?days=7"],
    ["emails.check", (p) => p.emails.check({ subject: "Hi", html: "<p>Hi</p>" }), "POST", "/v1/emails/check", { subject: "Hi", html: "<p>Hi</p>" }],
    ["emails.sendBatch", (p) => p.emails.sendBatch({ from: "a@acme.com", stream: "receipts", batch: [{ to: "b@example.com", variables: { n: "1", total: 19.9, items: [{ name: "Shirt" }] } }] }), "POST", "/v1/emails/batch", { from: "a@acme.com", stream: "receipts", batch: [{ to: "b@example.com", variables: { n: "1", total: 19.9, items: [{ name: "Shirt" }] } }] }],
    ["emails.sendBatch scheduled", (p) => p.emails.sendBatch({ from: "a@acme.com", batch: [{ to: "b@example.com", scheduled_at: "tomorrow at 9am" }] }), "POST", "/v1/emails/batch", { from: "a@acme.com", batch: [{ to: "b@example.com", scheduled_at: "tomorrow at 9am" }] }],
    ["emails.sendBatch list of emails", (p) => p.emails.sendBatch([
      { from: "a@acme.com", to: ["b@example.com"], cc: "c@example.com", subject: "Receipt", html: "<p>Hi</p>", tags: [{ name: "kind", value: "receipt" }] },
      { from: "news@acme.com", to: "d@example.com", template_id: "tmpl_1", variables: { name: "Dee" }, scheduled_at: "in 1 hour" },
    ]), "POST", "/v1/emails/batch", [
      { from: "a@acme.com", to: ["b@example.com"], cc: "c@example.com", subject: "Receipt", html: "<p>Hi</p>", tags: [{ name: "kind", value: "receipt" }] },
      { from: "news@acme.com", to: "d@example.com", template_id: "tmpl_1", variables: { name: "Dee" }, scheduled_at: "in 1 hour" },
    ]],
    ["emails.send template and reply_to list", (p) => p.emails.send({ from: "a@acme.com", to: "b@example.com", reply_to: ["r@acme.com", "Ops <ops@acme.com>"], template: { id: "tmpl_1", variables: { name: "Bo", total: 9 } } }), "POST", "/v1/emails",
      { from: "a@acme.com", to: "b@example.com", reply_to: ["r@acme.com", "Ops <ops@acme.com>"], template: { id: "tmpl_1", variables: { name: "Bo", total: 9 } } }],
    ["emails.sendBatch template", (p) => p.emails.sendBatch({ from: "a@acme.com", reply_to: ["r@acme.com"], template: { id: "tmpl_1" }, batch: [{ to: "b@example.com", variables: { name: "Bo" } }] }), "POST", "/v1/emails/batch",
      { from: "a@acme.com", reply_to: ["r@acme.com"], template: { id: "tmpl_1" }, batch: [{ to: "b@example.com", variables: { name: "Bo" } }] }],
    ["emails.sendBatch list with template", (p) => p.emails.sendBatch([{ from: "a@acme.com", to: "b@example.com", reply_to: ["r@acme.com", "s@acme.com"], template: { id: "tmpl_1", variables: { name: "Bo" } } }]), "POST", "/v1/emails/batch",
      [{ from: "a@acme.com", to: "b@example.com", reply_to: ["r@acme.com", "s@acme.com"], template: { id: "tmpl_1", variables: { name: "Bo" } } }]],
    ["emails.get", (p) => p.emails.get("msg_1"), "GET", "/v1/emails/msg_1"],
    ["emails.cancel", (p) => p.emails.cancel("msg_1"), "POST", "/v1/emails/msg_1/cancel"],
    ["emails.update", (p) => p.emails.update("msg_1", { scheduled_at: "2026-11-02T09:00:00Z" }), "PATCH", "/v1/emails/msg_1", { scheduled_at: "2026-11-02T09:00:00Z" }],
    ["domains.create", (p) => p.domains.create({ domain_name: "acme.com" }), "POST", "/v1/domains", { domain_name: "acme.com" }],
    ["domains.create return path", (p) => p.domains.create({ domain_name: "acme.com", custom_return_path: "send" }), "POST", "/v1/domains", { domain_name: "acme.com", custom_return_path: "send" }],
    ["domains.list", (p) => p.domains.list(), "GET", "/v1/domains"],
    ["domains.get", (p) => p.domains.get("dom_1"), "GET", "/v1/domains/dom_1"],
    ["domains.verify", (p) => p.domains.verify("dom_1"), "POST", "/v1/domains/dom_1/verify"],
    ["domains.update tls", (p) => p.domains.update("dom_1", { tls: "enforced" }), "PATCH", "/v1/domains/dom_1", { tls: "enforced" }],
    ["domains.update", (p) => p.domains.update("dom_1", { open_tracking_enabled: false }), "PATCH", "/v1/domains/dom_1", { open_tracking_enabled: false }],
    ["domains.delete", (p) => p.domains.delete("dom_1"), "DELETE", "/v1/domains/dom_1"],
    ["templates.create", (p) => p.templates.create({ name: "Welcome", subject_template: "Hi {{ name }}" }), "POST", "/v1/templates", { name: "Welcome", subject_template: "Hi {{ name }}" }],
    ["templates.list", (p) => p.templates.list({ limit: 5 }), "GET", "/v1/templates?limit=5"],
    ["templates.get", (p) => p.templates.get("tmpl_1"), "GET", "/v1/templates/tmpl_1"],
    ["templates.update", (p) => p.templates.update("tmpl_1", { html_template: "<p/>" }), "PATCH", "/v1/templates/tmpl_1", { html_template: "<p/>" }],
    ["templates.create design", (p) => p.templates.create({ name: "Welcome", html_template: "<p/>", design: { version: 1, blocks: [] } }), "POST", "/v1/templates", { name: "Welcome", html_template: "<p/>", design: { version: 1, blocks: [] } }],
    ["templates.update design null", (p) => p.templates.update("tmpl_1", { design: null }), "PATCH", "/v1/templates/tmpl_1", { design: null }],
    ["templates.update variables", (p) => p.templates.update("tmpl_1", { variables: ["name", { key: "total", type: "number", fallback_value: 0 }] }), "PATCH", "/v1/templates/tmpl_1", { variables: ["name", { key: "total", type: "number", fallback_value: 0 }] }],
    ["templates.publish", (p) => p.templates.publish("tmpl_1"), "POST", "/v1/templates/tmpl_1/publish"],
    ["templates.create alias", (p) => p.templates.create({ name: "Reset", alias: "reset-password" }), "POST", "/v1/templates", { name: "Reset", alias: "reset-password" }],
    ["templates.get by alias", (p) => p.templates.get("reset-password"), "GET", "/v1/templates/reset-password"],
    ["templates.create layout", (p) => p.templates.create({ name: "Brand", type: "layout", html_template: "<div>{{ @content }}</div>" }), "POST", "/v1/templates", { name: "Brand", type: "layout", html_template: "<div>{{ @content }}</div>" }],
    ["templates.update layout_id", (p) => p.templates.update("tmpl_1", { layout_id: "tmpl_2" }), "PATCH", "/v1/templates/tmpl_1", { layout_id: "tmpl_2" }],
    ["templates.update alias null", (p) => p.templates.update("reset-password", { alias: null }), "PATCH", "/v1/templates/reset-password", { alias: null }],
    ["templates.duplicate", (p) => p.templates.duplicate("tmpl_1"), "POST", "/v1/templates/tmpl_1/duplicate"],
    ["templates.listVersions", (p) => p.templates.listVersions("tmpl_1", { limit: 5 }), "GET", "/v1/templates/tmpl_1/versions?limit=5"],
    ["templates.getVersion", (p) => p.templates.getVersion("tmpl_1", 2), "GET", "/v1/templates/tmpl_1/versions/2"],
    ["templates.createEditorSession", (p) => p.templates.createEditorSession("tmpl_1", { origins: ["https://a.com"] }), "POST", "/v1/templates/tmpl_1/editor-sessions", { origins: ["https://a.com"] }],
    ["templates.deleteEditorSession", (p) => p.templates.deleteEditorSession("tmpl_1", "eds_1"), "DELETE", "/v1/templates/tmpl_1/editor-sessions/eds_1"],
    ["templates.restoreVersion", (p) => p.templates.restoreVersion("tmpl_1", 2), "POST", "/v1/templates/tmpl_1/versions/2/restore"],
    ["templates.delete", (p) => p.templates.delete("tmpl_1"), "DELETE", "/v1/templates/tmpl_1"],
    ["files.upload", (p) => p.files.upload({ filename: "a.pdf", content_type: "application/pdf", content: "JVBERi0=" }), "POST", "/v1/files", { filename: "a.pdf", content_type: "application/pdf", content: "JVBERi0=" }],
    ["files.list", (p) => p.files.list(), "GET", "/v1/files"],
    ["files.delete", (p) => p.files.delete("file_1"), "DELETE", "/v1/files/file_1"],
    ["suppressions.list", (p) => p.suppressions.list({ offset: 100 }), "GET", "/v1/suppressions?offset=100"],
    ["suppressions.list with a search", (p) => p.suppressions.list({ q: "@acme.com" }), "GET", "/v1/suppressions?q=%40acme.com"],
    ["suppressions.create", (p) => p.suppressions.create({ email_address: "jane@example.com" }), "POST", "/v1/suppressions", { email_address: "jane@example.com" }],
    ["suppressions.create in a stream", (p) => p.suppressions.create({ email_address: "jane@example.com", reason: "unsubscribe", stream: "newsletter" }), "POST", "/v1/suppressions", { email_address: "jane@example.com", reason: "unsubscribe", stream: "newsletter" }],
    ["suppressions.delete", (p) => p.suppressions.delete("sup_1"), "DELETE", "/v1/suppressions/sup_1"],
    ["streams.list", (p) => p.streams.list(), "GET", "/v1/streams"],
    ["streams.create", (p) => p.streams.create({ name: "receipts", description: "Order receipts" }), "POST", "/v1/streams", { name: "receipts", description: "Order receipts" }],
    ["streams.get", (p) => p.streams.get("receipts"), "GET", "/v1/streams/receipts"],
    ["streams.update", (p) => p.streams.update("receipts", { description: "Receipts and invoices" }), "PATCH", "/v1/streams/receipts", { description: "Receipts and invoices" }],
    ["streams.delete", (p) => p.streams.delete("receipts"), "DELETE", "/v1/streams/receipts"],
    ["webhooks.create", (p) => p.webhooks.create({ url: "https://acme.com/hook", subscribed_events: ["email.bounced"] }), "POST", "/v1/webhooks", { url: "https://acme.com/hook", subscribed_events: ["email.bounced"] }],
    ["webhooks.create with inbox events", (p) => p.webhooks.create({ url: "https://acme.com/hook", subscribed_events: ["inbox.email.received", "inbox.thread.labels.updated"] }), "POST", "/v1/webhooks", { url: "https://acme.com/hook", subscribed_events: ["inbox.email.received", "inbox.thread.labels.updated"] }],
    ["webhooks.update to every type", (p) => p.webhooks.update("wh_1", { subscribed_events: ["*"] }), "PATCH", "/v1/webhooks/wh_1", { subscribed_events: ["*"] }],
    ["webhooks.create with headers", (p) => p.webhooks.create({ url: "https://logs.example.com", batch: true, headers: { "DD-API-KEY": "k" } }), "POST", "/v1/webhooks", { url: "https://logs.example.com", batch: true, headers: { "DD-API-KEY": "k" } }],
    ["webhooks.update a header away", (p) => p.webhooks.update("wh_1", { headers: { "X-Old": null } }), "PATCH", "/v1/webhooks/wh_1", { headers: { "X-Old": null } }],
    ["webhooks.list", (p) => p.webhooks.list(), "GET", "/v1/webhooks"],
    ["webhooks.get", (p) => p.webhooks.get("wh_1"), "GET", "/v1/webhooks/wh_1"],
    ["webhooks.update", (p) => p.webhooks.update("wh_1", { is_active: false }), "PATCH", "/v1/webhooks/wh_1", { is_active: false }],
    ["webhooks.delete", (p) => p.webhooks.delete("wh_1"), "DELETE", "/v1/webhooks/wh_1"],
    ["webhooks.test", (p) => p.webhooks.test("wh_1"), "POST", "/v1/webhooks/wh_1/test"],
    ["webhooks.listEventTypes", (p) => p.webhooks.listEventTypes(), "GET", "/v1/webhooks/events"],
    ["webhooks.listDeliveries", (p) => p.webhooks.listDeliveries({ webhook_id: "wh_1" }), "GET", "/v1/webhooks/deliveries?webhook_id=wh_1"],
    ["webhooks.listDeliveries with a status", (p) => p.webhooks.listDeliveries({ webhook_id: "wh_1", status: "failed" }), "GET", "/v1/webhooks/deliveries?webhook_id=wh_1&status=failed"],
    ["webhooks.replayFailed", (p) => p.webhooks.replayFailed("wh_1"), "POST", "/v1/webhooks/wh_1/replay-failed"],
    ["webhooks.rotateSecret", (p) => p.webhooks.rotateSecret("wh_1", { keep_old_hours: 0 }), "POST", "/v1/webhooks/wh_1/rotate-secret", { keep_old_hours: 0 }],
    ["emails.resend", (p) => p.emails.resend("msg_1"), "POST", "/v1/emails/msg_1/resend", {}],
    ["emails.resend to someone else", (p) => p.emails.resend("msg_1", { to: "jane@example.com" }), "POST", "/v1/emails/msg_1/resend", { to: "jane@example.com" }],
    ["webhooks.replayDelivery", (p) => p.webhooks.replayDelivery("whd_1"), "POST", "/v1/webhooks/deliveries/whd_1/replay"],
    ["domains.getConnectLink", (p) => p.domains.getConnectLink("dom_1"), "GET", "/v1/domains/dom_1/connect-link"],
    ["domains.getTracking", (p) => p.domains.getTracking("dom_1"), "GET", "/v1/domains/dom_1/tracking"],
    ["domains.setTracking", (p) => p.domains.setTracking("dom_1", { subdomain: "links" }), "PUT", "/v1/domains/dom_1/tracking", { subdomain: "links" }],
    ["domains.verifyTracking", (p) => p.domains.verifyTracking("dom_1"), "POST", "/v1/domains/dom_1/tracking/verify"],
    ["domains.deleteTracking", (p) => p.domains.deleteTracking("dom_1"), "DELETE", "/v1/domains/dom_1/tracking"],
    ["analytics.get", (p) => p.analytics.get(), "GET", "/v1/analytics"],
    ["analytics.get with filters", (p) => p.analytics.get({ from: "2026-12-01", to: "2026-12-07", tz: "Asia/Jakarta", status: "bounced", source: "api", stream: "receipts", domain: "acme.com", tag: "category:receipt", template_id: "tmpl_1" }), "GET", "/v1/analytics?from=2026-12-01&to=2026-12-07&tz=Asia%2FJakarta&status=bounced&source=api&stream=receipts&domain=acme.com&tag=category%3Areceipt&template_id=tmpl_1"],
    ["contacts.create", (p) => p.contacts.create({ email: "jane@example.com", first_name: "Jane", properties: { plan: "pro", seats: 5 }, segments: [{ id: "seg_1" }], topics: [{ id: "top_1", subscription: "opt_in" }] }), "POST", "/v1/contacts", { email: "jane@example.com", first_name: "Jane", properties: { plan: "pro", seats: 5 }, segments: [{ id: "seg_1" }], topics: [{ id: "top_1", subscription: "opt_in" }] }],
    ["contacts.list", (p) => p.contacts.list({ q: "jane", segment_id: "seg_1", limit: 10, offset: 20 }), "GET", "/v1/contacts?q=jane&segment_id=seg_1&limit=10&offset=20"],
    ["contacts.get by email", (p) => p.contacts.get("jane@example.com"), "GET", "/v1/contacts/jane%40example.com"],
    ["contacts.update", (p) => p.contacts.update("con_1", { unsubscribed: true, properties: { plan: null } }), "PATCH", "/v1/contacts/con_1", { unsubscribed: true, properties: { plan: null } }],
    ["contacts.delete", (p) => p.contacts.delete("con_1"), "DELETE", "/v1/contacts/con_1"],
    ["contacts.listSegments", (p) => p.contacts.listSegments("con_1"), "GET", "/v1/contacts/con_1/segments"],
    ["contacts.addToSegment", (p) => p.contacts.addToSegment("con_1", "seg_1"), "POST", "/v1/contacts/con_1/segments/seg_1"],
    ["contacts.removeFromSegment", (p) => p.contacts.removeFromSegment("con_1", "seg_1"), "DELETE", "/v1/contacts/con_1/segments/seg_1"],
    ["contacts.listTopics", (p) => p.contacts.listTopics("con_1"), "GET", "/v1/contacts/con_1/topics"],
    ["contacts.updateTopics", (p) => p.contacts.updateTopics("con_1", { topics: [{ id: "top_1", subscription: "opt_out" }] }), "PATCH", "/v1/contacts/con_1/topics", { topics: [{ id: "top_1", subscription: "opt_out" }] }],
    ["contacts.listImports", (p) => p.contacts.listImports(), "GET", "/v1/contacts/imports"],
    ["contacts.getImport", (p) => p.contacts.getImport("imp_1"), "GET", "/v1/contacts/imports/imp_1"],
    ["contactProperties.create", (p) => p.contactProperties.create({ key: "plan", type: "string", fallback_value: "free" }), "POST", "/v1/contact-properties", { key: "plan", type: "string", fallback_value: "free" }],
    ["contactProperties.list", (p) => p.contactProperties.list(), "GET", "/v1/contact-properties"],
    ["contactProperties.get", (p) => p.contactProperties.get("prop_1"), "GET", "/v1/contact-properties/prop_1"],
    ["contactProperties.update", (p) => p.contactProperties.update("prop_1", { fallback_value: null }), "PATCH", "/v1/contact-properties/prop_1", { fallback_value: null }],
    ["contactProperties.delete", (p) => p.contactProperties.delete("prop_1"), "DELETE", "/v1/contact-properties/prop_1"],
    ["segments.create", (p) => p.segments.create({ name: "Customers" }), "POST", "/v1/segments", { name: "Customers" }],
    ["segments.create with conditions", (p) => p.segments.create({ name: "Pro", conditions: { type: "rule", field: "contact.properties.plan", operator: "eq", value: "pro" } }), "POST", "/v1/segments", { name: "Pro", conditions: { type: "rule", field: "contact.properties.plan", operator: "eq", value: "pro" } }],
    ["segments.preview", (p) => p.segments.preview({ type: "rule", field: "contact.created_at", operator: "within_days", value: 30 }), "POST", "/v1/segments/preview", { conditions: { type: "rule", field: "contact.created_at", operator: "within_days", value: 30 } }],
    ["segments.list", (p) => p.segments.list(), "GET", "/v1/segments"],
    ["segments.get", (p) => p.segments.get("seg_1"), "GET", "/v1/segments/seg_1"],
    ["segments.update", (p) => p.segments.update("seg_1", { name: "Paying customers" }), "PATCH", "/v1/segments/seg_1", { name: "Paying customers" }],
    ["segments.delete", (p) => p.segments.delete("seg_1"), "DELETE", "/v1/segments/seg_1"],
    ["segments.listContacts", (p) => p.segments.listContacts("seg_1", { q: "jane", limit: 5 }), "GET", "/v1/segments/seg_1/contacts?q=jane&limit=5"],
    ["topics.create", (p) => p.topics.create({ name: "Product news", default_subscription: "opt_in", visibility: "public" }), "POST", "/v1/topics", { name: "Product news", default_subscription: "opt_in", visibility: "public" }],
    ["topics.list", (p) => p.topics.list(), "GET", "/v1/topics"],
    ["topics.get", (p) => p.topics.get("top_1"), "GET", "/v1/topics/top_1"],
    ["topics.update", (p) => p.topics.update("top_1", { description: "Monthly" }), "PATCH", "/v1/topics/top_1", { description: "Monthly" }],
    ["inbound.forward", (p) => p.inbound.forward("inb_1", { to: ["jane@example.com"], from: "desk@acme.com" }), "POST", "/v1/inbound/inb_1/forward", { to: ["jane@example.com"], from: "desk@acme.com" }],
    ["forwardingRules.create", (p) => p.forwardingRules.create({ recipient: "support@reply.acme.com", forward_to: "team@acme.com" }), "POST", "/v1/forwarding-rules", { recipient: "support@reply.acme.com", forward_to: "team@acme.com" }],
    ["forwardingRules.list", (p) => p.forwardingRules.list(), "GET", "/v1/forwarding-rules"],
    ["forwardingRules.get", (p) => p.forwardingRules.get("fwd_1"), "GET", "/v1/forwarding-rules/fwd_1"],
    ["forwardingRules.update", (p) => p.forwardingRules.update("fwd_1", { from_contains: "@stripe.com", enabled: false }), "PATCH", "/v1/forwarding-rules/fwd_1", { from_contains: "@stripe.com", enabled: false }],
    ["forwardingRules.delete", (p) => p.forwardingRules.delete("fwd_1"), "DELETE", "/v1/forwarding-rules/fwd_1"],
    ["forms.create", (p) => p.forms.create({ name: "Newsletter", fields: [{ key: "first_name", label: "Name" }], segment_ids: ["seg_1"], confirmation: { from: "news@acme.com" } }), "POST", "/v1/forms", { name: "Newsletter", fields: [{ key: "first_name", label: "Name" }], segment_ids: ["seg_1"], confirmation: { from: "news@acme.com" } }],
    ["forms.list", (p) => p.forms.list(), "GET", "/v1/forms"],
    ["forms.get", (p) => p.forms.get("frm_1"), "GET", "/v1/forms/frm_1"],
    ["forms.update", (p) => p.forms.update("frm_1", { status: "paused" }), "PATCH", "/v1/forms/frm_1", { status: "paused" }],
    ["forms.delete", (p) => p.forms.delete("frm_1"), "DELETE", "/v1/forms/frm_1"],
    ["forms.listSubmissions", (p) => p.forms.listSubmissions("frm_1", { status: "pending", limit: 5 }), "GET", "/v1/forms/frm_1/submissions?status=pending&limit=5"],
    ["topics.delete", (p) => p.topics.delete("top_1"), "DELETE", "/v1/topics/top_1"],
    ["marketing.usage", (p) => p.marketing.usage(), "GET", "/v1/marketing/usage"],
    ["marketing.getSettings", (p) => p.marketing.getSettings(), "GET", "/v1/marketing/settings"],
    ["marketing.updateSettings", (p) => p.marketing.updateSettings({ postal_address: "Acme Inc., Jakarta" }), "PUT", "/v1/marketing/settings", { postal_address: "Acme Inc., Jakarta" }],
    ["broadcasts.create", (p) => p.broadcasts.create({ name: "News", from: "news@acme.com", segment_id: "seg_1", send: true, scheduled_at: "2026-12-24T09:00:00+07:00" }), "POST", "/v1/broadcasts", { name: "News", from: "news@acme.com", segment_id: "seg_1", send: true, scheduled_at: "2026-12-24T09:00:00+07:00" }],
    ["broadcasts.list", (p) => p.broadcasts.list({ limit: 10 }), "GET", "/v1/broadcasts?limit=10"],
    ["broadcasts.get", (p) => p.broadcasts.get("bc_1"), "GET", "/v1/broadcasts/bc_1"],
    ["broadcasts.update", (p) => p.broadcasts.update("bc_1", { subject: "Hi", design: null }), "PATCH", "/v1/broadcasts/bc_1", { subject: "Hi", design: null }],
    ["broadcasts.update ab_test", (p) => p.broadcasts.update("bc_1", { ab_test: { subject: "Or this?", sample_percent: 40 } }), "PATCH", "/v1/broadcasts/bc_1", { ab_test: { subject: "Or this?", sample_percent: 40 } }],
    ["broadcasts.update reply_to list", (p) => p.broadcasts.update("bc_1", { reply_to: ["r@acme.com", "s@acme.com"] }), "PATCH", "/v1/broadcasts/bc_1", { reply_to: ["r@acme.com", "s@acme.com"] }],
    ["broadcasts.delete", (p) => p.broadcasts.delete("bc_1"), "DELETE", "/v1/broadcasts/bc_1"],
    ["broadcasts.send now", (p) => p.broadcasts.send("bc_1"), "POST", "/v1/broadcasts/bc_1/send", {}],
    ["broadcasts.send scheduled", (p) => p.broadcasts.send("bc_1", { scheduled_at: "2026-12-24T09:00:00+07:00" }), "POST", "/v1/broadcasts/bc_1/send", { scheduled_at: "2026-12-24T09:00:00+07:00" }],
    ["broadcasts.cancel", (p) => p.broadcasts.cancel("bc_1"), "POST", "/v1/broadcasts/bc_1/cancel"],
    ["broadcasts.chooseWinner", (p) => p.broadcasts.chooseWinner("bc_1", { winner: "b" }), "POST", "/v1/broadcasts/bc_1/winner", { winner: "b" }],
    ["broadcasts.duplicate", (p) => p.broadcasts.duplicate("bc_1"), "POST", "/v1/broadcasts/bc_1/duplicate"],
    ["broadcasts.test", (p) => p.broadcasts.test("bc_1", { to: ["me@acme.com"] }), "POST", "/v1/broadcasts/bc_1/test", { to: ["me@acme.com"] }],
    ["broadcasts.listRecipients", (p) => p.broadcasts.listRecipients("bc_1", { status: "bounced", offset: 100 }), "GET", "/v1/broadcasts/bc_1/recipients?status=bounced&offset=100"],
    ["automations.create", (p) => p.automations.create({ name: "Welcome", trigger: { type: "event", event_name: "user.created" }, steps: [{ key: "wait", type: "delay", config: { duration: "3 days" } }], status: "active" }), "POST", "/v1/automations", { name: "Welcome", trigger: { type: "event", event_name: "user.created" }, steps: [{ key: "wait", type: "delay", config: { duration: "3 days" } }], status: "active" }],
    ["automations.list", (p) => p.automations.list({ status: "paused" }), "GET", "/v1/automations?status=paused"],
    ["automations.get", (p) => p.automations.get("aut_1"), "GET", "/v1/automations/aut_1"],
    ["automations.update", (p) => p.automations.update("aut_1", { name: "Welcome series" }), "PATCH", "/v1/automations/aut_1", { name: "Welcome series" }],
    ["automations.update exit condition", (p) => p.automations.update("aut_1", { exit_condition: { type: "rule", field: "contact.plan", operator: "eq", value: "pro" } }), "PATCH", "/v1/automations/aut_1", { exit_condition: { type: "rule", field: "contact.plan", operator: "eq", value: "pro" } }],
    ["automations.update without exit condition", (p) => p.automations.update("aut_1", { exit_condition: null }), "PATCH", "/v1/automations/aut_1", { exit_condition: null }],
    ["automations.update exit events", (p) => p.automations.update("aut_1", { exit_events: [{ event_name: "order.paid", filter_rule: { type: "rule", field: "event.cart_id", operator: "eq", value: { var: "event.cart_id" } } }] }), "PATCH", "/v1/automations/aut_1", { exit_events: [{ event_name: "order.paid", filter_rule: { type: "rule", field: "event.cart_id", operator: "eq", value: { var: "event.cart_id" } } }] }],
    ["automations.delete", (p) => p.automations.delete("aut_1"), "DELETE", "/v1/automations/aut_1"],
    ["automations.update goal", (p) => p.automations.update("aut_1", { goal: { event_name: "order.paid" } }), "PATCH", "/v1/automations/aut_1", { goal: { event_name: "order.paid" } }],
    ["automations.duplicate", (p) => p.automations.duplicate("aut_1"), "POST", "/v1/automations/aut_1/duplicate"],
    ["automations.activate", (p) => p.automations.activate("aut_1"), "POST", "/v1/automations/aut_1/activate"],
    ["automations.pause", (p) => p.automations.pause("aut_1"), "POST", "/v1/automations/aut_1/pause"],
    ["automations.testStep", (p) => p.automations.testStep("aut_1", "upgrade", { to: ["me@acme.com"], payload: { plan: "free" } }), "POST", "/v1/automations/aut_1/steps/upgrade/test", { to: ["me@acme.com"], payload: { plan: "free" } }],
    ["automations.update with branches", (p) => p.automations.update("aut_1", { steps: [{ key: "is_pro", type: "condition", config: { type: "rule", field: "event.plan", operator: "eq", value: "pro" }, branches: { condition_met: [{ key: "pro", type: "condition", config: { type: "rule", field: "contact.plan", operator: "exists" }, branches: { condition_met: [], condition_not_met: [{ key: "wait", type: "delay", config: { duration: "3 days" } }] } }], condition_not_met: [] } }] }), "PATCH", "/v1/automations/aut_1", { steps: [{ key: "is_pro", type: "condition", config: { type: "rule", field: "event.plan", operator: "eq", value: "pro" }, branches: { condition_met: [{ key: "pro", type: "condition", config: { type: "rule", field: "contact.plan", operator: "exists" }, branches: { condition_met: [], condition_not_met: [{ key: "wait", type: "delay", config: { duration: "3 days" } }] } }], condition_not_met: [] } }] }],
    ["automations.update with contact steps", (p) => p.automations.update("aut_1", { steps: [{ key: "join", type: "add_to_segment", config: { segment_id: "seg_1" } }, { key: "mark", type: "contact_update", config: { first_name: "Ann", unsubscribed: false, properties: { plan: "pro", seats: 3, trial_ends: null } } }] }), "PATCH", "/v1/automations/aut_1", { steps: [{ key: "join", type: "add_to_segment", config: { segment_id: "seg_1" } }, { key: "mark", type: "contact_update", config: { first_name: "Ann", unsubscribed: false, properties: { plan: "pro", seats: 3, trial_ends: null } } }] }],
    ["automations.update with wait, topic, skip and delete steps", (p) => p.automations.update("aut_1", { steps: [{ key: "once", type: "skip_repeats", config: { skip: "for", duration: "7 days" } }, { key: "wait_payment", type: "wait_for_event", config: { event_name: "order.paid", timeout: "1 day", filter_rule: { type: "rule", field: "event.order_id", operator: "eq", value: { var: "event.order_id" } } } }, { key: "save_plan", type: "contact_update", config: { first_name: { var: "event.first_name" }, properties: { plan: { var: "event.plan" } } } }, { key: "stop_tips", type: "topic_update", config: { topic_id: "top_1", subscription: "opt_out" } }, { key: "remove", type: "contact_delete", config: {} }] }), "PATCH", "/v1/automations/aut_1", { steps: [{ key: "once", type: "skip_repeats", config: { skip: "for", duration: "7 days" } }, { key: "wait_payment", type: "wait_for_event", config: { event_name: "order.paid", timeout: "1 day", filter_rule: { type: "rule", field: "event.order_id", operator: "eq", value: { var: "event.order_id" } } } }, { key: "save_plan", type: "contact_update", config: { first_name: { var: "event.first_name" }, properties: { plan: { var: "event.plan" } } } }, { key: "stop_tips", type: "topic_update", config: { topic_id: "top_1", subscription: "opt_out" } }, { key: "remove", type: "contact_delete", config: {} }] }],
    ["automations.listRuns", (p) => p.automations.listRuns("aut_1", { status: ["running", "failed"], limit: 20 }), "GET", "/v1/automations/aut_1/runs?status=running%2Cfailed&limit=20"],
    ["automations.listRuns one status", (p) => p.automations.listRuns("aut_1", { status: "quota_exceeded" }), "GET", "/v1/automations/aut_1/runs?status=quota_exceeded"],
    ["automations.getRun", (p) => p.automations.getRun("aut_1", "run_1"), "GET", "/v1/automations/aut_1/runs/run_1"],
    ["automations.cancelRun", (p) => p.automations.cancelRun("aut_1", "run_1"), "POST", "/v1/automations/aut_1/runs/run_1/cancel"],
    ["automations.retryRun", (p) => p.automations.retryRun("aut_1", "run_1"), "POST", "/v1/automations/aut_1/runs/run_1/retry"],
    ["templates.update translations", (p) => p.templates.update("tmpl_1", { translations: [{ language: "id", subject_template: "Halo" }] }), "PATCH", "/v1/templates/tmpl_1", { translations: [{ language: "id", subject_template: "Halo" }] }],
    ["emails.sendBatch languages", (p) => p.emails.sendBatch({ from: "a@acme.com", template_id: "tmpl_1", batch: [{ to: "b@example.com", language: "id" }] }), "POST", "/v1/emails/batch", { from: "a@acme.com", template_id: "tmpl_1", batch: [{ to: "b@example.com", language: "id" }] }],
    ["events.create", (p) => p.events.create({ name: "user.created", schema: { plan: "string" } }), "POST", "/v1/events", { name: "user.created", schema: { plan: "string" } }],
    ["events.list", (p) => p.events.list(), "GET", "/v1/events"],
    ["events.get by name", (p) => p.events.get("user.created"), "GET", "/v1/events/user.created"],
    ["events.update", (p) => p.events.update("evt_1", { schema: null }), "PATCH", "/v1/events/evt_1", { schema: null }],
    ["events.delete", (p) => p.events.delete("user.created"), "DELETE", "/v1/events/user.created"],
    ["events.send by contact_id", (p) => p.events.send({ event: "user.created", contact_id: "con_1" }), "POST", "/v1/events/send", { event: "user.created", contact_id: "con_1" }],
    ["inboxes.create", (p) => p.inboxes.create({ email_address: "support@reply.acme.com", name: "Support", from_name: "Acme Support" }), "POST", "/v1/inboxes", { email_address: "support@reply.acme.com", name: "Support", from_name: "Acme Support" }],
    ["inboxes.list", (p) => p.inboxes.list(), "GET", "/v1/inboxes"],
    ["inboxes.get by address", (p) => p.inboxes.get("support@reply.acme.com"), "GET", "/v1/inboxes/support%40reply.acme.com"],
    ["inboxes.update", (p) => p.inboxes.update("ibx_1", { from_name: "" }), "PATCH", "/v1/inboxes/ibx_1", { from_name: "" }],
    ["inboxes.delete", (p) => p.inboxes.delete("ibx_1"), "DELETE", "/v1/inboxes/ibx_1"],
    ["inboxes.listThreads", (p) => p.inboxes.listThreads("ibx_1", { folders: ["inbox", "archive"], labels: ["lbl_1", "lbl_2"], read: false, q: "order", limit: 10 }), "GET", "/v1/inboxes/ibx_1/threads?folders=inbox%2Carchive&labels=lbl_1%2Clbl_2&read=false&q=order&limit=10"],
    ["inboxes.listThreads one folder", (p) => p.inboxes.listThreads("ibx_1", { folders: "spam" }), "GET", "/v1/inboxes/ibx_1/threads?folders=spam"],
    ["inboxes.searchThreads", (p) => p.inboxes.searchThreads("ibx_1", { query: "refund", read: true }), "GET", "/v1/inboxes/ibx_1/threads/search?query=refund&read=true"],
    ["inboxes.getThread", (p) => p.inboxes.getThread("ibx_1", "thr_1"), "GET", "/v1/inboxes/ibx_1/threads/thr_1"],
    ["inboxes.updateThread", (p) => p.inboxes.updateThread("ibx_1", "thr_1", { read: true, folder: "archive" }), "PATCH", "/v1/inboxes/ibx_1/threads/thr_1", { read: true, folder: "archive" }],
    ["inboxes.deleteThread", (p) => p.inboxes.deleteThread("ibx_1", "thr_1"), "DELETE", "/v1/inboxes/ibx_1/threads/thr_1"],
    ["inboxes.listThreadEmails", (p) => p.inboxes.listThreadEmails("ibx_1", "thr_1"), "GET", "/v1/inboxes/ibx_1/threads/thr_1/emails"],
    ["inboxes.getThreadEmail", (p) => p.inboxes.getThreadEmail("ibx_1", "thr_1", "inb_1"), "GET", "/v1/inboxes/ibx_1/threads/thr_1/emails/inb_1"],
    ["inboxes.listThreads of a member", (p) => p.inboxes.listThreads("ibx_1", { assignee: "ann@acme.com" }), "GET", "/v1/inboxes/ibx_1/threads?assignee=ann%40acme.com"],
    ["inboxes.updateThread assignee", (p) => p.inboxes.updateThread("ibx_1", "thr_1", { assignee_email: null }), "PATCH", "/v1/inboxes/ibx_1/threads/thr_1", { assignee_email: null }],
    ["inboxes.createDraft", (p) => p.inboxes.createDraft("ibx_1", { thread_id: "thr_1", reply_to_email_id: "inb_1", text: "Thanks", reply_all: true }), "POST", "/v1/inboxes/ibx_1/drafts", { thread_id: "thr_1", reply_to_email_id: "inb_1", text: "Thanks", reply_all: true }],
    ["inboxes.listDrafts", (p) => p.inboxes.listDrafts("ibx_1", { thread_id: "thr_1", limit: 10 }), "GET", "/v1/inboxes/ibx_1/drafts?thread_id=thr_1&limit=10"],
    ["inboxes.getDraft", (p) => p.inboxes.getDraft("ibx_1", "drf_1"), "GET", "/v1/inboxes/ibx_1/drafts/drf_1"],
    ["inboxes.updateDraft", (p) => p.inboxes.updateDraft("ibx_1", "drf_1", { to: ["jane@example.com"], subject: "Hello" }), "PATCH", "/v1/inboxes/ibx_1/drafts/drf_1", { to: ["jane@example.com"], subject: "Hello" }],
    ["inboxes.deleteDraft", (p) => p.inboxes.deleteDraft("ibx_1", "drf_1"), "DELETE", "/v1/inboxes/ibx_1/drafts/drf_1"],
    ["inboxes.updateDraft unless changed", (p) => p.inboxes.updateDraft("ibx_1", "drf_1", { text: "Hi", expected_updated_at: "2026-12-23T08:00:00Z" }), "PATCH", "/v1/inboxes/ibx_1/drafts/drf_1", { text: "Hi", expected_updated_at: "2026-12-23T08:00:00Z" }],
    ["inboxes.sendDraft unless changed", (p) => p.inboxes.sendDraft("ibx_1", "drf_1", { expected_updated_at: "2026-12-23T08:00:00Z" }), "POST", "/v1/inboxes/ibx_1/drafts/drf_1/send", { expected_updated_at: "2026-12-23T08:00:00Z" }],
    ["inboxes.addDraftAttachment", (p) => p.inboxes.addDraftAttachment("ibx_1", "drf_1", { filename: "a.txt", content: "aGk=" }), "POST", "/v1/inboxes/ibx_1/drafts/drf_1/attachments", { filename: "a.txt", content: "aGk=" }],
    ["inboxes.deleteDraftAttachment", (p) => p.inboxes.deleteDraftAttachment("ibx_1", "drf_1", "att_1"), "DELETE", "/v1/inboxes/ibx_1/drafts/drf_1/attachments/att_1"],
    ["inboxes.sendDraft", (p) => p.inboxes.sendDraft("ibx_1", "drf_1"), "POST", "/v1/inboxes/ibx_1/drafts/drf_1/send"],
    ["inboxes.addThreadLabels", (p) => p.inboxes.addThreadLabels("ibx_1", "thr_1", ["lbl_1"]), "POST", "/v1/inboxes/ibx_1/threads/thr_1/labels", { labels: ["lbl_1"] }],
    ["inboxes.setThreadLabels", (p) => p.inboxes.setThreadLabels("ibx_1", "thr_1", []), "PUT", "/v1/inboxes/ibx_1/threads/thr_1/labels", { labels: [] }],
    ["inboxes.removeThreadLabel", (p) => p.inboxes.removeThreadLabel("ibx_1", "thr_1", "lbl_1"), "DELETE", "/v1/inboxes/ibx_1/threads/thr_1/labels/lbl_1"],
    ["inboxes.createLabel", (p) => p.inboxes.createLabel("ibx_1", { name: "Billing", color: "#3366FF" }), "POST", "/v1/inboxes/ibx_1/labels", { name: "Billing", color: "#3366FF" }],
    ["inboxes.listLabels", (p) => p.inboxes.listLabels("ibx_1"), "GET", "/v1/inboxes/ibx_1/labels"],
    ["inboxes.updateLabel", (p) => p.inboxes.updateLabel("ibx_1", "lbl_1", { name: "Invoices" }), "PATCH", "/v1/inboxes/ibx_1/labels/lbl_1", { name: "Invoices" }],
    ["inboxes.deleteLabel", (p) => p.inboxes.deleteLabel("ibx_1", "lbl_1"), "DELETE", "/v1/inboxes/ibx_1/labels/lbl_1"],
    ["apiKeys.create", (p) => p.apiKeys.create({ name: "Production", scope: "sending_access", environment: "live", expires_in_days: 90, domain_id: "dom_1", stream: "receipts" }), "POST", "/v1/api-keys", { name: "Production", scope: "sending_access", environment: "live", expires_in_days: 90, domain_id: "dom_1", stream: "receipts" }],
    ["apiKeys.list", (p) => p.apiKeys.list({ limit: 10 }), "GET", "/v1/api-keys?limit=10"],
    ["apiKeys.pause", (p) => p.apiKeys.pause("key_1"), "POST", "/v1/api-keys/key_1/pause"],
    ["apiKeys.resume", (p) => p.apiKeys.resume("key_1"), "POST", "/v1/api-keys/key_1/resume"],
    ["apiKeys.revoke", (p) => p.apiKeys.revoke("key_1"), "POST", "/v1/api-keys/key_1/revoke"],
    ["apiKeys.delete", (p) => p.apiKeys.delete("key_1"), "DELETE", "/v1/api-keys/key_1"],
    ["credits.get", (p) => p.credits.get(), "GET", "/v1/credits"],
    ["credits.get with tz", (p) => p.credits.get({ tz: "Asia/Jakarta" }), "GET", "/v1/credits?tz=Asia%2FJakarta"],
    ["credits.listLedger", (p) => p.credits.listLedger({ limit: 50, offset: 50 }), "GET", "/v1/credits/ledger?limit=50&offset=50"],
    ["workspaces.usage", (p) => p.workspaces.usage(), "GET", "/v1/workspaces/usage"],
    ["workspaces.listAuditLog", (p) => p.workspaces.listAuditLog({ type: "account", limit: 50 }), "GET", "/v1/workspaces/audit-log?type=account&limit=50"],
  ];
  for (const [name, invoke, method, path, body] of routes) {
    it(`${name} → ${method} ${path}`, async () => {
      const calls = mockFetch(() => json(200, { ok: true }));
      assert.deepEqual(await invoke(new Postilon(KEY)), { ok: true });
      const [call] = calls;
      assert.equal(call.method, method);
      assert.equal(call.url, `https://api.postilon.com${path}`);
      assert.equal(call.headers.get("authorization"), `Bearer ${KEY}`);
      assert.deepEqual(call.body, body);
      assert.equal(call.headers.get("content-type"), body === undefined ? null : "application/json");
      assert.equal(call.headers.get("idempotency-key"), null);
    });
  }
});

describe("contact export", () => {
  it("downloads the CSV as text", async () => {
    const csvText = "email,first_name,last_name,unsubscribed,created_at,updated_at,plan\njane@example.com,Jane,,false,2026-12-20T09:00:00Z,2026-12-20T09:00:00Z,pro\n";
    const calls = mockFetch(() => new Response(csvText, { status: 200, headers: { "Content-Type": "text/csv" } }));
    assert.equal(await new Postilon(KEY).contacts.exportCsv(), csvText);
    assert.equal(await new Postilon(KEY).domains.getZoneFile("dom_1"), csvText);
    assert.equal(calls[0].method, "GET");
    assert.equal(calls[0].url, "https://api.postilon.com/v1/contacts/export.csv");
  });
});

describe("email events", () => {
  it("lists them from a cursor", async () => {
    const page = { object: "list", data: [], has_more: false, next_cursor: "cur_1" };
    const calls = mockFetch(() => json(200, page));
    assert.deepEqual(await new Postilon(KEY).emails.listEvents({ after: "cur_1", type: "email.delivered,email.bounced", limit: 1000 }), page);
    assert.equal(calls[0].url, "https://api.postilon.com/v1/emails/events?after=cur_1&type=email.delivered%2Cemail.bounced&limit=1000");
  });
});

describe("email export", () => {
  it("downloads the CSV as text", async () => {
    const csvText = "id,from,to,subject,status,stream,transport,dkim_signed,credits_used,created_at\nmsg_1,a@acme.com,b@example.com,Hi,delivered,transactional,rest_api,true,1,2026-12-20T09:00:00Z\n";
    const calls = mockFetch(() => new Response(csvText, { status: 200, headers: { "Content-Type": "text/csv" } }));
    assert.equal(await new Postilon(KEY).emails.exportCsv(), csvText);
    assert.equal(calls[0].method, "GET");
    assert.equal(calls[0].url, "https://api.postilon.com/v1/emails/export.csv");
    assert.equal(calls[0].body, undefined);

    await new Postilon(KEY).emails.exportCsv({ status: "bounced", days: 30, tag: "category:receipt", template_id: "tmpl_1" });
    assert.equal(calls[1].url, "https://api.postilon.com/v1/emails/export.csv?status=bounced&days=30&tag=category%3Areceipt&template_id=tmpl_1");
    await new Postilon(KEY).broadcasts.exportRecipientsCsv("bc_1");
    assert.equal(calls[2].url, "https://api.postilon.com/v1/broadcasts/bc_1/recipients/export.csv");
  });
});

describe("errors", () => {
  it("throws PostilonError with status, code and message", async () => {
    const message = "Sender domain acme.com is not verified in this workspace.";
    mockFetch(() => json(403, { error: { code: "domain_not_verified", message } }));
    const err = await new Postilon(KEY).emails.send({ from: "a@acme.com", to: "b@example.com", subject: "s" }).catch((e) => e);
    assert.ok(err instanceof PostilonError);
    assert.ok(err instanceof Error);
    assert.equal(err.name, "PostilonError");
    assert.equal(err.status, 403);
    assert.equal(err.code, "domain_not_verified");
    assert.equal(err.message, message);
    assert.equal(err.rateLimitReset, undefined);
  });

  it("passes stream error codes through", async () => {
    for (const [status, code, invoke] of [
      [403, "stream_restricted", (p) => p.emails.send({ from: "a@acme.com", to: "b@example.com", subject: "s", stream: "newsletter" })],
      [409, "stream_exists", (p) => p.streams.create({ name: "receipts" })],
      [409, "stream_in_use", (p) => p.streams.delete("receipts")],
    ]) {
      mockFetch(() => json(status, { error: { code, message: "Refused." } }));
      const err = await invoke(new Postilon(KEY)).catch((e) => e);
      assert.ok(err instanceof PostilonError);
      assert.deepEqual([err.status, err.code], [status, code]);
    }
  });

  it("passes template and reschedule error codes through", async () => {
    for (const [status, code, invoke] of [
      [422, "template_not_published", (p) => p.emails.send({ from: "a@acme.com", to: "b@example.com", template_id: "tmpl_1" })],
      [422, "missing_template_variable", (p) => p.emails.send({ from: "a@acme.com", to: "b@example.com", template_id: "tmpl_1" })],
      [422, "invalid_template_variable", (p) => p.emails.sendBatch({ from: "a@acme.com", template_id: "tmpl_1", batch: [{ to: "b@example.com", variables: { total: "many" } }] })],
      [400, "invalid_scheduled_at", (p) => p.emails.update("msg_1", { scheduled_at: "tomorrow" })],
      [409, "cannot_reschedule", (p) => p.emails.update("msg_1", { scheduled_at: "2026-11-02T09:00:00Z" })],
    ]) {
      mockFetch(() => json(status, { error: { code, message: "Refused." } }));
      const err = await invoke(new Postilon(KEY)).catch((e) => e);
      assert.ok(err instanceof PostilonError);
      assert.deepEqual([err.status, err.code], [status, code]);
    }
  });

  it("parses X-RateLimit-Reset on 429 rate_limit_exceeded", async () => {
    mockFetch(() =>
      json(429, { error: { code: "rate_limit_exceeded", message: "Rate limit of 100 requests per second exceeded." } }, {
        "X-RateLimit-Limit": "100",
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": "1761386404",
      }),
    );
    const err = await new Postilon(KEY).emails.list().catch((e) => e);
    assert.ok(err instanceof PostilonError);
    assert.equal(err.status, 429);
    assert.equal(err.code, "rate_limit_exceeded");
    assert.equal(err.rateLimitReset, 1761386404);
  });

  it("does not set rateLimitReset for daily_limit_reached", async () => {
    mockFetch(() => json(429, { error: { code: "daily_limit_reached", message: "Daily limit reached." } }, { "X-RateLimit-Reset": "1761386404" }));
    const err = await new Postilon(KEY).emails.send({ from: "a@acme.com", to: "b@example.com", subject: "s" }).catch((e) => e);
    assert.equal(err.code, "daily_limit_reached");
    assert.equal(err.rateLimitReset, undefined);
  });

  it("maps a non-JSON error body to http_error", async () => {
    mockFetch(() => new Response("<html>Bad gateway</html>", { status: 502, headers: { "Content-Type": "text/html" } }));
    const err = await new Postilon(KEY).domains.list().catch((e) => e);
    assert.ok(err instanceof PostilonError);
    assert.equal(err.status, 502);
    assert.equal(err.code, "http_error");
    assert.equal(err.message, "HTTP 502");
  });

  it("lets network failures through unchanged", async () => {
    const failure = new TypeError("fetch failed");
    globalThis.fetch = async () => {
      throw failure;
    };
    await assert.rejects(new Postilon(KEY).emails.get("msg_1"), (err) => err === failure);
  });
});

describe("inbound", () => {
  it("lists and gets received email as JSON", async () => {
    const calls = mockFetch(() => json(200, { object: "list", data: [], count: 0, total: 0, has_more: false }));
    const inbound = new Postilon(KEY).inbound;
    await inbound.list({ q: "order", limit: 10 });
    await inbound.get("inb_1");
    assert.equal(calls[0].url, "https://api.postilon.com/v1/inbound?q=order&limit=10");
    assert.equal(calls[1].url, "https://api.postilon.com/v1/inbound/inb_1");
  });

  it("downloads an attachment as bytes and the raw message as text", async () => {
    const bytes = new Uint8Array([0, 255, 1, 128]);
    const calls = mockFetch((call) =>
      call.url.endsWith("/raw")
        ? new Response("Subject: hi\r\n\r\nbody", { headers: { "Content-Type": "message/rfc822" } })
        : new Response(bytes, { headers: { "Content-Type": "application/octet-stream" } })
    );
    const inbound = new Postilon(KEY).inbound;
    assert.deepEqual(await inbound.attachment("inb_1", 0), bytes);
    assert.equal(await inbound.raw("inb_1"), "Subject: hi\r\n\r\nbody");
    assert.equal(calls[0].url, "https://api.postilon.com/v1/inbound/inb_1/attachments/0");
  });

  it("throws PostilonError when the content was deleted", async () => {
    mockFetch(() => json(410, { error: { code: "content_purged", message: "Deleted after 30 days." } }));
    const err = await new Postilon(KEY).inbound.attachment("inb_1", 0).catch((e) => e);
    assert.ok(err instanceof PostilonError);
    assert.equal(err.status, 410);
    assert.equal(err.code, "content_purged");
  });

  it("turns inbound on through domains.update", async () => {
    const calls = mockFetch(() => json(200, { id: "dom_1", inbound_domain: "reply.acme.com" }));
    await new Postilon(KEY).domains.update("dom_1", { inbound_domain: "reply.acme.com" });
    assert.equal(calls[0].method, "PATCH");
    assert.deepEqual(calls[0].body, { inbound_domain: "reply.acme.com" });
  });
});

describe("idempotency on events and inboxes", () => {
  for (const [name, invoke, path, body] of [
    ["events.send", (p) => p.events.send({ event: "user.created", email: "steve@example.com", payload: { plan: "pro" } }, { idempotencyKey: "signup-usr_123" }), "/v1/events/send", { event: "user.created", email: "steve@example.com", payload: { plan: "pro" } }],
    ["inboxes.send", (p) => p.inboxes.send("ibx_1", { to: "jane@example.com", subject: "Hello", text: "Hi" }, { idempotencyKey: "signup-usr_123" }), "/v1/inboxes/ibx_1/emails", { to: "jane@example.com", subject: "Hello", text: "Hi" }],
    ["inboxes.forward", (p) => p.inboxes.forward("ibx_1", "thr_1", "inb_1", { to: "ops@acme.com", text: "FYI" }, { idempotencyKey: "signup-usr_123" }), "/v1/inboxes/ibx_1/threads/thr_1/emails/inb_1/forward", { to: "ops@acme.com", text: "FYI" }],
    ["inboxes.reply", (p) => p.inboxes.reply("ibx_1", "thr_1", "inb_1", { text: "Thanks", reply_all: true }, { idempotencyKey: "signup-usr_123" }), "/v1/inboxes/ibx_1/threads/thr_1/emails/inb_1/reply", { text: "Thanks", reply_all: true }],
  ]) {
    it(`${name} sends Idempotency-Key`, async () => {
      const calls = mockFetch(() => json(202, { ok: true }));
      assert.deepEqual(await invoke(new Postilon(KEY)), { ok: true });
      const [call] = calls;
      assert.equal(call.method, "POST");
      assert.equal(call.url, `https://api.postilon.com${path}`);
      assert.deepEqual(call.body, body);
      assert.equal(call.headers.get("idempotency-key"), "signup-usr_123");
    });
  }

  it("leaves out Idempotency-Key when none is given", async () => {
    const calls = mockFetch(() => json(202, {}));
    const p = new Postilon(KEY);
    await p.events.send({ event: "user.created", email: "steve@example.com" });
    await p.inboxes.reply("ibx_1", "thr_1", "inb_1", { text: "Thanks" });
    assert.equal(calls[0].headers.get("idempotency-key"), null);
    assert.equal(calls[1].headers.get("idempotency-key"), null);
  });
});

describe("contact imports", () => {
  it("sends the CSV and options as multipart/form-data", async () => {
    const calls = mockFetch(() => json(201, { id: "imp_1", status: "completed" }));
    const res = await new Postilon(KEY).contacts.import({
      file: "Email,Plan\njane@example.com,pro\n",
      filename: "people.csv",
      column_map: { email: "Email", properties: { plan: "Plan" } },
      on_conflict: "skip",
      segments: [{ id: "seg_1" }],
      topics: [{ id: "top_1", subscription: "opt_in" }],
    });
    assert.deepEqual(res, { id: "imp_1", status: "completed" });
    const [call] = calls;
    assert.equal(call.method, "POST");
    assert.equal(call.url, "https://api.postilon.com/v1/contacts/imports");
    assert.equal(call.headers.get("content-type"), null); // fetch sets the multipart boundary
    assert.ok(call.body instanceof FormData);
    const file = call.body.get("file");
    assert.equal(file.name, "people.csv");
    assert.equal(await file.text(), "Email,Plan\njane@example.com,pro\n");
    assert.deepEqual(JSON.parse(call.body.get("column_map")), { email: "Email", properties: { plan: "Plan" } });
    assert.equal(call.body.get("on_conflict"), "skip");
    assert.deepEqual(JSON.parse(call.body.get("segments")), [{ id: "seg_1" }]);
    assert.deepEqual(JSON.parse(call.body.get("topics")), [{ id: "top_1", subscription: "opt_in" }]);
  });

  it("sends bytes with a default filename and leaves out unset fields", async () => {
    const calls = mockFetch(() => json(201, {}));
    await new Postilon(KEY).contacts.import({ file: new TextEncoder().encode("email\njane@example.com\n") });
    const form = calls[0].body;
    assert.equal(form.get("file").name, "contacts.csv");
    assert.equal(await form.get("file").text(), "email\njane@example.com\n");
    assert.deepEqual([...form.keys()], ["file"]);
  });

  it("passes the multipart body to fetch as is", async () => {
    let sent;
    globalThis.fetch = async (_url, init) => {
      sent = init.body;
      return json(201, {});
    };
    await new Postilon(KEY).contacts.import({ file: new Blob(["email\n"]) });
    assert.ok(sent instanceof FormData);
  });
});

describe("marketing errors", () => {
  it("passes audience, broadcast and automation error codes through", async () => {
    for (const [status, code, invoke] of [
      [403, "marketing_limit_reached", (p) => p.contacts.create({ email: "jane@example.com" })],
      [409, "already_exists", (p) => p.contacts.create({ email: "jane@example.com" })],
      [402, "card_required", (p) => p.broadcasts.send("bc_1")],
      [409, "broadcast_not_editable", (p) => p.broadcasts.update("bc_1", { subject: "Hi" })],
      [409, "automation_active", (p) => p.automations.update("aut_1", { steps: [] })],
      [409, "run_not_cancellable", (p) => p.automations.cancelRun("aut_1", "run_1")],
      [422, "validation_error", (p) => p.automations.retryRun("aut_1", "run_1")],
      [402, "card_required", (p) => p.automations.retryRun("aut_1", "run_1")],
      [429, "marketing_limit_reached", (p) => p.automations.retryRun("aut_1", "run_1")],
      [422, "validation_error", (p) => p.events.send({ event: "user.created", email: "jane@example.com", payload: { plan: 1 } })],
      [403, "inbox_limit_reached", (p) => p.inboxes.create({ email_address: "d@reply.acme.com" })],
      [403, "live_key_required", (p) => p.inboxes.send("ibx_1", { to: "jane@example.com", subject: "s", text: "t" })],
    ]) {
      mockFetch(() => json(status, { error: { code, message: "Refused." } }));
      const err = await invoke(new Postilon(KEY)).catch((e) => e);
      assert.ok(err instanceof PostilonError, code);
      assert.deepEqual([err.status, err.code], [status, code]);
    }
  });
});
