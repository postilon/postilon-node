# @postilon/node

Node.js client for the [Postilon](https://postilon.com) transactional email API. Typed, no required dependencies, ESM and CommonJS. Needs Node.js 18 or later (it uses the built-in `fetch`).

Full API documentation: [postilon.com/docs](https://postilon.com/docs).

## Install

```bash
npm install @postilon/node
```

## Send an email

Create an API key in the dashboard under **API Keys**, and keep it in an environment variable.

```ts
import { Postilon } from "@postilon/node";

const postilon = new Postilon(process.env.POSTILON_API_KEY!);

const email = await postilon.emails.send({
  from: "Acme <hello@acme.com>",
  to: "jane@example.com",
  subject: "Your sign-in code",
  html: "<p>Your code is <strong>482913</strong>.</p>",
  text: "Your code is 482913.",
});
// { id: "msg_…", status: "queued", … }
```

`send` takes every field of [`POST /v1/emails`](https://postilon.com/docs/sending): `cc`, `bcc`, `reply_to` (one address or a list), `headers`, `tags`, `attachments` (Base64 `content`, a `file_id` from `postilon.files.upload`, or the URL of a file in `path`), `template_id` with `variables` (strings or numbers) or, as in Resend, `template: { id, variables }`, `scheduled_at` and `stream`. CommonJS works too: `const { Postilon } = require("@postilon/node")`.

The client also covers `emails.sendBatch`, `get`, `list`, `update` (reschedule), `cancel`, `resend` ([send an email again](https://postilon.com/docs/sending#send-an-email-again)), `check` ([problems in an email](https://postilon.com/docs/sending#check-before-sending)), `validate` ([whether an address can receive mail](https://postilon.com/docs/sending#validate-an-address); 40 credits), `validateBatch` (up to 100 addresses), `share` ([a link that shows the email for 48 hours](https://postilon.com/docs/sending#share-an-email)) and `exportCsv`; `domains` (`create` takes Resend's `custom_return_path`, the return path's subdomain; `getConnectLink` and `getZoneFile` add the records at the DNS provider; `getDmarcReport` tells [who sends in the domain's name](https://postilon.com/docs/domains#dmarc-reports); with the [tracking subdomain](https://postilon.com/docs/domains#custom-tracking-domain): `getTracking`, `setTracking`, `verifyTracking`, `deleteTracking`), `templates`, `files`, `suppressions` (with `import` and `exportCsv` for [a list as CSV](https://postilon.com/docs/suppressions#import-and-export-a-list)), `webhooks` (with `replayFailed` after an outage and `rotateSecret` to [change the signing secret](https://postilon.com/docs/webhooks#change-the-secret)), `inbound`, [`forwardingRules`](https://postilon.com/docs/inbound#forwarding), `streams` and `analytics.get`; the Audience (`contacts`, `contactProperties`, `segments`, `topics`, [`forms`](https://postilon.com/docs/forms), `marketing` with the [limit per contact](https://postilon.com/docs/broadcasts#limit-per-contact)), `broadcasts`, `automations` and `events`; `inboxes`; and `apiKeys`, `credits`, `workspaces.usage` and `workspaces.listAuditLog` ([who changed what](https://postilon.com/docs/api#audit-log)).

## React Email

Give a React component as `react` in place of `html`, in `emails.send`, `emails.sendBatch`, `broadcasts.create` and `broadcasts.update`. It needs one more package:

```bash
npm install @react-email/render
```

```jsx
await postilon.emails.send({
  from: "Acme <hello@acme.com>",
  to: "jane@example.com",
  subject: "Welcome",
  react: <Welcome name="Jane" />,
});
```

The SDK renders it to `html`, and to `text` unless you give your own.

## Batch

`emails.sendBatch` sends up to 1,000 emails, by default all or nothing. As in Resend, give a list of emails, each with every field of `send` except `attachments`:

```ts
const { data } = await postilon.emails.sendBatch([
  { from: "Acme <hello@acme.com>", to: "jane@example.com", subject: "Your receipt", html: "<p>Thanks.</p>" },
  { from: "Acme <news@acme.com>", to: "omar@example.com", template_id: "tmpl_1", variables: { name: "Omar" }, scheduled_at: "tomorrow at 9am" },
]);
```

`data` has an `id` per email, in order. An object with shared content and a `batch` of recipients works too: `sendBatch({ from, subject, html, batch: [{ to, variables, scheduled_at }] })`.

With `batchValidation: "permissive"`, as in Resend, an email that fails a check is left out and the others are sent. `errors` says which (`index`, from 0) and why, and `data` holds only the accepted ones:

```ts
const { data, errors } = await postilon.emails.sendBatch(emails, { batchValidation: "permissive", idempotencyKey: "digest-2026-12-22" });
for (const { index, message } of errors ?? []) console.warn(emails[index].to, message);
```

## Scheduling

With `scheduled_at`, an RFC 3339 time or a phrase such as `in 1 hour` or `tomorrow at 9am` (as in Resend; also per email in `sendBatch`), the email waits as `scheduled`, at most 30 days ahead. Until it goes out, `emails.update` moves it to another time in the future, and `emails.cancel` cancels it:

```ts
const email = await postilon.emails.send({ from: "hello@acme.com", to: "jane@example.com", subject: "Reminder", text: "See you.", scheduled_at: "2026-11-01T09:00:00Z" });
await postilon.emails.update(email.id, { scheduled_at: "2026-11-02T09:00:00Z" });
```

A time that is neither, not in the future, or more than 30 days ahead fails with `400 invalid_scheduled_at`; an email that is no longer `scheduled` with `409 cannot_reschedule`.

## Templates

Editing a [template](https://postilon.com/docs/sending#templates) changes its draft; emails are sent with the version last published. `status` is `draft` until the first publish, then `published`, and `has_unpublished_versions` says whether the draft differs from what is sent:

```ts
const template = await postilon.templates.create({
  name: "Order shipped",
  subject_template: "Order {{ order_id }} is on its way",
  html_template: "<p>Hi {{ name }}, your order of {{ total }} items has shipped.</p>",
  variables: [
    { key: "name", type: "string", fallback_value: "there" },
    { key: "order_id", type: "string", fallback_value: null },
    { key: "total", type: "number", fallback_value: null },
  ],
});
await postilon.templates.publish(template.id);

await postilon.emails.send({ from: "shop@acme.com", to: "jane@example.com", template_id: template.id, variables: { order_id: "A-1001", total: 3 } });
```

A declared variable without a `fallback_value` must be sent (`422 missing_template_variable`), and a `number` variable takes a number (`422 invalid_template_variable`). A `list` variable takes an array, for [`{{#each}}`](https://postilon.com/docs/sending#conditions-and-lists). Sending with a template never published fails with `422 template_not_published`. `templates` also has `list`, `get`, `update` (the draft), `duplicate` (a new draft named "… (copy)") and `delete`. A template's optional `alias` (such as `reset-password`, set in `create` or `update`; `null` removes it) works wherever its ID does: in `template_id`, `template.id` and every `templates` method. Its `translations` hold the content in other languages, and `language` in `send` (such as `id` or `pt-BR`) chooses one. Templates can share a header and footer: create a [layout](https://postilon.com/docs/sending#layouts) with `type: "layout"` and `{{ @content }}` in its HTML, and give its ID as their `layout_id`.

## Streams

Streams keep kinds of email apart, such as receipts and a newsletter, each with its own suppressions. Every workspace has the `transactional` stream, which cannot be changed or deleted. A stream name is 1 to 32 lowercase letters, digits or hyphens:

```ts
await postilon.streams.create({ name: "receipts", description: "Order receipts" });

await postilon.emails.send({ from: "billing@acme.com", to: "jane@example.com", subject: "Receipt", text: "Thanks.", stream: "receipts" });
await postilon.emails.list({ stream: "receipts" });
await postilon.suppressions.create({ email_address: "jane@example.com", reason: "unsubscribe", stream: "receipts" });
```

Without `stream`, an email goes in the API key's stream, or else in `transactional`; `sendBatch` with shared content takes one `stream` for the whole batch. A key bound to a stream can send only in it (`403 stream_restricted`). A suppression without `stream` applies to every stream. Emails and email webhook events carry their `stream`. `streams` also has `list`, `get(name)`, `update(name, { description })` and `delete(name)`, which fails with `409 stream_in_use` while an active API key sends in the stream.

## Test keys

`ps_test_…` keys are for development: emails are accepted, rendered and reported like real ones, but nothing is delivered and nothing counts toward your plan, and any `from` address works. `ps_live_…` keys send real mail from a [verified domain](https://postilon.com/docs/domains). The SDK treats both the same.

## Idempotency

Pass an idempotency key, such as the order or event ID the email is for, so a retried request never sends twice. It is sent as the `Idempotency-Key` header:

```ts
await postilon.emails.send(
  { from: "billing@acme.com", to: "jane@example.com", subject: "Receipt for order #123", text: "Thanks." },
  { idempotencyKey: "receipt-order-123" },
);
```

A retry with the same key and body returns the original response. The same key with a different body fails with `409 idempotency_key_reused`, so use one key per email.

## Errors

When the API answers with an error, the promise rejects with a `PostilonError` carrying the HTTP `status`, the `code` and the `message` ([list of codes](https://postilon.com/docs/errors)). Network failures reject with the error `fetch` threw.

```ts
import { PostilonError } from "@postilon/node";

try {
  await postilon.emails.send({ from: "hello@acme.com", to: "jane@example.com", subject: "Hi", text: "Hi" });
} catch (err) {
  if (err instanceof PostilonError && err.code === "rate_limit_exceeded") {
    // err.rateLimitReset: when the window resets, in Unix seconds (X-RateLimit-Reset)
  } else if (err instanceof PostilonError) {
    console.error(err.status, err.code, err.message); // 403 domain_not_verified …
  } else {
    throw err;
  }
}
```

A workspace can make 100 requests per second; use `emails.sendBatch` for many emails at once. `429 daily_limit_reached` means the daily sending limit is reached, and retrying within the second will not help. Streams add `403 stream_restricted`, `409 stream_exists` and `409 stream_in_use`. An error response that is not JSON (from a proxy, say) gets the code `http_error`.

## Pagination

Lists return `{ object: "list", data, count, total, has_more }` and take `limit` (default 100, at most 1000) and `offset`, newest first:

```ts
let offset = 0;
for (;;) {
  const page = await postilon.emails.list({ status: "bounced", limit: 100, offset });
  for (const email of page.data) console.log(email.id, email.to);
  if (!page.has_more) break;
  offset += page.count;
}
```

To copy the events of all emails into a warehouse, go on from the last cursor on each run ([guide](https://postilon.com/docs/log-tools#a-warehouse)):

```ts
let after = await loadCursor(); // undefined the first time
for (;;) {
  const page = await postilon.emails.listEvents({ after, limit: 1000 });
  await store(page.data);
  after = page.next_cursor ?? undefined;
  await saveCursor(after);
  if (!page.has_more) break;
}
```

## API keys and credits

Create, list, pause, resume, revoke and delete API keys. The `token` of a new key is shown only once, so store it right away:

```ts
const { api_key, token } = await postilon.apiKeys.create({ name: "Billing service", scope: "sending_access", stream: "receipts" });

const sent = await postilon.emails.list({ api_key_id: api_key.id }); // emails this key sent
await postilon.apiKeys.pause(api_key.id); // stops it until resume()
await postilon.apiKeys.revoke(api_key.id); // stops it for good
```

`create` also takes `environment` (`live` or `test`), `expires_in_days` and `domain_id`, which lets the key send only from that domain. With `scope: "custom"`, `permissions` such as `{ emails: "write", domains: "read" }` open only those [parts of the API](https://postilon.com/docs/api#key-permissions). A key cannot create one that may do more than itself (`403 insufficient_scope`).

`postilon.credits.get()` returns the `plan` with its `emails` and `used` this month, the `credit_balance` for emails beyond it, the `next_expiry` and `live_sent_24h`; `credits.listLedger({ limit, offset })` lists every change of the balance, newest first. Plans and credits are bought in the dashboard. `postilon.workspaces.usage()` returns the domains and members against the workspace's limits, and `emails.exportCsv()` every email of the workspace as CSV text.

## Verify webhooks

Each webhook request carries `X-Postilon-Signature: t=<unix>,v1=<hex>`. Verify it against the **raw** body, before any JSON parsing, with the endpoint's signing secret (`whsec_…`, returned when the endpoint is created). Signatures older than 5 minutes are refused; change that with `{ toleranceSeconds }`.

```ts
import express from "express";
import { verifyWebhookSignature, type WebhookEvent } from "@postilon/node";

const app = express();

app.post("/webhooks/postilon", express.raw({ type: "application/json", limit: "2mb" }), (req, res) => {
  const ok = verifyWebhookSignature(req.body, req.get("X-Postilon-Signature"), process.env.POSTILON_WEBHOOK_SECRET!);
  if (!ok) return res.sendStatus(400);

  const event = JSON.parse(req.body.toString("utf8")) as WebhookEvent;
  if (event.type === "email.bounced") {
    // event.data.recipient bounced
  }
  res.sendStatus(200);
});
```

Besides the email events, webhooks can subscribe to [inbox events](https://postilon.com/docs/webhooks#inbox-events): `inbox.created`, `inbox.updated`, `inbox.deleted`, `inbox.thread.created`, `inbox.email.received`, `inbox.email.sent`, `inbox.thread.folder.updated`, `inbox.thread.read.updated`, `inbox.thread.labels.updated`, `inbox.thread.assigned`, `inbox.thread.unassigned` and the drafts' `inbox.draft.created`, `inbox.draft.updated`, `inbox.draft.deleted` and `inbox.draft.sent`. `WebhookEvent` types each one's `data`; `subscribed_events: ["*"]` gets every type, including those added later.

```ts
if (event.type === "inbox.email.received") {
  // event.data.thread is the thread, event.data.email the message without its html and text
}
```

`postilon.webhooks.verifySignature(...)` is the same function. Answer with a `2xx` within 8 seconds and do slow work afterwards. Events can arrive more than once and out of order, so use the event `id` to ignore duplicates. See [Webhooks](https://postilon.com/docs/webhooks).

## Contacts and broadcasts

Contacts, [properties, segments and topics](https://postilon.com/docs/audience) choose who a [broadcast](https://postilon.com/docs/broadcasts) goes to. Get, change or delete a contact by its ID or email address:

```ts
const segment = await postilon.segments.create({ name: "Customers" });
await postilon.contactProperties.create({ key: "plan", type: "string", fallback_value: "free" });

await postilon.contacts.create({ email: "jane@example.com", first_name: "Jane", properties: { plan: "pro" }, segments: [{ id: segment.id }] });
await postilon.contacts.update("jane@example.com", { properties: { plan: null } }); // null removes a value

// A CSV with a header row: its text, bytes or a Blob. All or nothing.
const result = await postilon.contacts.import({ file: csvText, column_map: { email: "Email", first_name: "First name" } });
// { created, updated, skipped, invalid, suppressed, … }
```

A segment with `conditions` is [dynamic](https://postilon.com/docs/audience#dynamic-segments): it holds the contacts that meet them, kept up to date as contacts change.

```ts
const conditions = { type: "rule", field: "contact.properties.plan", operator: "eq", value: "pro" } as const;
const { contact_count } = await postilon.segments.preview(conditions); // how many match now
await postilon.segments.create({ name: "Pro customers", conditions });
```

A broadcast starts as a draft. `send` sends it now, or at `scheduled_at` (up to 30 days ahead); `test` sends it to up to 5 addresses first:

```ts
const broadcast = await postilon.broadcasts.create({
  name: "December news",
  from: "Acme <news@acme.com>",
  subject: 'What is new, {{ contact.first_name | "friend" }}',
  segment_id: segment.id,
  html: '<p>Hi!</p><p><a href="{{ unsubscribe_url }}">Unsubscribe</a></p>',
});
await postilon.broadcasts.test(broadcast.id, { to: ["you@acme.com"] });
await postilon.broadcasts.send(broadcast.id, { scheduled_at: "2026-12-24T09:00:00+07:00" });
```

`ab_test` on `create` or `update` tries up to three other senders, subjects, preview texts or contents on part of the segment first ([A/B tests](https://postilon.com/docs/broadcasts#a-b-tests)); `chooseWinner(id, { winner: "b" })` ends the test early. `translations` holds the content [in other languages](https://postilon.com/docs/broadcasts#languages). `broadcasts` also has `list`, `get` (with `stats` once sent), `update`, `delete`, `cancel`, `duplicate`, `listRecipients` and `exportRecipientsCsv` (every email of it as CSV text). A scheduled broadcast that the plan no longer allows when its time comes goes back to draft with `status_reason`. `postilon.marketing.usage()` reports contacts and emails against the plan, and `marketing.updateSettings({ postal_address })` sets the address every broadcast shows.

## Template editor in your product

On a Scale plan, let one of your own customers edit a template inside your product. Make a session on your server and show its `url` in an iframe ([guide](https://postilon.com/docs/embedded-editor)):

```ts
const session = await postilon.templates.createEditorSession("tmpl_…", {
  origins: ["https://app.acme.com"],
  customer: "shop_1",
});
```

## Automations and events

An [automation](https://postilon.com/docs/automations) sends marketing email when something happens to a contact. Send the custom event from your app; an idempotency key, such as your own record's ID, makes a retry start no new runs:

```ts
await postilon.events.send(
  { event: "user.created", email: "steve@example.com", payload: { plan: "pro" } },
  { idempotencyKey: "signup-usr_123" },
);
// { object: "event", event: "user.created", runs_started: 1 }
```

Name the contact with `email` or `contact_id`, not both. `automations` has `create`, `list`, `get`, `update`, `delete`, `activate`, `pause`, `testStep`, `listRuns`, `getRun`, `cancelRun` and `retryRun`; `events` has `create`, `list`, `get`, `update` (its `schema`) and `delete`.

A condition step can split the run into [branches](https://postilon.com/docs/automations#branches), and `testStep` sends one email step, in any branch, as a test before you activate:

```ts
const automation = await postilon.automations.create({
  name: "Welcome series",
  trigger: { type: "event", event_name: "user.created" },
  steps: [
    {
      key: "is_pro",
      type: "condition",
      config: { type: "rule", field: "event.plan", operator: "eq", value: "pro" },
      branches: {
        condition_met: [{ key: "pro_welcome", type: "send_email", config: { from: "Acme <hello@news.acme.com>", subject: "Welcome to Pro", html: "<p>...</p>" } }],
        condition_not_met: [
          { key: "wait", type: "delay", config: { duration: "3 days" } },
          { key: "upgrade", type: "send_email", config: { from: "Acme <hello@news.acme.com>", subject: "Three things Pro does", html: "<p>...</p>" } },
        ],
      },
    },
  ],
});
await postilon.automations.testStep(automation.id, "upgrade", { to: ["you@acme.com"], payload: { plan: "free" } });
// { sent: 1, email_ids: ["..."] }
```

A run's `steps` give the `branch` each condition with branches took.

Two steps [change the contact](https://postilon.com/docs/automations#add-to-segment-and-update-contact) instead of sending email: `add_to_segment` adds it to a segment, and `contact_update` changes it as `contacts.update` does (`properties` are merged, and `null` removes one):

```ts
steps: [
  { key: "join_customers", type: "add_to_segment", config: { segment_id: "seg_..." } },
  { key: "mark_onboarded", type: "contact_update", config: { properties: { plan: "pro", trial_ends: null } } },
],
```

In a run, such a step has the `segment_id` it added the contact to, or the `changes` it made, such as `{ properties: { plan: "pro" } }`. One that changes nothing completes with the `reason` `already_in_segment` or `no_change`; one whose segment or property was deleted fails the run (`segment_not_found`, `property_not_found`, `property_type_mismatch`).

Any `contact_update` value can be a [variable](https://postilon.com/docs/automations#add-to-segment-and-update-contact) read when the step runs, such as `{ var: "event.plan" }` or `{ var: "contact.first_name" }`. Three more steps send no email: [`topic_update`](https://postilon.com/docs/automations#update-topic-subscription) opts the contact in to or out of a topic, [`skip_repeats`](https://postilon.com/docs/automations#skip-repeats) ends the run (`skipped`, `skip_repeats`) when the contact already went through it, and [`contact_delete`](https://postilon.com/docs/automations#delete-contact) deletes the contact and ends the run:

```ts
steps: [
  { key: "once", type: "skip_repeats", config: { skip: "for", duration: "7 days" } },
  { key: "save_plan", type: "contact_update", config: { properties: { plan: { var: "event.plan" } } } },
  { key: "stop_tips", type: "topic_update", config: { topic_id: "top_...", subscription: "opt_out" } },
],
```

A [`wait_for_event`](https://postilon.com/docs/automations#wait-for-an-event) step waits until the contact receives the event, or until `timeout`; the run keeps the payload in `wait_events`, which a condition after it reads:

```ts
steps: [
  { key: "wait_payment", type: "wait_for_event", config: { event_name: "payment.succeeded", timeout: "3 days" } },
  {
    key: "paid",
    type: "condition",
    config: { type: "rule", field: "wait_events.payment.succeeded", operator: "exists" },
    branches: { condition_met: [/* ... */], condition_not_met: [/* ... */] },
  },
],
```

While it waits, the run's step has `status: "waiting"`, the `event_name` and the time it waits `until`; afterwards the `reason` `received` or `timed_out`. `retryRun` retries a `failed` run as a new run (once, within 30 days, if it sent no email) or a `quota_exceeded` run at once, and answers the run that goes on; the new run has `retry_of`, the failed one `retried_run_id`. It can send real email:

```ts
const run = await postilon.automations.retryRun("aut_...", "run_...");
```

[Exit events](https://postilon.com/docs/automations#exit-events) end a contact's run early, wherever it is, with the status `exited`:

```ts
await postilon.automations.update("aut_...", {
  exit_events: [{ event_name: "order.paid", filter_rule: { type: "rule", field: "event.cart_id", operator: "eq", value: { var: "event.cart_id" } } }],
});
```

## Inboxes

An [inbox](https://postilon.com/docs/inboxes) keeps the mail to one address on an inbound domain in threads. Name an inbox by its ID or address. Sending needs a live key, and takes an idempotency key like `emails.send`:

```ts
const inbox = await postilon.inboxes.create({ email_address: "support@reply.acme.com", name: "Support", from_name: "Acme Support" });

const threads = await postilon.inboxes.listThreads(inbox.id, { folders: ["inbox"], read: false });
for (const thread of threads.data) {
  const messages = await postilon.inboxes.listThreadEmails(inbox.id, thread.id);
  const last = messages.data.at(-1)!;
  await postilon.inboxes.reply(inbox.id, thread.id, last.id, { text: "Thanks, we are on it." }, { idempotencyKey: `reply-${last.id}` });
  await postilon.inboxes.updateThread(inbox.id, thread.id, { read: true, folder: "archive" });
}
```

`inboxes.send(inbox, { to, subject, html })` starts a new thread. Threads can also be searched (`searchThreads` with `query`), labelled (`addThreadLabels`, `setThreadLabels`, `removeThreadLabel`, and `createLabel`, `listLabels`, `updateLabel`, `deleteLabel`), assigned to a member (`updateThread` with `assignee_email`) and moved to the trash (`deleteThread`). `forward` sends a message of a thread on with its attachments.

A [draft](https://postilon.com/docs/inboxes#drafts) is a reply or a new email that the team, or a person checking what your agent wrote, can change before it is sent:

```ts
const draft = await postilon.inboxes.createDraft(inbox.id, { thread_id: thread.id, reply_to_email_id: last.id, text: "We refunded one of the two charges." });
await postilon.inboxes.sendDraft(inbox.id, draft.id);
```

Drafts also have `listDrafts`, `getDraft`, `updateDraft` and `deleteDraft`. `addDraftAttachment(inbox, draftId, { filename, content })` attaches a file (`content` in Base64) and `deleteDraftAttachment` removes one. Give `updateDraft` and `sendDraft` the `updated_at` you last read as `expected_updated_at`, and a draft that someone changed since answers `409 draft_changed` instead.

## Receive email

Turn on inbound for a verified domain (or a subdomain of it), and add the MX record it returns:

```ts
const domain = await postilon.domains.update("dom_…", { inbound_domain: "reply.acme.com" });
// domain.inbound_record: { type: "MX", name: "reply.acme.com", value: "inbound-smtp.us-east-1.amazonaws.com", priority: 10, … }
```

Each message then reaches your webhooks as `email.received`, with its text and HTML (up to 256 KB), attachment list, SPF, DKIM and DMARC results and a `spam` flag. Narrow on `event.type === "email.received"` to get `event.data` typed. Read received email with `postilon.inbound.list`, `get`, `attachment(id, index)` (a `Uint8Array`) and `raw(id)` (the message as received). See [Inbound email](https://postilon.com/docs/inbound).

## License

MIT, see [LICENSE](./LICENSE).
