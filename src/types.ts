// Request and response shapes of the Postilon API (https://postilon.com/docs/api).
// Field names are the API's own, in snake_case. Times are RFC 3339 strings in UTC.

/** Paging for every list: newest first, `limit` defaults to 100 (at most 1000). */
export interface ListParams {
  limit?: number;
  offset?: number;
}

/** One page of a list. Ask for the next with `offset + count` while `has_more` is true. */
export interface List<T> {
  object: "list";
  data: T[];
  /** Items in this page. */
  count: number;
  /** Items that match in all. */
  total: number;
  has_more: boolean;
}

export interface Deleted {
  deleted: true;
}

// Emails

export type EmailStatus =
  | "scheduled"
  | "queued"
  | "sent"
  | "delivered"
  | "opened"
  | "clicked"
  | "bounced"
  | "complained"
  | "suppressed"
  | "failed"
  | "canceled";

export interface Tag {
  name: string;
  value: string;
}

/** A file sent inline, its `content` encoded in Base64. */
export interface InlineAttachment {
  filename: string;
  content_type: string;
  content: string;
}

/** A file uploaded earlier with `files.upload`. */
export interface FileAttachment {
  file_id: string;
  filename?: string;
  content_type?: string;
}

export type Attachment = InlineAttachment | FileAttachment;

export interface SendEmailParams {
  /** `hello@acme.com` or `Acme <hello@acme.com>`. With a live key, the domain must be verified. */
  from: string;
  to: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
  /** Required unless a template is set. */
  subject?: string;
  html?: string;
  text?: string;
  /** One address or a list of up to 10. */
  reply_to?: string | string[];
  /** Renders the template's published version: its ID or its alias. */
  template_id?: string;
  /** Values for `{{ variable }}` placeholders, as strings or numbers. */
  variables?: Record<string, string | number>;
  /** Resend's form of `template_id` and `variables`; give one form or the other. */
  template?: TemplateRef;
  attachments?: Attachment[];
  /** Extra email headers, such as `{ "X-Entity-Ref-ID": "order-123" }`. */
  headers?: Record<string, string>;
  tags?: Tag[];
  /** When to send: an RFC 3339 time such as `2026-11-01T09:00:00Z`, or a phrase such as `in 1 hour` or `tomorrow at 9am`. */
  scheduled_at?: string;
  /** The sending stream. Left out: the API key's stream, else `transactional`. */
  stream?: string;
  /** `false` deletes the content right after sending instead of after 30 days. Default `true`. */
  store_content?: boolean;
}

/** A template to send with, as Resend's `template`: a Postilon template ID or alias and its variables. */
export interface TemplateRef {
  /** The template's ID or its alias. */
  id: string;
  variables?: Record<string, string | number>;
}

export interface SendEmailOptions {
  /**
   * Sent as the `Idempotency-Key` header. A retry with the same key and body returns the
   * original response instead of sending again; the same key with a different body fails
   * with `409 idempotency_key_reused`.
   */
  idempotencyKey?: string;
}

export interface SendEmailResponse {
  id: string;
  status: "queued" | "scheduled";
  from: string;
  to: string[];
  environment: "live" | "test";
  credits_used: number;
  scheduled_at: string | null;
  created_at: string;
}

export interface SendBatchParams {
  from: string;
  /** One address or a list of up to 10, for every email. */
  reply_to?: string | string[];
  subject?: string;
  html?: string;
  text?: string;
  template_id?: string;
  /** Resend's form of `template_id`; the variables go on each item of `batch`. */
  template?: { id: string };
  /** The sending stream for the whole batch. Left out: the API key's stream, else `transactional`. */
  stream?: string;
  /** 1 to 100 emails, each with its own recipient, variables and optional send time. */
  batch: Array<{
    to: string;
    variables?: Record<string, string | number>;
    /** When to send this email: an RFC 3339 time, or a phrase such as `in 1 hour` or `tomorrow at 9am`. */
    scheduled_at?: string;
  }>;
}

/** One email of a batch sent as a list, as Resend's batch send: `SendEmailParams` without attachments. */
export type SendBatchEmail = Omit<SendEmailParams, "attachments">;

export interface SendBatchResponse {
  object: "batch_result";
  count: number;
  data: Array<{ id: string; to: string; status: "queued" | "scheduled" }>;
}

export interface ListEmailsParams extends ListParams {
  status?: EmailStatus;
  /** Searches the subject, ID, sender and recipients. */
  q?: string;
  source?: "api" | "smtp";
  /** Only emails sent in this stream. */
  stream?: string;
  /** Only emails sent with this API key, through the API or the SMTP relay. */
  api_key_id?: string;
  /** Only emails created in the last N days. */
  days?: number;
}

/** Reschedules a `scheduled` email. */
export interface UpdateEmailParams {
  /** A time in the future: RFC 3339 such as `2026-11-02T09:00:00Z`, or a phrase such as `in 2 hours`. */
  scheduled_at: string;
}

export interface EmailEvent {
  id: string;
  email_id: string;
  event_type: string;
  recipient: string;
  metadata?: Record<string, string>;
  occurred_at: string;
}

export interface Email {
  id: string;
  workspace_id: string;
  from: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  reply_to?: string;
  subject: string;
  /** The content is deleted 30 days after the email was created, or right after sending with `store_content: false`; `content_purged_at` then says when. */
  html?: string;
  text?: string;
  attachments?: Attachment[];
  variables?: Record<string, string>;
  headers?: Record<string, string>;
  template_id?: string;
  tags?: Tag[];
  status: EmailStatus;
  /** The `Message-ID` header recipients see, once sent. */
  message_id?: string;
  environment: "live" | "test";
  transport: "rest_api" | "rest_api_batch" | "smtp_relay";
  source: "api" | "smtp";
  /** The sending stream, such as `transactional`. */
  stream: string;
  credits_used: number;
  /** The API key that sent it; absent for emails sent from the dashboard and broadcasts. */
  api_key_id?: string;
  dkim_signed: boolean;
  events: EmailEvent[];
  scheduled_at?: string;
  sent_at?: string;
  delivered_at?: string;
  created_at: string;
  content_purged_at?: string;
}

// Domains

export interface DnsRecord {
  type: string;
  name: string;
  value: string;
  priority?: number;
  purpose: string;
  status: "pending" | "verified";
  /** False for a recommended record (DMARC), which is not needed to verify the domain. */
  required: boolean;
}

export interface Domain {
  id: string;
  workspace_id: string;
  domain_name: string;
  status: "pending" | "verified" | "failed";
  dkim_selector: string;
  dkim_public_key: string;
  dmarc_record: string;
  return_path_domain: string;
  dns_records: DnsRecord[];
  open_tracking_enabled: boolean;
  click_tracking_enabled: boolean;
  /** The domain (or its subdomain) that receives email; empty while inbound is off. */
  inbound_domain: string;
  /** The MX record the inbound domain needs; on a single domain while inbound is on. */
  inbound_record?: DnsRecord;
  /** Who hosts its DNS, such as `Cloudflare` or `Route 53`, detected from its NS records; empty until detected. */
  dns_provider: string;
  verified_at?: string;
  created_at: string;
}

export interface CreateDomainParams {
  domain_name: string;
  /**
   * The return path's subdomain, as in Resend (`send` makes it `send.<domain>`): one label of letters, digits
   * and hyphens. Defaults to `bounces`; it cannot be changed once the domain is added.
   */
  custom_return_path?: string;
}

export interface UpdateDomainParams {
  open_tracking_enabled?: boolean;
  click_tracking_enabled?: boolean;
  /** Receive email on this domain or a subdomain of it; `""` turns inbound off. */
  inbound_domain?: string;
}

export interface DomainVerification {
  domain: Domain;
  dns_verification: {
    dns_lookup_performed: boolean;
    dkim_host: string;
    dkim_found_in_dns: boolean;
    return_path_found_in_dns: boolean;
    dmarc_found_in_dns: boolean;
    /** Present while inbound is on. */
    inbound_mx_found_in_dns?: boolean;
    mode: "verified" | "pending_dns_propagation";
  };
}

// Templates

/**
 * A variable a template declares. A send that leaves it out, or sends it empty, gets `fallback_value`; one
 * without a fallback must be given (`422 missing_template_variable`). A `number` variable takes a number, or a
 * string that is one (`422 invalid_template_variable`).
 */
export interface TemplateVariable {
  /** Letters, digits and underscores, as in `{{ order_id }}`. */
  key: string;
  type: "string" | "number";
  /** Of the variable's type, or `null` for none. */
  fallback_value: string | number | null;
}

/**
 * The template's fields are its draft; emails are sent with the version last published (`templates.publish`).
 */
export interface Template {
  id: string;
  workspace_id: string;
  name: string;
  /** Usable wherever the template's ID is; `null` for none. */
  alias: string | null;
  subject_template: string;
  html_template: string;
  text_template: string;
  variables: TemplateVariable[];
  /** The dashboard's visual editor's blocks and theme; `null` for a template written as HTML. */
  design: Record<string, unknown> | null;
  /** `draft` until first published, then `published`. */
  status: "draft" | "published";
  published_at: string | null;
  /** The draft differs from the published version. */
  has_unpublished_versions: boolean;
  updated_at: string;
  created_at: string;
}

export interface CreateTemplateParams {
  name: string;
  /**
   * Unique in the workspace (`409 template_alias_taken`): 1 to 64 lowercase letters, digits, hyphens and
   * underscores, such as `reset-password`. On update, `null` or `""` removes it.
   */
  alias?: string | null;
  subject_template?: string;
  html_template?: string;
  text_template?: string;
  /**
   * At most 50, each key once. A plain name, as in `["name"]`, is a `string` variable without a fallback;
   * `type` defaults to `string` and `fallback_value` to none.
   */
  variables?: Array<string | { key: string; type?: TemplateVariable["type"]; fallback_value?: string | number | null }>;
  /**
   * The dashboard's visual editor's blocks and theme, as `Template.design` returns them. On update, a new
   * `html_template` without `design`, or `design: null`, makes it an HTML template.
   */
  design?: Record<string, unknown> | null;
}

/** Changes the draft. Fields left out (or empty) keep their current value; `variables` replaces the list (`[]` clears it). */
export type UpdateTemplateParams = Partial<CreateTemplateParams>;

// Files

export interface UploadFileParams {
  filename: string;
  /** The file encoded in Base64, such as `buffer.toString("base64")`. */
  content: string;
  content_type?: string;
}

export interface FileObject {
  id: string;
  workspace_id: string;
  filename: string;
  content_type: string;
  size_bytes: number;
  /** @deprecated Files do not expire; they stay until deleted. */
  expires_at?: string;
  created_at: string;
}

// Suppressions

export interface Suppression {
  id: string;
  workspace_id: string;
  email_address: string;
  reason: "hard_bounce" | "complaint" | "unsubscribe" | "manual";
  /** The stream it applies to; left out for every stream. */
  stream?: string;
  source_email_id?: string;
  created_at: string;
}

export interface CreateSuppressionParams {
  email_address: string;
  /** Defaults to `manual`. */
  reason?: Suppression["reason"];
  /** Suppress the address in this stream only; left out for every stream. */
  stream?: string;
}

// Streams

/** A sending stream: a kind of email, such as receipts, with its own suppressions. */
export interface Stream {
  /** 1 to 32 lowercase letters, digits or hyphens. */
  name: string;
  description: string;
  /** True for `transactional`, which cannot be changed or deleted. */
  default: boolean;
  created_at: string;
}

export interface CreateStreamParams {
  name: string;
  description?: string;
}

export interface UpdateStreamParams {
  description: string;
}

// Inbound

/** An SPF, DKIM or DMARC result. */
export type AuthResult = "pass" | "fail" | "softfail" | "neutral" | "none" | "temperror" | "permerror" | (string & {});

export interface InboundAttachment {
  filename: string;
  content_type: string;
  /** Bytes. */
  size: number;
  /** Set for an inline image the HTML shows as `cid:<content_id>`. */
  content_id?: string;
}

export interface InboundEmail {
  id: string;
  workspace_id: string;
  domain_id: string;
  envelope_from: string;
  /** The address it was delivered to: one inbound email per recipient. */
  recipient: string;
  remote_ip: string;
  from: string;
  to: string[];
  cc: string[];
  reply_to: string;
  subject: string;
  message_id: string;
  in_reply_to: string;
  /** Your email this one answers, when Postilon sent it. */
  in_reply_to_email_id?: string;
  references: string;
  text: string;
  html: string;
  /** Only from `inbound.get`. */
  headers?: Record<string, string[]>;
  attachments: InboundAttachment[];
  size_bytes: number;
  spf: AuthResult;
  dkim: AuthResult;
  dmarc: AuthResult;
  /** The sender's domain failed DMARC and asks receivers to quarantine or reject it. */
  spam: boolean;
  credits_used: number;
  /** Set once the content was deleted, 30 days after it arrived. */
  content_purged_at?: string;
  created_at: string;
}

export interface ListInboundParams extends ListParams {
  q?: string;
}

// Webhooks

export type WebhookEventType =
  | "email.sent"
  | "email.delivered"
  | "email.bounced"
  | "email.complained"
  | "email.opened"
  | "email.clicked"
  | "email.failed"
  | "email.received"
  | InboxWebhookEventType;

/** What happens in your inboxes (https://postilon.com/docs/webhooks#inbox-events). */
export type InboxWebhookEventType =
  | "inbox.created"
  | "inbox.updated"
  | "inbox.deleted"
  | "inbox.thread.created"
  | "inbox.email.received"
  | "inbox.email.sent"
  | "inbox.thread.folder.updated"
  | "inbox.thread.read.updated"
  | "inbox.thread.labels.updated";

export interface Webhook {
  id: string;
  workspace_id: string;
  url: string;
  description: string;
  /** `whsec_…`: the key for `verifySignature`. */
  signing_secret: string;
  /** `"*"` gets every type, including those added later. */
  subscribed_events: Array<WebhookEventType | "*">;
  is_active: boolean;
  /** When the endpoint's current run of failed deliveries began; absent after a `2xx`. Postilon turns it off after three days. */
  failing_since?: string;
  /** Why Postilon turned the endpoint off; absent while it is on or when a member turned it off. */
  disabled_reason?: string;
  created_at: string;
}

export interface CreateWebhookParams {
  /** HTTPS and reachable from the internet. */
  url: string;
  description?: string;
  /** Leave out to receive every type there is now; `["*"]` also gets those added later. */
  subscribed_events?: Array<WebhookEventType | "*">;
}

export interface UpdateWebhookParams {
  url?: string;
  description?: string;
  subscribed_events?: Array<WebhookEventType | "*">;
  is_active?: boolean;
}

export interface WebhookDelivery {
  id: string;
  webhook_id: string;
  workspace_id: string;
  url: string;
  event_type: WebhookEventType | "webhook.test";
  /** The JSON body that was sent, as a string. */
  payload: string;
  signature: string;
  response_status: number;
  attempt_count: number;
  status: "pending" | "delivered" | "failed";
  next_attempt_at?: string;
  last_error?: string;
  created_at: string;
}

export interface ListWebhookDeliveriesParams extends ListParams {
  webhook_id?: string;
}

/** The JSON body Postilon posts to a webhook endpoint. Narrow on `type`. */
export type WebhookEvent =
  | EmailWebhookEvent
  | InboundWebhookEvent
  | InboxWebhookEvent
  | InboxDeletedWebhookEvent
  | InboxEmailWebhookEvent
  | InboxThreadFolderWebhookEvent
  | InboxThreadReadWebhookEvent
  | InboxThreadLabelsWebhookEvent
  | TestWebhookEvent;

export interface EmailWebhookEvent {
  id: string;
  type: Exclude<WebhookEventType, "email.received" | InboxWebhookEventType>;
  created_at: string;
  workspace_id: string;
  data: {
    email_id: string;
    from: string;
    to: string[];
    subject: string;
    recipient: string;
    status: EmailStatus;
    /** The sending stream, such as `transactional`. */
    stream: string;
    metadata: Record<string, string> | null;
    tags: Tag[] | null;
  };
}

/** `email.received`: a message arrived on an inbound domain. */
export interface InboundWebhookEvent {
  id: string;
  type: "email.received";
  created_at: string;
  workspace_id: string;
  data: {
    inbound_id: string;
    from: string;
    to: string[];
    cc: string[];
    reply_to: string;
    recipient: string;
    subject: string;
    message_id: string;
    in_reply_to: string;
    in_reply_to_email_id?: string;
    /** Empty, with `body_truncated`, when text and HTML together exceed 256 KB. */
    text: string;
    html: string;
    body_truncated: boolean;
    attachments: InboundAttachment[];
    auth: { spf: AuthResult; dkim: AuthResult; dmarc: AuthResult };
    spam: boolean;
    received_at: string;
  };
}

/** Every inbox event's `data` has these. */
export interface InboxEventData {
  /** `system` for mail received and sent. */
  source: "api" | "dashboard" | "system";
  inbox_id: string;
}

/** A thread event's `data`: the thread as `inboxes.getThread` returns it right after the change. */
export interface InboxThreadEventData extends InboxEventData {
  thread_id: string;
  thread: InboxThread;
}

/** A thread's message as an inbox event carries it, without `html` and `text`: read them with `inboxes.getThreadEmail`. */
export type InboxEventEmail = Omit<InboxMessage, "thread_id" | "html" | "text" | "status" | "content_purged_at">;

/** `inbox.created`, or `inbox.updated` when its `name` or `from_name` changed. */
export interface InboxWebhookEvent {
  id: string;
  type: "inbox.created" | "inbox.updated";
  created_at: string;
  workspace_id: string;
  data: InboxEventData & { inbox: Inbox };
}

export interface InboxDeletedWebhookEvent {
  id: string;
  type: "inbox.deleted";
  created_at: string;
  workspace_id: string;
  data: InboxEventData;
}

/**
 * A message added to a thread: `inbox.email.received` or `inbox.email.sent`, after
 * `inbox.thread.created` (same `data`) when it started the thread.
 */
export interface InboxEmailWebhookEvent {
  id: string;
  type: "inbox.thread.created" | "inbox.email.received" | "inbox.email.sent";
  created_at: string;
  workspace_id: string;
  data: InboxThreadEventData & { email_id: string; email: InboxEventEmail };
}

export interface InboxThreadFolderWebhookEvent {
  id: string;
  type: "inbox.thread.folder.updated";
  created_at: string;
  workspace_id: string;
  data: InboxThreadEventData & { from: InboxFolder; to: InboxFolder };
}

/** Postilon's own: Resend has no such event. */
export interface InboxThreadReadWebhookEvent {
  id: string;
  type: "inbox.thread.read.updated";
  created_at: string;
  workspace_id: string;
  data: InboxThreadEventData & { read: boolean };
}

/** One per request that added or took off labels. */
export interface InboxThreadLabelsWebhookEvent {
  id: string;
  type: "inbox.thread.labels.updated";
  created_at: string;
  workspace_id: string;
  data: InboxThreadEventData & { added: InboxLabel[]; removed: InboxLabel[] };
}

/** Sent by `webhooks.test` and the dashboard's test button. */
export interface TestWebhookEvent {
  id: string;
  type: "webhook.test";
  created_at: string;
  workspace_id: string;
  data: { message: string; status: string };
}

// Domain tracking

/** A domain's tracking subdomain, such as `links.acme.com` (https://postilon.com/docs/domains#custom-tracking-domain). */
export interface TrackingDomain {
  domain_id: string;
  hostname: string;
  /** `active` once the CNAME is visible and the certificate issued; until then emails use `track.postilon.com`. */
  status: "pending" | "active" | "failed";
  error?: string;
  /** The CNAME to add at your DNS provider, without a proxy. */
  record: Pick<DnsRecord, "type" | "name" | "value" | "required">;
  /** Whether custom tracking domains can be set up now. */
  available: boolean;
  checked_at: string | null;
  created_at: string;
}

/** `domains.getTracking` answers this when the domain has no tracking subdomain. */
export interface NoTrackingDomain {
  hostname: null;
  available: boolean;
}

export interface SetTrackingDomainParams {
  /** One label, such as `links` for `links.acme.com`. */
  subdomain: string;
}

// Analytics

export interface AnalyticsParams {
  /** The last N days, default 30, at most 366. Ignored with `from` and `to`. */
  days?: number;
  /** `YYYY-MM-DD`, with `to`. */
  from?: string;
  /** `YYYY-MM-DD`, with `from`. */
  to?: string;
  /** An IANA time zone for the days, default `UTC`. */
  tz?: string;
  status?: EmailStatus;
  source?: "api" | "smtp";
  stream?: string;
  /** The sender's domain, such as `acme.com`. */
  domain?: string;
}

export interface AnalyticsCounts {
  sent: number;
  delivered: number;
  opened: number;
  clicked: number;
  bounced: number;
  complained: number;
}

export interface Analytics {
  from: string;
  to: string;
  tz: string;
  /** One entry per day. */
  series: Array<AnalyticsCounts & { date: string }>;
  totals: AnalyticsCounts;
  /** In percent: delivery, bounce and complaint of emails sent; open and click of emails delivered. */
  rates: { delivery_rate: number; open_rate: number; click_rate: number; bounce_rate: number; complaint_rate: number };
  /** Per sender domain, most emails first; `rates` in percent of `emails`. */
  domains: Array<{
    domain: string;
    emails: number;
    delivered: number;
    bounced: number;
    opened: number;
    complained: number;
    rates: { delivered: number; bounced: number; opened: number; complained: number };
  }>;
  bounces: { permanent: number; transient: number; undetermined: number; suppressed: number };
}

// Workspace

export interface WorkspaceUsage {
  /** Domains in the workspace. */
  domains: number;
  /** 3 until the first top-up; `-1` for no limit. */
  domains_limit: number;
  /** Requests per second the workspace may make. */
  api_rate_limit: number;
  members: number;
  /** Pending invitations. */
  invited: number;
}

// API keys

export interface ApiKey {
  id: string;
  workspace_id: string;
  name: string;
  /** The key's first characters, to tell it apart; the secret is shown only when it is created. */
  key_prefix: string;
  scope: "full_access" | "sending_access";
  environment: "live" | "test";
  /** Set: the key sends only from this domain. */
  domain_id?: string;
  /** Set: the key sends only in this stream. */
  stream?: string;
  last_used_at?: string;
  expires_at?: string;
  revoked_at?: string;
  status: "active" | "revoked" | "expired";
  created_at: string;
}

export interface CreateApiKeyParams {
  name: string;
  /** Default `full_access`; `sending_access` can only call `/v1/emails`. */
  scope?: "full_access" | "sending_access";
  /** Default `live`. */
  environment?: "live" | "test";
  /** Days until the key expires, at most 3650; without it the key never expires. */
  expires_in_days?: number;
  /** The key can only send from this domain. */
  domain_id?: string;
  /** The key sends in this stream, and only in it. */
  stream?: string;
}

export interface CreateApiKeyResponse {
  api_key: ApiKey;
  /** The key itself (`ps_live_…` or `ps_test_…`), shown only this once. */
  token: string;
}

// Credits

export interface CreditsParams {
  /** An IANA time zone for the months of `monthly_usage`, default `UTC`. */
  tz?: string;
}

export interface Credits {
  credit_balance: number;
  /** The next unused credits to expire (credits last 90 days), or `null`. */
  next_expiry: { at: string; credits: number } | null;
  /** Live recipients sent in the last 24 hours. */
  live_sent_24h: number;
  /** Credits used per month (`YYYY-MM`), the last 12 months with any use, newest first. */
  monthly_usage: Array<{ month: string; credits: number }>;
}

export interface CreditLedgerEntry {
  id: string;
  workspace_id: string;
  /** Positive when credits were added, negative when used. */
  amount: number;
  balance_after: number;
  /** Such as `signup_bonus`, `topup`, `auto_recharge`, `usage` or `refund`. */
  transaction_type: string;
  description: string;
  /** When credits added by this entry expire. */
  expires_at?: string;
  created_at: string;
}

// Audience

/** A property value: its type is the property's `type`. */
export type PropertyValue = string | number | boolean;

export type Subscription = "opt_in" | "opt_out";

export interface TopicChoice {
  id: string;
  subscription: Subscription;
}

export interface Contact {
  id: string;
  /** Lower case; it cannot change. */
  email: string;
  first_name: string;
  last_name: string;
  /** True stops every broadcast to the contact. */
  unsubscribed: boolean;
  properties: Record<string, PropertyValue>;
  created_at: string;
  updated_at: string;
}

export interface CreateContactParams {
  email: string;
  first_name?: string;
  last_name?: string;
  unsubscribed?: boolean;
  /** Values for properties defined with `contactProperties.create`. */
  properties?: Record<string, PropertyValue>;
  segments?: Array<{ id: string }>;
  topics?: TopicChoice[];
}

/** Only the fields given change. `properties` are merged; a `null` value removes one. */
export interface UpdateContactParams {
  first_name?: string;
  last_name?: string;
  unsubscribed?: boolean;
  properties?: Record<string, PropertyValue | null>;
  /** Segments to add the contact to. */
  segments?: Array<{ id: string }>;
  topics?: TopicChoice[];
}

export interface ListContactsParams extends ListParams {
  /** Searches the address and names. */
  q?: string;
  /** Only the contacts in this segment. */
  segment_id?: string;
}

export interface ContactSegmentMembership {
  /** The contact's ID or address, as given. */
  contact: string;
  segment_id: string;
  /** True after adding, false after removing. */
  member: boolean;
}

/** A contact's subscription to one topic. */
export interface ContactTopic {
  id: string;
  name: string;
  description: string;
  subscription: Subscription;
}

export interface UpdateContactTopicsParams {
  topics: TopicChoice[];
}

/** Which CSV column holds each field, by the column's name in the header row. */
export interface ContactColumnMap {
  email: string;
  first_name?: string;
  last_name?: string;
  unsubscribed?: string;
  /** Property key → column name (or `{ column }`). */
  properties?: Record<string, string | { column: string }>;
}

export interface ImportContactsParams {
  /** The CSV, with a header row: its text, bytes or a `Blob`. Up to 20 MB. */
  file: string | Uint8Array | Blob;
  /** Defaults to `contacts.csv`. */
  filename?: string;
  /** Without it, columns named `email`, `first_name`, `last_name`, `unsubscribed` or a property key are used. */
  column_map?: ContactColumnMap;
  /** `upsert` (the default) updates existing contacts; `skip` leaves them. */
  on_conflict?: "upsert" | "skip";
  /** Segments to add every imported contact to. */
  segments?: Array<{ id: string }>;
  topics?: TopicChoice[];
}

/** An import is all or nothing. */
export interface ContactImport {
  id: string;
  filename: string;
  status: "completed";
  rows: number;
  created: number;
  updated: number;
  /** Repeats in the file, and existing contacts with `on_conflict: "skip"`. */
  skipped: number;
  /** Rows without a valid address or with a value of the wrong type. */
  invalid: number;
  /** Addresses that bounced, complained or unsubscribed. */
  suppressed: number;
  created_at: string;
}

export interface ContactProperty {
  id: string;
  /** 1 to 50 letters, digits or underscores. */
  key: string;
  type: "string" | "number" | "boolean";
  /** Used in broadcasts when a contact has no value. */
  fallback_value: PropertyValue | null;
  created_at: string;
}

export interface CreateContactPropertyParams {
  key: string;
  type: ContactProperty["type"];
  fallback_value?: PropertyValue | null;
}

export interface UpdateContactPropertyParams {
  fallback_value: PropertyValue | null;
}

export interface Segment {
  id: string;
  name: string;
  contact_count: number;
  created_at: string;
}

export interface SegmentParams {
  /** 1 to 100 characters. */
  name: string;
}

export interface ListSegmentContactsParams extends ListParams {
  q?: string;
}

export interface Topic {
  id: string;
  name: string;
  description: string;
  /** Cannot change once created. */
  default_subscription: Subscription;
  /** `public` topics show on every contact's preference page; `private` ones only to contacts who receive them. */
  visibility: "public" | "private";
  created_at: string;
}

export interface CreateTopicParams {
  /** 1 to 50 characters. */
  name: string;
  description?: string;
  default_subscription: Subscription;
  /** Defaults to `private`. */
  visibility?: Topic["visibility"];
}

export interface UpdateTopicParams {
  name?: string;
  description?: string;
  visibility?: Topic["visibility"];
}

export interface MarketingUsage {
  contacts: number;
  /** `-1` for no limit. */
  contacts_limit: number;
  segments: number;
  segments_limit: number;
  unsubscribed: number;
  properties: number;
  topics: number;
  /** Broadcast and automation emails this calendar month (UTC). */
  emails_this_month: number;
  emails_limit: number;
  automation_runs_this_month: number;
  /** Sending broadcasts needs a card on file. */
  card_saved: boolean;
  /** `free`, or a paid plan such as `contacts_5000`. */
  plan: string;
  /** Whether broadcasts can be sent at all. */
  available: boolean;
}

export interface MarketingSettings {
  /** The postal address every broadcast shows; at most 300 characters. */
  postal_address: string;
}

// Broadcasts

export interface Broadcast {
  id: string;
  name: string;
  from: string;
  reply_to: string;
  subject: string;
  preview_text: string;
  segment_id: string;
  topic_id: string;
  /** `html`, `text` and `design` are empty in lists. */
  html: string;
  text: string;
  /** The dashboard's visual editor's blocks and theme; `null` for HTML written by hand. */
  design: Record<string, unknown> | null;
  status: "draft" | "scheduled" | "sending" | "sent" | "canceled";
  /** Why a scheduled broadcast went back to draft unsent; empty otherwise. */
  status_reason: "" | "card_required" | "contacts_over_limit" | "marketing_limit_reached" | (string & {});
  scheduled_at: string | null;
  sent_at: string | null;
  recipients: number;
  created_at: string;
  updated_at: string;
  /** On `broadcasts.get` once sent. */
  stats?: {
    recipients: number;
    delivered: number;
    opened: number;
    clicked: number;
    bounced: number;
    complained: number;
    unsubscribed: number;
    failed: number;
    canceled: number;
  };
}

/** Fields left out keep their value. `html` must link to `{{ unsubscribe_url }}` before sending. */
export interface UpdateBroadcastParams {
  name?: string;
  /** On a verified domain, such as `Acme <news@acme.com>`. */
  from?: string;
  /** One address or a list of up to 10; read back as one string joined with `, `. */
  reply_to?: string | string[];
  subject?: string;
  preview_text?: string;
  /** Required to send. */
  segment_id?: string;
  /** Only contacts subscribed to this topic get it. */
  topic_id?: string;
  html?: string;
  text?: string;
  /** `null` removes the visual editor's design. */
  design?: Record<string, unknown> | null;
}

export interface CreateBroadcastParams extends UpdateBroadcastParams {
  /** Send at once (or at `scheduled_at`) instead of keeping a draft. */
  send?: boolean;
  /** With `send`: an RFC 3339 time, or a phrase such as `in 1 hour`, up to 30 days ahead. */
  scheduled_at?: string;
}

export interface SendBroadcastParams {
  /** An RFC 3339 time, or a phrase such as `in 1 hour`, up to 30 days ahead; left out, it is sent now. */
  scheduled_at?: string;
}

export interface CancelBroadcastResponse {
  broadcast: Broadcast;
  /** Queued emails of a sent broadcast that were stopped. */
  canceled_emails: number;
}

export interface TestBroadcastParams {
  /** 1 to 5 addresses. */
  to: string[];
}

export interface TestBroadcastResponse {
  sent: number;
  email_ids: string[];
}

export interface BroadcastRecipient {
  email_id: string;
  to: string;
  status: EmailStatus;
  sent_at: string | null;
}

export interface ListBroadcastRecipientsParams extends ListParams {
  status?: EmailStatus;
}

// Automations

export interface AutomationTrigger {
  /** Empty on a draft without a trigger. */
  type: "event" | "segment" | "property" | "";
  /** For `event`, such as `user.created`. */
  event_name?: string;
  /** For `segment`. */
  segment_id?: string;
  /** For `property`: a contact property's key. */
  property?: string;
}

export interface SendEmailStepConfig {
  from: string;
  /** One address or a list, up to 10. */
  reply_to?: string | string[];
  subject: string;
  preview_text?: string;
  html?: string;
  text?: string;
  /** Only send if the contact receives this topic. */
  topic_id?: string;
}

export type ConditionOperator =
  | "eq"
  | "neq"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "contains"
  | "starts_with"
  | "ends_with"
  | "exists"
  | "is_empty";

export type AutomationCondition =
  | {
      type: "rule";
      /**
       * Such as `event.plan`, `contact.plan`, `segment.<id>`, `topic.<id>`, or, after a
       * `wait_for_event` step, `wait_events.<event_name>` (`exists` once it arrived) and `wait_events.<event_name>.<field>`.
       */
      field: string;
      operator: ConditionOperator;
      /** A fixed value, or a variable such as `{ var: "event.order_id" }` (`event.`, `contact.` or `wait_events.`). Not for `exists` and `is_empty`. */
      value?: unknown;
    }
  | { type: "and" | "or"; rules: AutomationCondition[] };

export type AutomationStep =
  | { key: string; type: "send_email"; config: SendEmailStepConfig }
  /** `duration` such as `"3 days"`, at most 30 days. */
  | { key: string; type: "delay"; config: { duration: string } }
  /**
   * Without `branches`, the run goes on when the condition matches and ends when it does not.
   * With `branches`, it goes on in `condition_met` or `condition_not_met`; such a condition is the last step of its list.
   */
  | { key: string; type: "condition"; config: AutomationCondition; branches?: AutomationStepBranches }
  /** Adds the contact to the segment; nothing happens when it is in it already. */
  | { key: string; type: "add_to_segment"; config: AddToSegmentStepConfig }
  /** Changes the contact as `contacts.update` does. */
  | { key: string; type: "contact_update"; config: ContactUpdateStepConfig }
  /** Waits until the contact receives the custom event, or until the timeout; then goes on with the next step. */
  | { key: string; type: "wait_for_event"; config: WaitForEventStepConfig }
  /** Opts the contact in to or out of one topic. */
  | { key: string; type: "topic_update"; config: TopicUpdateStepConfig }
  /** Ends the run (`skipped`, `skip_repeats`) when the contact already went through this step. */
  | { key: string; type: "skip_repeats"; config: SkipRepeatsStepConfig }
  /** Deletes the contact, permanently, and ends the run. */
  | { key: string; type: "contact_delete"; config: Record<string, never> };

/** A value read when the step runs: `event.<field>` from the triggering event, or `contact.<field>` from the contact. */
export interface AutomationVariable {
  var: string;
}

export interface AddToSegmentStepConfig {
  segment_id: string;
}

/**
 * At least one field to activate. Each property must be defined, with a value of its type. Any value can be
 * a variable instead, such as `{ var: "event.plan" }`: one without a value leaves the field as it is.
 */
export interface ContactUpdateStepConfig {
  first_name?: string | AutomationVariable;
  last_name?: string | AutomationVariable;
  unsubscribed?: boolean | AutomationVariable;
  /** Merged into the contact's properties; `null` removes one. */
  properties?: Record<string, PropertyValue | null | AutomationVariable>;
}

export interface WaitForEventStepConfig {
  /** Such as `payment.succeeded`. Its payload is kept on the run as `wait_events.<event_name>`. */
  event_name: string;
  /** A duration as a delay takes, such as `"3 days"`; at most and by default `"30 days"`. */
  timeout?: string;
  /**
   * Which events end the wait: `event.<field>` fields read the event that arrives, `contact.<field>` the contact,
   * and a `{ var: "event.<field>" }` value the event that started the run. No `wait_events.` fields.
   */
  filter_rule?: AutomationCondition;
}

export interface TopicUpdateStepConfig {
  topic_id: string;
  subscription: "opt_in" | "opt_out";
}

/**
 * `for`: the contact goes through again once `duration` (1 hour to 90 days, such as `"7 days"`) passed since another
 * run went through. `always`: only when it has not reached the step in the last 180 days.
 */
export type SkipRepeatsStepConfig = { skip: "for"; duration: string } | { skip: "always" };

/** A condition's two branches, each its own list of steps (nested at most 5 deep); an empty one ends the run. */
export interface AutomationStepBranches {
  condition_met: AutomationStep[];
  condition_not_met: AutomationStep[];
}

export interface Automation {
  id: string;
  name: string;
  status: "draft" | "active" | "paused";
  trigger: AutomationTrigger;
  /** In lists, each step's `config` is empty. */
  steps: AutomationStep[];
  activated_at: string | null;
  created_at: string;
  updated_at: string;
  /** On `automations.get`. */
  stats?: {
    runs: number;
    running: number;
    completed: number;
    failed: number;
    canceled: number;
    skipped: number;
    quota_exceeded: number;
    emails: number;
  };
}

/** A draft or paused automation can change everything; an active one only its `name`. */
export interface UpdateAutomationParams {
  name?: string;
  trigger?: AutomationTrigger;
  steps?: AutomationStep[];
}

export interface CreateAutomationParams extends UpdateAutomationParams {
  /** `active` checks and activates it at once; default `draft`. */
  status?: "draft" | "active";
}

export interface ListAutomationsParams extends ListParams {
  status?: Automation["status"];
}

export type AutomationRunStatus = "running" | "completed" | "failed" | "canceled" | "skipped" | "quota_exceeded";

export interface AutomationRun {
  id: string;
  automation_id: string;
  contact_id: string;
  email: string;
  status: AutomationRunStatus;
  /** Such as `contact_deleted`, `skip_repeats`, `marketing_limit_reached`, `card_required` or `internal_error`. */
  status_reason?: string;
  /** The key of the step it is at. */
  current_step: string;
  /** The triggering event's payload. */
  payload: Record<string, unknown> | null;
  /** The steps it went through. */
  steps: Array<{
    key: string;
    type: AutomationStep["type"];
    status: "completed" | "skipped" | "waiting" | "failed";
    /**
     * Such as `contact_deleted`, `already_in_segment`, `no_change`, `segment_not_found`, `topic_not_found`,
     * `property_not_found`, `property_type_mismatch`, `skip_repeats`, or for `wait_for_event` `received` or `timed_out`.
     */
    reason?: string;
    /** The branch a condition with branches took. */
    branch?: "condition_met" | "condition_not_met";
    /** The email a `send_email` step sent. */
    email_id?: string;
    /** The segment an `add_to_segment` step added the contact to. */
    segment_id?: string;
    /** What a `contact_update` step changed: the new values, `properties` nested, a removed property `null`. */
    changes?: {
      first_name?: string;
      last_name?: string;
      unsubscribed?: boolean;
      properties?: Record<string, PropertyValue | null>;
    };
    /** The topic a `topic_update` step changed, and the subscription it set. */
    topic_id?: string;
    subscription?: "opt_in" | "opt_out";
    /** The event a `wait_for_event` step waits for, and until when (`status` `waiting` meanwhile). */
    event_name?: string;
    until?: string;
    started_at: string;
    completed_at: string | null;
  }>;
  /** The payloads of the events its `wait_for_event` steps received, by event name. */
  wait_events: Record<string, Record<string, unknown>>;
  next_run_at: string | null;
  started_at: string;
  completed_at: string | null;
  created_at: string;
  /** The failed run this run retries. */
  retry_of?: string;
  /** The run that retries this one. */
  retried_run_id?: string;
}

export interface ListAutomationRunsParams extends ListParams {
  /** One status or several. */
  status?: AutomationRunStatus | AutomationRunStatus[];
}

export interface TestAutomationStepParams {
  /** 1 to 5 addresses. */
  to: string[];
  /** A sample event for the `{{ event.<field> }}` placeholders. */
  payload?: Record<string, unknown>;
}

export type TestAutomationStepResponse = TestBroadcastResponse;

// Custom events

export type EventFieldType = "string" | "number" | "boolean" | "date";

export interface CustomEvent {
  id: string;
  name: string;
  /** A payload that does not match is refused with `422`. */
  schema: Record<string, EventFieldType> | null;
  received_30d: number;
  last_received_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateEventParams {
  /** Up to 100 letters, digits, `.`, `:`, `-` or `_`, such as `user.created`. */
  name: string;
  schema?: Record<string, EventFieldType>;
}

export interface UpdateEventParams {
  /** Replaces the schema; `null` removes it. */
  schema: Record<string, EventFieldType> | null;
}

/** Name the contact with `email` or `contact_id`, not both. */
export type SendEventParams = { event: string; payload?: Record<string, unknown> } & (
  | { email: string; contact_id?: never }
  | { contact_id: string; email?: never }
);

export interface SendEventOptions {
  /**
   * Sent as the `Idempotency-Key` header: for 24 hours, the same key for the same event and
   * contact starts no more runs.
   */
  idempotencyKey?: string;
}

export interface SendEventResponse {
  object: "event";
  event: string;
  runs_started: number;
}

// Inboxes

export type InboxFolder = "inbox" | "sent" | "archive" | "spam" | "trash";

export interface Inbox {
  object: "inbox";
  id: string;
  domain_id: string;
  email_address: string;
  name: string;
  /** The name recipients see on email the inbox sends. */
  from_name: string;
  /** False when the address is no longer on an inbound domain. */
  receiving: boolean;
  /** Threads in `inbox` with an unread message. */
  unread: number;
  last_received: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateInboxParams {
  /** On one of your inbound domains. */
  email_address: string;
  /** Defaults to the address. */
  name?: string;
  from_name?: string;
}

export interface UpdateInboxParams {
  name?: string;
  /** `""` removes it. */
  from_name?: string;
}

export interface InboxLabel {
  id: string;
  name: string;
  /** `#RRGGBB`. */
  color: string;
  created_at: string;
}

export interface InboxThread {
  object: "inbox_thread";
  id: string;
  inbox_id: string;
  subject: string;
  folder: InboxFolder;
  labels: InboxLabel[];
  read: boolean;
  /** From the latest message. */
  from: string;
  to: string[];
  email_count: number;
  unread_count: number;
  has_attachment: boolean;
  snippet: string;
  /** The latest message's time. */
  received_at: string;
  created_at: string;
}

export interface ListThreadsParams extends ListParams {
  /** Default `inbox`, or `inbox`, `archive` and `sent` with `labels`. */
  folders?: InboxFolder | InboxFolder[];
  /** Label IDs; a thread with any of them matches. */
  labels?: string | string[];
  read?: boolean;
  q?: string;
}

export interface SearchThreadsParams extends Omit<ListThreadsParams, "q"> {
  /** Matches the subject, the addresses and the text of the messages. */
  query: string;
}

export interface UpdateThreadParams {
  read?: boolean;
  /** `sent` is set by Postilon only. */
  folder?: Exclude<InboxFolder, "sent">;
}

/** A message in a thread: received (`inb_…`) or sent (`msg_…`). */
export interface InboxMessage {
  id: string;
  thread_id: string;
  direction: "inbound" | "outbound";
  from: string;
  to: string[];
  cc: string[];
  bcc: string[];
  reply_to: string[];
  subject: string;
  message_id: string;
  html: string;
  text: string;
  /** Download a received one with `inbound.attachment(id, index)`. */
  attachments: Array<{ index: number; filename: string; content_type: string; size?: number }>;
  read: boolean;
  /** A sent message's delivery status. */
  status?: EmailStatus;
  content_purged_at?: string;
  received_at: string;
}

export interface SendInboxEmailParams {
  to: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
  subject: string;
  html?: string;
  text?: string;
  attachments?: Attachment[];
}

export interface ReplyInboxEmailParams {
  html?: string;
  text?: string;
  /** Defaults to `Re:` and the thread's subject. */
  subject?: string;
  cc?: string | string[];
  bcc?: string | string[];
  /** Also copy the message's other recipients. */
  reply_all?: boolean;
  attachments?: Attachment[];
}

export interface InboxEmailResponse extends SendEmailResponse {
  thread_id: string;
}

export interface CreateLabelParams {
  name: string;
  /** `#RRGGBB`; picked for you when left out. */
  color?: string;
}

export type UpdateLabelParams = Partial<CreateLabelParams>;
