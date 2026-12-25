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
  /** Shows an image inside the HTML, as `cid:<content_id>`, instead of as an attachment. */
  content_id?: string;
}

/** A file uploaded earlier with `files.upload`. */
export interface FileAttachment {
  file_id: string;
  filename?: string;
  content_type?: string;
  /** Shows an image inside the HTML, as `cid:<content_id>`, instead of as an attachment. */
  content_id?: string;
}

/** A file that Postilon downloads from its URL when it accepts the email. */
export interface UrlAttachment {
  /** The file's public `https://` or `http://` URL. It is downloaded once, before the call returns. */
  path: string;
  /** By default the last part of the URL. */
  filename?: string;
  /** By default the type the server gives the file. */
  content_type?: string;
  /** Shows an image inside the HTML, as `cid:<content_id>`, instead of as an attachment. */
  content_id?: string;
}

export type Attachment = InlineAttachment | FileAttachment | UrlAttachment;

/** At most `limit` emails with the same `key` reach one person within `window`; others fail and cost nothing. */
export interface EmailThrottle {
  /** A name for this kind of email, such as `low-stock`: at most 100 characters. */
  key: string;
  /** 1 to 100. Default 1. */
  limit?: number;
  /** A whole number and a unit, such as `10 minutes`, `1 day` or `2 weeks`: 1 minute to 30 days. */
  window: string;
}

/**
 * One email for all those with the same `key` to one person: the first waits for `window`, and the others only
 * add their variables to it. The content has `{{digest.count}}` and `{{#each digest.items}}`.
 */
export interface EmailDigest {
  /** A name for this kind of email, such as `comments`: at most 100 characters. */
  key: string;
  /** A whole number and a unit, such as `30 minutes` or `1 day`: 1 minute to 30 days, from the first email. */
  window: string;
}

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
  /** Values for `{{ variable }}` placeholders and `{{#if}}` and `{{#each}}` blocks: text, numbers, booleans, lists and objects. */
  variables?: Record<string, unknown>;
  /** Resend's form of `template_id` and `variables`; give one form or the other. */
  template?: TemplateRef;
  attachments?: Attachment[];
  /** Extra email headers, such as `{ "X-Entity-Ref-ID": "order-123" }`. */
  headers?: Record<string, string>;
  tags?: Tag[];
  /** When to send: an RFC 3339 time such as `2026-11-01T09:00:00Z`, or a phrase such as `in 1 hour` or `tomorrow at 9am`. */
  scheduled_at?: string;
  /**
   * When the email is no longer of use, such as `in 10 minutes` for a sign-in code: one not sent by then
   * fails, and its credits are returned. Read as `scheduled_at`, and after it.
   */
  expires_at?: string;
  /** The sending stream. Left out: the API key's stream, else `transactional`. */
  stream?: string;
  /** `false` deletes the content right after sending instead of after 30 days. Default `true`. */
  store_content?: boolean;
  /**
   * Chooses the template's translation, such as `id` or `pt-BR`. Without one in the language, `pt-BR` takes `pt`,
   * and then the template's main content. Needs a template.
   */
  language?: string;
  /** Send only to people who receive this topic; the email fails for anyone who opted out of it. */
  topic_id?: string;
  /** Sends the person only so many of these emails in a time window. The email then has one recipient. */
  throttle?: EmailThrottle;
  /**
   * Collects emails of this kind to the person into one; a later one returns the `id` of the email it joined.
   * The email then has one recipient, no attachments and no `scheduled_at`. Not in a batch.
   */
  digest?: EmailDigest;
  /** Whether opens of this email are tracked, whatever the domain's setting. Left out: the domain's setting. */
  open_tracking?: boolean;
  /** Whether clicks in this email are tracked, whatever the domain's setting. Left out: the domain's setting. */
  click_tracking?: boolean;
}

/** A template to send with, as Resend's `template`: a Postilon template ID or alias and its variables. */
export interface TemplateRef {
  /** The template's ID or its alias. */
  id: string;
  variables?: Record<string, unknown>;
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
  /** Send only to people who receive this topic; an email to anyone who opted out of it fails. */
  topic_id?: string;
  /** Sends each person only so many of these emails in a time window. */
  throttle?: EmailThrottle;
  /** Whether opens of these emails are tracked, whatever the domain's setting. Left out: the domain's setting. */
  open_tracking?: boolean;
  /** Whether clicks in these emails are tracked, whatever the domain's setting. Left out: the domain's setting. */
  click_tracking?: boolean;
  /** When these emails are no longer of use, as in `SendEmailParams`. */
  expires_at?: string;
  /** 1 to 1,000 emails, each with its own recipient, variables and optional send time. */
  batch: Array<{
    to: string;
    variables?: Record<string, unknown>;
    /** Chooses the template's translation for this email, as in `SendEmailParams`. */
    language?: string;
    /** When to send this email: an RFC 3339 time, or a phrase such as `in 1 hour` or `tomorrow at 9am`. */
    scheduled_at?: string;
  }>;
}

export interface SendBatchOptions extends SendEmailOptions {
  /**
   * What an email that cannot be sent does to its batch, as in Resend. `strict` (the default) refuses the
   * whole batch; `permissive` leaves that email out, lists it in the response's `errors` and sends the others.
   */
  batchValidation?: "strict" | "permissive";
}

/** One email of a batch sent as a list, as Resend's batch send: `SendEmailParams` without attachments. */
export type SendBatchEmail = Omit<SendEmailParams, "attachments" | "digest">;

export interface SendBatchResponse {
  object: "batch_result";
  count: number;
  /** The accepted emails, in the order of the request. */
  data: Array<{ id: string; to: string; status: "queued" | "scheduled" }>;
  /** Only with `batchValidation: "permissive"`: the emails left out, `index` being their place in the request, from 0. */
  errors?: Array<{ index: number; code: string; message: string }>;
}

/** The filters of `emails.list` and `emails.exportCsv`. */
export interface EmailFilters {
  status?: EmailStatus;
  /** Searches the subject, ID, sender and recipients. */
  q?: string;
  /** Only emails to this address: the first one in `to`, with or without a name. */
  recipient?: string;
  source?: "api" | "smtp";
  /** Only emails sent in this stream. */
  stream?: string;
  /** Only emails sent with this API key, through the API or the SMTP relay. */
  api_key_id?: string;
  /** Only emails with this tag: `name:value`, such as `category:receipt`, or a tag's name for all its values. */
  tag?: string;
  /** Only emails sent with this template, by its ID. */
  template_id?: string;
  /** Only emails created in the last N days. Ignored with `from` or `to`. */
  days?: number;
  /** Only emails created on this day (`YYYY-MM-DD`) or later. */
  from?: string;
  /** Only emails created on this day (`YYYY-MM-DD`) or earlier. */
  to?: string;
  /** An IANA time zone for `from` and `to`, default `UTC`. */
  tz?: string;
}

export interface ListEmailsParams extends ListParams, EmailFilters {}

export interface ListEmailEventsParams {
  /** The `next_cursor` of the page before; leave it out to start with the oldest event. */
  after?: string;
  /** Only these types, separated by commas, such as `email.delivered,email.bounced`; every type without it. */
  type?: string;
  /** Only events that happened at this time (RFC 3339) or later. */
  since?: string;
  /** Default 100, at most 1000. */
  limit?: number;
}

/** A page of email events, oldest first. */
export interface EmailEventPage {
  object: "list";
  /** The same objects as a webhook gets, but `data.status` is the email's status now. */
  data: EmailWebhookEvent[];
  /** Whether more events are ready. */
  has_more: boolean;
  /** Keep it and pass it as `after` next time, also when `has_more` is false. Null when no event was found yet. */
  next_cursor: string | null;
}

/** An email or template to check; placeholders may stay in. */
export interface CheckEmailParams {
  /** Also checks the sender: its domain is verified, and it is not a no-reply address. */
  from?: string;
  subject?: string;
  html?: string;
  text?: string;
}

export interface EmailCheck {
  object: "email_check";
  /** No issue is an `error`. */
  passed: boolean;
  issues: EmailIssue[];
  /** The email's links and images, each once. */
  links: CheckedLink[];
  /** How much the content looks like spam; `null` for an email over 500 KB, and when no score could be had. */
  spam: SpamScore | null;
}

/** SpamAssassin's opinion of an email's content; it knows nothing of the sender's reputation. */
export interface SpamScore {
  /** Lower is better. */
  score: number;
  /** The score from which SpamAssassin calls an email spam, 5. */
  threshold: number;
  /** What raises the score, the most first. */
  rules: Array<{
    /** SpamAssassin's name for it, such as `SUBJ_ALL_CAPS`. */
    name: string;
    score: number;
    description: string;
  }>;
}

/** How sure Postilon is that a statement about an address is true. */
export type Confidence = "low" | "medium" | "high" | "";

export interface EmailValidation {
  object: "email_validation";
  email: string;
  result: "deliverable" | "risky" | "undeliverable";
  /**
   * Why it is not deliverable, `null` when it is: `invalid_syntax`, `no_mail_server`, `mailbox_not_found`,
   * `disposable`, `random`, `role_address` or `low_confidence`; new ones may be added.
   */
  reason: string | null;
  /** `null` when the address was not looked up. A check without an answer is empty. */
  checks: {
    /** It is written as an address. */
    syntax: Confidence;
    /** The domain can receive email. */
    dns: Confidence;
    /** The mailbox exists. */
    mailbox: Confidence;
    /** It is a temporary address. */
    disposable: Confidence;
    /** It belongs to a role, such as info@, not a person. */
    role: Confidence;
    /** It looks like random text. */
    random: Confidence;
  } | null;
  /** 40, or 0 with a test key or when the address was not looked up. */
  credits_used: number;
}

/** The answer of `emails.validateBatch`: the addresses in the order of the request. */
export interface EmailValidationList {
  object: "list";
  data: Array<
    Omit<EmailValidation, "result"> & {
      /** `unknown` (reason `unavailable`): there was no answer about this address, and it cost nothing. */
      result: EmailValidation["result"] | "unknown";
    }
  >;
  credits_used: number;
}

/** The answer of `emails.share`. */
export interface SharedEmail {
  /** The page that shows the email. Links in the email do not work there. */
  url: string;
  /** When the link stops working, 48 hours after it was made. */
  expires_at: string;
}

export interface EmailIssue {
  /** Such as `broken_link` or `missing_text`; new ones may be added. */
  code: string;
  /** An `error` breaks the email; a `warning` may hurt how it is delivered or shown. */
  severity: "error" | "warning";
  message: string;
  /** With `limited_support`: the email apps that do not support it, such as `Outlook for Windows (classic)`. */
  clients?: string[];
}

export interface CheckedLink {
  url: string;
  type: "link" | "image";
  /**
   * `broken`: not found. `unreachable`: no answer, or a server error. `unverified`: the site refused the check.
   * `skipped`: it has a placeholder, or comes after the first 50.
   */
  status: "ok" | "broken" | "unreachable" | "unverified" | "skipped";
  /** The HTTP status; 0 without an answer. */
  status_code: number;
}

export interface ResendEmailParams {
  /** Whom to send it to instead of the people it went to, without a cc or bcc. */
  to?: string | string[];
}

/** Reschedules a `scheduled` email. */
export interface UpdateEmailParams {
  /** A time in the future: RFC 3339 such as `2026-11-02T09:00:00Z`, or a phrase such as `in 2 hours`. */
  scheduled_at: string;
}

export interface EmailEvent {
  id: string;
  email_id: string;
  workspace_id: string;
  event_type: string;
  recipient: string;
  metadata?: Record<string, string>;
  occurred_at: string;
}

/**
 * An email's attachment. `content` is there from `emails.get`, until the email's content is deleted;
 * never for an email with more than 10 MB of attachments, which are deleted once it is sent.
 */
export interface EmailAttachment {
  file_id?: string;
  filename: string;
  content_type: string;
  content?: string;
  content_id?: string;
  /** Size of the file. Older emails may have none. */
  size_bytes?: number;
}

export interface Email {
  id: string;
  workspace_id: string;
  /** The sender's domain. */
  domain_id?: string;
  /** The `Idempotency-Key` it was sent with. */
  idempotency_key?: string;
  from: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  reply_to?: string;
  subject: string;
  /** The content is deleted 30 days after the email was created, or right after sending with `store_content: false`; `content_purged_at` then says when. */
  html?: string;
  text?: string;
  attachments?: EmailAttachment[];
  /** Text, numbers and booleans come back as strings, lists and objects as sent. */
  variables?: Record<string, unknown>;
  headers?: Record<string, string>;
  template_id?: string;
  tags?: Tag[];
  status: EmailStatus;
  /** The `Message-ID` header recipients see, once sent. */
  message_id?: string;
  environment: "live" | "test";
  /** `broadcast` is also an automation's email, `broadcast_test` a test of one, `inbox` an email sent from an inbox. */
  transport: "rest_api" | "rest_api_batch" | "smtp_relay" | "broadcast" | "broadcast_test" | "inbox" | "forward";
  source: "api" | "smtp";
  /** The sending stream, such as `transactional`. */
  stream: string;
  credits_used: number;
  /** The API key that sent it; absent for emails sent from the dashboard and broadcasts. */
  api_key_id?: string;
  dkim_signed: boolean;
  /** The language it was sent with, which chose the template's translation; absent without one. */
  language?: string;
  /** The topic it was sent with; absent without one. */
  topic_id?: string;
  /** The throttle it was sent with; absent without one. */
  throttle?: EmailThrottle;
  /** The digest it was sent with, and how many requests the email stands for; absent without one. */
  digest?: EmailDigest & { count: number };
  /** Set when the send said so; absent when the domain's setting decided. */
  open_tracking?: boolean;
  /** As `open_tracking`, for clicks. */
  click_tracking?: boolean;
  events: EmailEvent[];
  scheduled_at?: string;
  /** When it is no longer sent; absent without a limit. */
  expires_at?: string;
  sent_at?: string;
  delivered_at?: string;
  created_at: string;
  content_purged_at?: string;
  /** The message as sent (RFC 5322); only from `emails.get`. */
  raw_mime?: string;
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
  /** Whether email may go out unencrypted when the receiving server has no TLS (`opportunistic`), or is not delivered then (`enforced`). */
  tls: "opportunistic" | "enforced";
  /** The domain (or its subdomain) that receives email; empty while inbound is off. */
  inbound_domain: string;
  /** The MX record the inbound domain needs; on a single domain while inbound is on. */
  inbound_record?: DnsRecord;
  /** Who hosts its DNS, such as `Cloudflare` or `Route 53`, detected from its NS records; empty until detected. */
  dns_provider: string;
  /**
   * Another workspace has this domain verified. It moves here once this workspace's records replace
   * theirs in DNS and `domains.verify` finds them. On a single domain that is not verified yet.
   */
  verified_elsewhere?: boolean;
  /** Since when DNS has not had the DKIM record of this verified domain. Absent while the record is there. */
  dkim_missing_since?: string;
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
  /** `enforced`: email is not delivered to servers without TLS. Defaults to `opportunistic`. */
  tls?: "opportunistic" | "enforced";
}

export interface UpdateDomainParams {
  open_tracking_enabled?: boolean;
  click_tracking_enabled?: boolean;
  /** `enforced`: email is not delivered to servers without TLS. */
  tls?: "opportunistic" | "enforced";
  /** Receive email on this domain or a subdomain of it; `""` turns inbound off. */
  inbound_domain?: string;
}

export interface DomainConnectLink {
  object: "connect_link";
  /** Whether the domain's DNS provider can add the records for you; only Cloudflare for now. */
  supported: boolean;
  /** Only when supported: `cloudflare`. */
  dns_provider?: string;
  /** Only when supported; empty when DNS has every record. */
  links?: Array<{ purpose: "mail"; url: string }>;
}

export interface DmarcReportParams {
  /** Reports about the last 7, 30 or 90 days, default 30. */
  days?: 7 | 30 | 90;
}

/** A domain's DMARC record, and what mail providers reported about the mail sent in its name. */
export interface DmarcReport {
  /** Where the record is, or belongs: `_dmarc.<domain>`. */
  host: string;
  /** The record DNS has now, `""` without one. */
  record: string;
  /** The record's policy: `none`, `quarantine`, `reject`, or `""` without a record. */
  policy: string;
  /** The record sends reports to Postilon. */
  reporting: boolean;
  /** The record that also sends reports to Postilon. */
  suggested_record: string;
  days: number;
  reports: number;
  /** Who sent reports, such as `google.com`. */
  reporters: string[];
  /** The day the oldest report covers. */
  first_report_at: string | null;
  /** When the newest report arrived. */
  last_report_at: string | null;
  messages: number;
  /** Messages that passed DMARC: SPF or DKIM, for the domain itself. */
  passed: number;
  /** The senders with most messages first, at most 100. */
  sources: DmarcSource[];
}

export interface DmarcSource {
  /** `Postilon`, the organization the servers belong to, such as `google.com`, or an IP address. */
  name: string;
  postilon: boolean;
  /** How many IP addresses it sent from. */
  ips: number;
  messages: number;
  passed: number;
  dkim: number;
  spf: number;
  quarantined: number;
  rejected: number;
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
    /** While not verified: the mistakes seen in records that DNS has. A record that DNS does not have at all is not listed. */
    problems?: DnsProblem[];
  };
}

export interface DnsProblem {
  record: "dkim" | "return_path" | "dmarc";
  /**
   * `name_doubled` (the domain is in the name twice), `wrong_name` (the subdomain is missing from the name),
   * `wrong_value`, `value_cut`, `value_quoted` (quote marks in the value) or `not_a_cname` (an A record, or a proxy).
   */
  code: "name_doubled" | "wrong_name" | "wrong_value" | "value_cut" | "value_quoted" | "not_a_cname";
  /** What is wrong and how to correct it. */
  message: string;
}

// Templates

/**
 * A variable a template declares. A send that leaves it out, or sends it empty, gets `fallback_value`; one
 * without a fallback must be given (`422 missing_template_variable`). A `number` variable takes a number, or a
 * string that is one, and a `list` variable a list, for `{{#each}}` (`422 invalid_template_variable`).
 */
export interface TemplateVariable {
  /** Letters, digits and underscores, as in `{{ order_id }}`. */
  key: string;
  type: "string" | "number" | "list";
  /** Of the variable's type, or `null` for none, as always for a `list`. */
  fallback_value: string | number | null;
}

/**
 * The template's fields are its draft; emails are sent with the version last published (`templates.publish`).
 */
export interface Template {
  id: string;
  workspace_id: string;
  /** A `layout` holds what templates share, such as a header and footer, around `{{ @content }}`. */
  type: "template" | "layout";
  name: string;
  /** Usable wherever the template's ID is; `null` for none. */
  alias: string | null;
  /** The folder it is kept in, by name; `null` for none. */
  folder: string | null;
  subject_template: string;
  html_template: string;
  text_template: string;
  variables: TemplateVariable[];
  /** The dashboard's visual editor's blocks and theme; `null` for a template written as HTML. */
  design: Record<string, unknown> | null;
  /** The content in other languages; an email's `language` chooses one. */
  translations: TemplateTranslation[];
  /** The layout the content is sent in; `null` for none. */
  layout_id: string | null;
  /** `draft` until first published, then `published`. */
  status: "draft" | "published";
  published_at: string | null;
  /** The draft differs from the published version. */
  has_unpublished_versions: boolean;
  updated_at: string;
  created_at: string;
}

/** A version a template was published in, as `templates.listVersions` returns it, newest first: the first is the one emails use. */
export interface CreateEditorSessionParams {
  /** The sites that may show the editor, 1 to 10, such as `https://app.acme.com`; `http://localhost:3000` works too. */
  origins: string[];
  /**
   * Your own ID or name for whoever edits, up to 100 characters. Their uploaded images are shown only
   * to the same customer, and the audit log names them. The template's ID when left out.
   */
  customer?: string;
  /** Let them publish. Without it they save drafts, which you publish with `templates.publish`. */
  can_publish?: boolean;
  /** Seconds until the session ends, 300 to 43200 (12 hours); an hour when left out. */
  expires_in?: number;
}

export interface EditorSession {
  object: "editor_session";
  id: string;
  template_id: string;
  origins: string[];
  customer: string;
  can_publish: boolean;
  expires_at: string;
  created_at: string;
  /** The address for the iframe. It holds the session's token and is shown only here: give it to nobody but the person who edits. */
  url: string;
}

export interface TemplateVersionSummary {
  template_id: string;
  /** Counts from 1. */
  version: number;
  subject_template: string;
  published_at: string;
}

/** A published version with its content. */
export interface TemplateVersion extends TemplateVersionSummary {
  html_template: string;
  text_template: string;
  variables: TemplateVariable[];
  design: Record<string, unknown> | null;
  translations: TemplateTranslation[];
  layout_id: string | null;
}

/**
 * A template's content in another language. Without a subject it takes the main one, and without HTML and text the
 * main body.
 */
export interface TemplateTranslation {
  /** A language tag, such as `id` or `pt-BR`; each language once. */
  language: string;
  subject_template: string;
  html_template: string;
  text_template: string;
  design: Record<string, unknown> | null;
}

export interface CreateTemplateParams {
  name: string;
  /**
   * Unique in the workspace (`409 template_alias_taken`): 1 to 64 lowercase letters, digits, hyphens and
   * underscores, such as `reset-password`. On update, `null` or `""` removes it.
   */
  alias?: string | null;
  /** The folder to keep it in, by name: one line of at most 60 characters. On update, `null` or `""` takes it out. */
  folder?: string | null;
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
  /** The content in other languages, at most 50. */
  translations?: Array<Partial<TemplateTranslation> & { language: string }>;
  /**
   * `layout` makes a layout: its HTML and text each need `{{ @content }}` once, where the content of the templates
   * that use it goes. `template` by default. It cannot change later.
   */
  type?: "template" | "layout";
  /** The layout to send the content in, by its ID or alias. On update, `null` or `""` removes it. */
  layout_id?: string | null;
}

export interface ListTemplatesParams extends ListParams {
  /** Only templates in this folder. */
  folder?: string;
}

/** Changes the draft. Fields left out (or empty) keep their current value; `variables` and `translations` replace the whole list (`[]` clears it). */
export type UpdateTemplateParams = Partial<Omit<CreateTemplateParams, "type">>;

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

export interface ImportSuppressionsParams {
  /**
   * The CSV: its text, bytes or a `Blob`. Up to 20 MB. Of its columns, `email` is needed, and `reason`
   * and `stream` are read; a file with only addresses, one on each line, needs no header row.
   */
  file: string | Uint8Array | Blob;
  /** Defaults to `suppressions.csv`. */
  filename?: string;
  /** For rows without a reason Postilon knows. Defaults to `manual`. */
  reason?: Suppression["reason"];
  /** For rows without a stream. Without it they are suppressed in every stream. */
  stream?: string;
}

export interface SuppressionImport {
  /** Rows in the file, without the header. */
  rows: number;
  /** Suppressions added. */
  added: number;
  /** Rows already on the list, or repeated in the file. */
  existing: number;
  /** Rows without a valid address. */
  invalid: number;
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
  /**
   * Downloads the file without an API key until `expires_at`, 72 hours after the event or the answer. In
   * email webhook events and `inbound.get`; absent when the email is marked as spam.
   */
  download_url?: string;
  expires_at?: string;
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
  /** Where it was forwarded, by a rule or by hand; only from `inbound.get`. */
  forwards?: InboundForward[];
  created_at: string;
}

/** One time a received email was forwarded, or could not be. */
export interface InboundForward {
  to: string[];
  /** Whether a forwarding rule did it, rather than `inbound.forward` or a person. */
  automatic: boolean;
  /** The forwarded email; empty when it could not be sent. */
  email_id: string;
  /** The forwarded email's status, or `not_sent`. */
  status: EmailStatus | "not_sent";
  /** Why it could not be sent. */
  error?: string;
  created_at: string;
}

export interface ForwardInboundParams {
  /** One address or up to 50. */
  to: string | string[];
  /** An address on a verified domain. By default the address that received the email, under its sender's name. */
  from?: string;
}

export interface ListSuppressionsParams extends ListParams {
  /** Only addresses that contain this text. */
  q?: string;
}

export interface ListInboundParams extends ListParams {
  q?: string;
}

// Forwarding rules

/**
 * Sends the emails received at an address, or at a whole inbound domain, on to other addresses, to a
 * webhook, or both. A rule with conditions takes only emails that meet all of them; one without takes
 * those that no other rule of the recipient took.
 */
export interface ForwardingRule {
  id: string;
  workspace_id: string;
  domain_id: string;
  /** An address, or `*@reply.acme.com` for every address there without a rule of its own. */
  recipient: string;
  /** The sender's name or address must contain this, in any case; empty for any sender. */
  from_contains: string;
  /** The subject must contain this, in any case; empty for any subject. */
  subject_contains: string;
  /** Another header the email must have; empty for none. */
  header_name: string;
  /** One of that header's values must contain this, in any case; empty for any value. */
  header_contains: string;
  /** The three texts are regular expressions. */
  regex: boolean;
  forward_to: string[];
  /** The webhook that gets `email.received` for the emails the rule takes. */
  webhook_id: string | null;
  enabled: boolean;
  /** False when the recipient is no longer on an inbound domain. */
  receiving: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateForwardingRuleParams {
  /** An address on one of your inbound domains, or `*@reply.acme.com` for every address there. */
  recipient: string;
  /** Only emails whose sender's name or address contains this, in any case, such as `@stripe.com`. Up to 200 characters. */
  from_contains?: string;
  /** Only emails whose subject contains this, in any case. Up to 200 characters. */
  subject_contains?: string;
  /** Only emails with this header, such as `List-Id`. */
  header_name?: string;
  /** Only emails with this in one of that header's values, in any case. Up to 200 characters. */
  header_contains?: string;
  /** Read `from_contains`, `subject_contains` and `header_contains` as regular expressions (RE2), in any case. Default `false`. */
  regex?: boolean;
  /** One address or up to 5; each gets its own copy. A rule needs this, a `webhook_id`, or both. */
  forward_to?: string | string[];
  /** A webhook that gets `email.received` for the emails the rule takes, whichever events it is subscribed to; `null` for none. */
  webhook_id?: string | null;
  /** Default `true`. */
  enabled?: boolean;
}

export type UpdateForwardingRuleParams = Partial<Omit<CreateForwardingRuleParams, "recipient">>;

// Webhooks

export type WebhookEventType =
  | "email.sent"
  | "email.delivered"
  | "email.delivery_delayed"
  | "email.bounced"
  | "email.complained"
  | "email.opened"
  | "email.clicked"
  | "email.failed"
  | "email.received"
  | ChangeWebhookEventType
  | InboxWebhookEventType;

/** Contacts, domains, suppressions (https://postilon.com/docs/webhooks#contact-domain-and-suppression-events) and what is left to send with (https://postilon.com/docs/webhooks#balance-events). */
export type ChangeWebhookEventType =
  | "contact.created"
  | "contact.updated"
  | "contact.deleted"
  | "domain.created"
  | "domain.updated"
  | "domain.deleted"
  | "suppression.added"
  | "suppression.removed"
  | "credits.low"
  | "quota.low";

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
  | "inbox.thread.labels.updated"
  | "inbox.thread.assigned"
  | "inbox.thread.unassigned"
  | "inbox.draft.created"
  | "inbox.draft.updated"
  | "inbox.draft.deleted"
  | "inbox.draft.sent";

export interface Webhook {
  id: string;
  workspace_id: string;
  url: string;
  description: string;
  /** `whsec_…`: the key for `verifySignature`. */
  signing_secret: string;
  /** `"*"` gets every type, including those added later. */
  subscribed_events: Array<WebhookEventType | "*">;
  /** The streams whose email events it gets; empty for every stream. */
  streams: string[];
  is_active: boolean;
  /** Events are collected for a few seconds and sent as an array of up to 100 in one request. */
  batch: boolean;
  /** The names of the headers you add to its requests, sorted. Their values are not shown again. */
  header_names: string[];
  /** Until when requests are signed with the old secret too, after `webhooks.rotateSecret`; absent otherwise. */
  old_secret_expires_at?: string;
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
  /** Get the events of email in these streams only. Leave out for every stream; events about anything else are not affected. */
  streams?: string[];
  /** `true` collects events for up to 5 seconds and posts an array of up to 100 events in one request. */
  batch?: boolean;
  /** Up to 10 headers for every request to the endpoint, such as `{ "DD-API-KEY": "…" }`. Kept encrypted. */
  headers?: Record<string, string>;
}

export interface UpdateWebhookParams {
  url?: string;
  description?: string;
  subscribed_events?: Array<WebhookEventType | "*">;
  /** An empty list is every stream. */
  streams?: string[];
  is_active?: boolean;
  /** Whether the endpoint gets events in batches. Requests from then on have the new form. */
  batch?: boolean;
  /** Headers to add or replace, by name; `null` removes one. The others stay. A `url` with another host needs every value again. */
  headers?: Record<string, string | null>;
}

export interface WebhookDelivery {
  id: string;
  webhook_id: string;
  workspace_id: string;
  url: string;
  event_type: WebhookEventType | "webhook.test";
  /** The event's JSON, as a string. An endpoint with `batch` got it in an array with others. */
  payload: string;
  signature: string;
  response_status: number;
  attempt_count: number;
  status: "pending" | "delivered" | "failed";
  next_attempt_at?: string;
  last_error?: string;
  created_at: string;
}

export interface RotateWebhookSecretParams {
  /** How long the old secret signs too, in hours from 0 to 24; 24 by default. */
  keep_old_hours?: number;
}

export interface ListWebhookDeliveriesParams extends ListParams {
  webhook_id?: string;
  /** Only deliveries with this status. */
  status?: WebhookDelivery["status"];
}

/** The JSON body Postilon posts to a webhook endpoint; one with `batch` gets an array of them. Narrow on `type`. */
export type WebhookEvent =
  | EmailWebhookEvent
  | InboundWebhookEvent
  | ContactWebhookEvent
  | DomainWebhookEvent
  | SuppressionWebhookEvent
  | CreditsLowWebhookEvent
  | QuotaLowWebhookEvent
  | InboxWebhookEvent
  | InboxDeletedWebhookEvent
  | InboxEmailWebhookEvent
  | InboxThreadFolderWebhookEvent
  | InboxThreadReadWebhookEvent
  | InboxThreadLabelsWebhookEvent
  | InboxThreadAssignedWebhookEvent
  | InboxThreadUnassignedWebhookEvent
  | InboxDraftWebhookEvent
  | InboxDraftDeletedWebhookEvent
  | InboxDraftSentWebhookEvent
  | TestWebhookEvent;

export interface EmailWebhookEvent {
  id: string;
  type: Exclude<WebhookEventType, "email.received" | ChangeWebhookEventType | InboxWebhookEventType>;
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

/** `contact.*`: `data` is the contact as the API returns it; for `contact.deleted`, as it was. */
export interface ContactWebhookEvent {
  id: string;
  type: "contact.created" | "contact.updated" | "contact.deleted";
  created_at: string;
  workspace_id: string;
  data: Contact;
}

/** `domain.*`: `data` is the domain as the API returns it; for `domain.deleted`, as it was. */
export interface DomainWebhookEvent {
  id: string;
  type: "domain.created" | "domain.updated" | "domain.deleted";
  created_at: string;
  workspace_id: string;
  data: Domain;
}

/** `suppression.*`: `data` is the suppression as the API lists it. */
export interface SuppressionWebhookEvent {
  id: string;
  type: "suppression.added" | "suppression.removed";
  created_at: string;
  workspace_id: string;
  data: Suppression;
}

/** `credits.low`: the credits fell below the alert level set in the dashboard, or ran out. */
export interface CreditsLowWebhookEvent {
  id: string;
  type: "credits.low";
  created_at: string;
  workspace_id: string;
  data: {
    credit_balance: number;
    /** Auto-recharge is on but reached its monthly limit, so it buys no more this month. */
    auto_recharge_limited: boolean;
  };
}

/** `quota.low`: 80% of the plan's emails this month are used, or all of them. */
export interface QuotaLowWebhookEvent {
  id: string;
  type: "quota.low";
  created_at: string;
  workspace_id: string;
  data: {
    /** `free`, or a paid plan such as `pro_30k`. */
    plan: string;
    /** The plan's emails a month. */
    emails: number;
    used: number;
    resets_at: string;
    /** Credits left for emails beyond the plan. */
    credit_balance: number;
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

export interface InboxThreadAssignedWebhookEvent {
  id: string;
  type: "inbox.thread.assigned";
  created_at: string;
  workspace_id: string;
  data: InboxThreadEventData & {
    assignee_email: string;
    /** `null` when nobody had the thread. */
    previous_assignee_email: string | null;
    /** `null` when an API key assigned it. */
    assigned_by_email: string | null;
  };
}

export interface InboxThreadUnassignedWebhookEvent {
  id: string;
  type: "inbox.thread.unassigned";
  created_at: string;
  workspace_id: string;
  data: InboxThreadEventData & { previous_assignee_email: string };
}

/** The draft without its `html` and `text`; `thread_id` and `thread` only for a reply. */
export interface InboxDraftWebhookEvent {
  id: string;
  type: "inbox.draft.created" | "inbox.draft.updated";
  created_at: string;
  workspace_id: string;
  data: InboxDraftEventData & { draft: Omit<InboxDraft, "object" | "inbox_id" | "html" | "text"> };
}

export interface InboxDraftDeletedWebhookEvent {
  id: string;
  type: "inbox.draft.deleted";
  created_at: string;
  workspace_id: string;
  data: InboxDraftEventData;
}

/** Follows `inbox.email.sent` for the same email. */
export interface InboxDraftSentWebhookEvent {
  id: string;
  type: "inbox.draft.sent";
  created_at: string;
  workspace_id: string;
  data: InboxThreadEventData & {
    draft_id: string;
    draft: Omit<InboxDraft, "object" | "inbox_id" | "html" | "text">;
    email_id: string;
  };
}

export interface InboxDraftEventData {
  source: "api" | "dashboard";
  inbox_id: string;
  draft_id: string;
  thread_id?: string;
  thread?: InboxThread;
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
  /** A tag as `name:value`, such as `category:receipt`, or a tag's name for all its values. */
  tag?: string;
  /** The ID of the template the emails were sent with. */
  template_id?: string;
}

export interface AnalyticsCounts {
  sent: number;
  delivered: number;
  opened: number;
  /** Of `opened`, those only loaded by the email app itself (https://postilon.com/docs/domains#automatic-opens). */
  machine_opened: number;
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
  /**
   * Per mailbox provider of the recipients (Cc and Bcc included), most recipients first; `rates` in
   * percent of `recipients`. Company domains at Google Workspace count as `gmail`, those at
   * Microsoft 365 as `outlook`. Emails that were not sent do not count.
   */
  providers: Array<{
    provider: "gmail" | "outlook" | "yahoo" | "icloud" | "other";
    recipients: number;
    delivered: number;
    bounced: number;
    opened: number;
    complained: number;
    rates: { delivered: number; bounced: number; opened: number; complained: number };
  }>;
  /**
   * Per tag, most emails first, at most 100; `rates` in percent of `emails`. An email counts under
   * each of its tags. The tags Postilon gives the emails of broadcasts and automations are left out.
   */
  tags: Array<{
    name: string;
    value: string;
    emails: number;
    delivered: number;
    bounced: number;
    opened: number;
    clicked: number;
    complained: number;
    rates: { delivered: number; bounced: number; opened: number; clicked: number; complained: number };
  }>;
  /** Per template, most emails first, at most 100; `rates` in percent of `emails`. */
  templates: Array<{
    template_id: string;
    /** Empty when the template was deleted. */
    name: string;
    emails: number;
    delivered: number;
    bounced: number;
    opened: number;
    clicked: number;
    complained: number;
    rates: { delivered: number; bounced: number; opened: number; clicked: number; complained: number };
  }>;
  /**
   * The links clicked in the range, those clicked in most emails first, at most 100. A link is
   * counted without its query and fragment; links to unsubscribe are left out.
   */
  links: Array<{
    url: string;
    clicks: number;
    /** How many emails it was clicked in. */
    emails: number;
  }>;
  bounces: { permanent: number; transient: number; undetermined: number; suppressed: number };
}

// Workspace

export interface WorkspaceUsage {
  /** Domains in the workspace. */
  domains: number;
  /** How many domains the plan allows; `-1` for no limit. */
  domains_limit: number;
  /** Requests per second the workspace may make. */
  api_rate_limit: number;
  members: number;
  /** Pending invitations. */
  invited: number;
}

export interface AuditLogParams extends ListParams {
  /** Only actions on this kind of thing, the part before the dot: `account`, `api_key`, `domain`, … */
  type?: string;
  /** Only what this person did, by user ID; `api` for API keys and connected apps. */
  actor?: string;
  /** Only the last N days. Ignored with `from` or `to`. */
  days?: 1 | 7 | 30 | 90 | 365;
  /** Only entries made on this day (`YYYY-MM-DD`) or later. */
  from?: string;
  /** Only entries made on this day (`YYYY-MM-DD`) or earlier. */
  to?: string;
  /** An IANA time zone for `from` and `to`, default `UTC`. */
  tz?: string;
}

/** One change in the workspace, or one sign-in of a member. */
export interface AuditLogEntry {
  id: string;
  /** `editor` is someone in the embedded template editor; `actor_name` is then the session's `customer`. */
  actor_type: "user" | "api_key" | "app" | "editor" | "system";
  actor_id: string;
  /** Empty for a person who deleted their account. */
  actor_name: string;
  /** People only; otherwise empty. */
  actor_email: string;
  /** Such as `api_key.created`, `domain.deleted` or `account.signed_in`; new ones may be added. */
  action: string;
  target_id: string;
  target_name: string;
  /** What changed, by the action. */
  detail: Record<string, unknown>;
  created_at: string;
}

// API keys

/** `write` includes `read`. A part that is left out is closed to the key. */
export type ApiKeyAccess = "read" | "write";

/** What a key with the scope `custom` may do. API keys, credits and workspace settings are always closed to it. */
export interface ApiKeyPermissions {
  /** Emails and uploaded files. Sending, also through the SMTP relay, needs `write`. */
  emails?: ApiKeyAccess;
  templates?: ApiKeyAccess;
  domains?: ApiKeyAccess;
  /** Contacts, contact properties, segments, topics and signup forms. */
  audience?: ApiKeyAccess;
  /** Broadcasts and marketing settings. */
  broadcasts?: ApiKeyAccess;
  /** Automations and custom events. */
  automations?: ApiKeyAccess;
  /** Inboxes, received emails and forwarding rules. */
  inboxes?: ApiKeyAccess;
  /** `read` shows the endpoints' signing secrets. */
  webhooks?: ApiKeyAccess;
  suppressions?: ApiKeyAccess;
  streams?: ApiKeyAccess;
  /** Metrics and analytics. */
  analytics?: ApiKeyAccess;
  /** API and SMTP logs, which hold the content of requests to every part of the API. */
  logs?: ApiKeyAccess;
  /** The workspace's audit log. Only an Owner or Admin can give it, in the dashboard. */
  audit_log?: "read";
}

export interface ApiKey {
  id: string;
  workspace_id: string;
  name: string;
  /** The key's first characters, to tell it apart; the secret is shown only when it is created. */
  key_prefix: string;
  scope: "full_access" | "sending_access" | "custom";
  /** Set when `scope` is `custom`. */
  permissions?: ApiKeyPermissions;
  environment: "live" | "test";
  /** Set: the key sends only from this domain. */
  domain_id?: string;
  /** Set: the key sends only in this stream. */
  stream?: string;
  /** Set: the key works only from these IPv4 addresses and ranges, in CIDR notation. */
  ip_allowlist?: string[];
  last_used_at?: string;
  expires_at?: string;
  /** The key is refused until it is resumed: someone paused it, or it was not used for 90 days in a workspace that pauses such keys. */
  paused_at?: string;
  revoked_at?: string;
  /** Postilon revoked the key because it was found in a public place, such as a public repository. */
  leaked?: boolean;
  /** Where it was found, when known. */
  leaked_url?: string;
  status: "active" | "paused" | "revoked" | "expired";
  created_at: string;
}

export interface CreateApiKeyParams {
  name: string;
  /** Default `full_access`; `sending_access` can only call `/v1/emails`, `custom` only what `permissions` allow. */
  scope?: "full_access" | "sending_access" | "custom";
  /** Required when `scope` is `custom`, and only then. */
  permissions?: ApiKeyPermissions;
  /** Default `live`. */
  environment?: "live" | "test";
  /** Days until the key expires, at most 3650; without it the key never expires. */
  expires_in_days?: number;
  /** The key can only send from this domain. */
  domain_id?: string;
  /** The key sends in this stream, and only in it. */
  stream?: string;
  /** The key works only from these IPv4 addresses or CIDR ranges, at most 50. Without it, from anywhere the workspace allows. */
  ip_allowlist?: string[];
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

/** The workspace's monthly plan. Its emails are used before credits. */
export interface Plan {
  /** `free`, or a paid plan such as `pro_30k`. */
  id: string;
  /** A smaller plan that starts at `resets_at`, or `""`. */
  next: string;
  /** When a canceled plan ends, or `null`. */
  ends_at: string | null;
  /** The plan's emails this month: one per recipient, and one more for each MB of attachments above the first. */
  emails: number;
  used: number;
  /** When the next month starts; `null` without emails. Unused emails do not carry over. */
  resets_at: string | null;
  /** Since when the renewal could not be charged, or `null`. The emails stop 3 days later. */
  unpaid_since: string | null;
}

export interface Credits {
  plan: Plan;
  /** Credits for emails beyond the plan's. */
  credit_balance: number;
  /** The next unused credits to expire (credits last 90 days), or `null`. */
  next_expiry: { at: string; credits: number } | null;
  /** Live recipients sent in the last 24 hours. */
  live_sent_24h: number;
  /** Emails used per month (`YYYY-MM`), the plan's and credits, the last 12 months with any use, newest first. */
  monthly_usage: Array<{ month: string; credits: number }>;
}

export interface CreditLedgerEntry {
  id: string;
  workspace_id: string;
  /** Positive when credits were added, negative when used. */
  amount: number;
  balance_after: number;
  /** Such as `topup`, `auto_recharge`, `usage` or `refund`; `plan_usage` and `plan_refund` are emails of the plan and leave the balance as it is. */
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
  /** A language tag such as `id` or `pt-BR`, which chooses the translation of a broadcast or automation email; empty when not known. */
  language: string;
  /** True stops every broadcast to the contact. */
  unsubscribed: boolean;
  properties: Record<string, PropertyValue>;
  created_at: string;
  updated_at: string;
  /** When the contact last opened a broadcast or automation email, to the hour; opens by the email app itself don't count. */
  last_opened_at: string | null;
  /** When the contact last clicked in a broadcast or automation email, to the hour. */
  last_clicked_at: string | null;
}

export interface CreateContactParams {
  email: string;
  first_name?: string;
  last_name?: string;
  /** A language tag such as `id`, `en` or `pt-BR`. */
  language?: string;
  unsubscribed?: boolean;
  /** Values for properties defined with `contactProperties.create`. */
  properties?: Record<string, PropertyValue>;
  segments?: Array<{ id: string }>;
  topics?: TopicChoice[];
  /** How the person agreed, kept in the contact's consent records (`contacts.listConsents`). */
  consent?: Consent;
}

/** Only the fields given change. `properties` are merged; a `null` value removes one. */
export interface UpdateContactParams {
  first_name?: string;
  last_name?: string;
  /** A language tag such as `id`, `en` or `pt-BR`; empty removes it. */
  language?: string;
  unsubscribed?: boolean;
  properties?: Record<string, PropertyValue | null>;
  /** Segments to add the contact to. */
  segments?: Array<{ id: string }>;
  topics?: TopicChoice[];
  /** How the person agreed, kept in the contact's consent records (`contacts.listConsents`). */
  consent?: Consent;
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

/** What you know about how a contact agreed to your email. Give `place`, `text` or both. */
export interface Consent {
  /** Where the person agreed, such as `Checkout page`: at most 200 characters. */
  place?: string;
  /** The words they agreed to: at most 2,000 characters. */
  text?: string;
  /** When, as an RFC 3339 time, if not now. */
  given_at?: string;
}

/** One change of a contact's subscriptions: how it came to get your marketing email, or stopped. */
export interface ContactConsent {
  subscription: Subscription;
  /** The topic; `null` for marketing email as a whole (the contact's `unsubscribed`). */
  topic_id: string | null;
  /** The topic's name at the time. */
  topic_name: string | null;
  /**
   * What made the change. `form_confirmed` is a signup confirmed by email (double opt-in), `one_click` the
   * unsubscribe button of the person's mail app.
   */
  source:
    | "api"
    | "dashboard"
    | "import"
    | "form"
    | "form_confirmed"
    | "automation"
    | "preference_page"
    | "unsubscribe_page"
    | "one_click";
  /** The ID of the API key, user, import, form, automation or email. */
  source_id?: string;
  /** As given with the request; absent without one. */
  consent?: Consent;
  created_at: string;
}

export interface UpdateContactTopicsParams {
  topics: TopicChoice[];
}

/** Which CSV column holds each field, by the column's name in the header row. */
export interface ContactColumnMap {
  email: string;
  first_name?: string;
  last_name?: string;
  /** Language tags such as `id` or `pt-BR`; a row with anything else counts as invalid. */
  language?: string;
  unsubscribed?: string;
  /** Property key → column name (or `{ column }`). */
  properties?: Record<string, string | { column: string }>;
}

export interface ImportContactsParams {
  /** The CSV, with a header row: its text, bytes or a `Blob`. Up to 20 MB. */
  file: string | Uint8Array | Blob;
  /** Defaults to `contacts.csv`. */
  filename?: string;
  /** Without it, columns named `email`, `first_name`, `last_name`, `language`, `unsubscribed` or a property key are used. */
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

/** Who is in a dynamic segment: one rule, or all (`and`) or any (`or`) of up to 20, nested at most 3 deep. */
export type SegmentConditions =
  | {
      type: "rule";
      /**
       * `contact.email`, `contact.first_name`, `contact.last_name`, `contact.language`, `contact.unsubscribed`,
       * `contact.created_at`, `contact.last_opened_at`, `contact.last_clicked_at`, `contact.properties.<key>`, `topic.<topic_id>` (`true` when
       * the contact receives it), `segment.<segment_id>` (`true` when the contact is in that segment, one filled by hand)
       * or `broadcast.<broadcast_id>`.
       */
      field: string;
      /**
       * `within_days` and `older_than_days` are for `contact.created_at`; `within_days`, `not_within_days` (never
       * counts too), `exists` and `is_empty` for `contact.last_opened_at` and `contact.last_clicked_at`. A
       * `broadcast.<broadcast_id>` takes only `received`, `opened`, `not_opened`, `clicked` and `not_clicked`; the two
       * with `not` are contacts who did receive it.
       */
      operator:
        | ConditionOperator
        | "within_days"
        | "older_than_days"
        | "not_within_days"
        | "received"
        | "opened"
        | "not_opened"
        | "clicked"
        | "not_clicked";
      /** Of the field's type; a number of days for the fields about time. Not for `exists`, `is_empty` and a broadcast's operators. */
      value?: string | number | boolean;
    }
  | { type: "and" | "or"; rules: SegmentConditions[] };

export interface Segment {
  id: string;
  name: string;
  contact_count: number;
  /** The conditions of a dynamic segment; `null` for one filled by hand. */
  conditions: SegmentConditions | null;
  created_at: string;
}

export interface SegmentParams {
  /** 1 to 100 characters. */
  name: string;
  /** Makes the segment dynamic: it holds the contacts that meet them, kept up to date. */
  conditions?: SegmentConditions;
}

export interface UpdateSegmentParams {
  name?: string;
  /** Replaces a dynamic segment's conditions; refused for a segment filled by hand. */
  conditions?: SegmentConditions;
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

export interface FormField {
  /** `email` (every form has it), `first_name`, `last_name` or a contact property's key. */
  key: string;
  label: string;
  type: ContactProperty["type"];
  required: boolean;
}

/** The email that asks someone to confirm their signup, and what the form says meanwhile. */
export interface FormConfirmation {
  /** An address on a verified domain, such as `Acme <news@acme.com>`. */
  from: string;
  /** A published template, by ID or alias, to send instead of the texts below; it has the link as `{{confirm_url}}`. Empty for none. */
  template_id: string;
  subject: string;
  text: string;
  button_label: string;
  /** Shown after a signup, until it is confirmed. */
  pending_message: string;
}

/** Your own Cloudflare Turnstile widget, as the form's captcha. */
export interface FormTurnstile {
  /** Empty for a form without a captcha. */
  site_key: string;
}

/** A public page, and an address for your own HTML form, that adds people to the Audience. */
/** A part of a form's landing page, below the form. Texts are plain, never HTML. */
export interface FormPageSection {
  type: "text" | "image" | "features" | "faq" | "quote";
  /** Of a `quote`, who said it. */
  title: string;
  /** Of an `image`, what it shows. */
  text: string;
  /** Only for an `image`. */
  image_url: string;
  /** Only for `features` and `faq`; at most 20. */
  items: { title: string; text: string }[];
}

/** Makes the form's page a landing page, once it has an image or a section. */
export interface FormPage {
  /** Shown next to the form, and in link previews. */
  image_url: string;
  /** Below the form, in this order; at most 20. */
  sections: FormPageSection[];
  /** At the foot of the page, such as a privacy policy; at most 10. */
  links: { label: string; url: string }[];
  /** For search engines and link previews. */
  meta_description: string;
  /** Whether search engines may show the page; only on your own domain. */
  indexed: boolean;
}

export interface Form {
  id: string;
  name: string;
  /** A `paused` form takes no signups. */
  status: "active" | "paused";
  title: string;
  description: string;
  fields: FormField[];
  button_label: string;
  success_message: string;
  /** Where people go after signing up, or after confirming; empty for the success message. */
  redirect_url: string;
  /** The segments people are added to. */
  segment_ids: string[];
  /** The topics people are subscribed to. */
  topic_ids: string[];
  /** Whether people must confirm from an email before they become a contact. */
  double_opt_in: boolean;
  /** Whether temporary addresses, and domains that cannot receive email, are refused. */
  check_addresses: boolean;
  turnstile: FormTurnstile;
  /** The domain whose tracking subdomain the form is on; empty for Postilon's address. */
  domain: string;
  confirmation: FormConfirmation;
  page: FormPage;
  /** The form's page, which also takes its signups. */
  url: string;
  /** People who signed up; with double opt-in, those who confirmed. */
  signups: number;
  /** Signups that wait for their confirmation; deleted after 7 days. */
  pending: number;
  created_at: string;
  updated_at: string;
}

export interface FormFieldParams {
  /** `email`, `first_name`, `last_name` or a contact property's key. */
  key: string;
  label?: string;
  required?: boolean;
}

export interface UpdateFormParams {
  /** For you; people see `title`. */
  name?: string;
  status?: Form["status"];
  title?: string;
  description?: string;
  /** Replaces every field. The email address is added when it is left out. At most 20. */
  fields?: FormFieldParams[];
  button_label?: string;
  success_message?: string;
  redirect_url?: string;
  /** Segments filled by hand; dynamic ones are refused. */
  segment_ids?: string[];
  topic_ids?: string[];
  /** Defaults to `true`, which needs `confirmation.from` while the form is active. */
  double_opt_in?: boolean;
  /** Refuse temporary addresses, and domains that cannot receive email. Defaults to `true`. */
  check_addresses?: boolean;
  /** Both keys of the widget; the secret key is never shown again. An empty `site_key` turns the captcha off. */
  turnstile?: { site_key?: string; secret_key?: string };
  /** A domain of yours with an active tracking subdomain, to show the form there. Empty for Postilon's address. */
  domain?: string;
  confirmation?: Partial<FormConfirmation>;
  /** What surrounds the form on its page. `sections` and `links` are each replaced whole. */
  page?: Partial<Omit<FormPage, "sections">> & { sections?: (Pick<FormPageSection, "type"> & Partial<FormPageSection>)[] };
}

export interface CreateFormParams extends UpdateFormParams {
  name: string;
}

/** The latest signup of an address with a form. */
export interface FormSubmission {
  email: string;
  /** What the person filled in, by field key. */
  fields: Record<string, PropertyValue>;
  status: "pending" | "confirmed";
  /** The contact, once confirmed. */
  contact_id: string | null;
  submitted_at: string;
  confirmed_at: string | null;
}

export interface ListFormSubmissionsParams extends ListParams {
  status?: FormSubmission["status"];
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
  /** The most marketing emails, of all broadcasts and automations together, a contact gets; `null` for no limit. */
  contact_limit: ContactLimit | null;
}

/** At most `emails` marketing emails to a contact within `days` days. */
export interface ContactLimit {
  /** 1 to 100. */
  emails: number;
  /** 1 to 30. */
  days: number;
}

/** A setting left out stays as it is. */
export type UpdateMarketingSettingsParams = Partial<MarketingSettings>;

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
  /**
   * Why a scheduled broadcast went back to draft unsent, or why a sent A/B test's winner did not go
   * to the rest of the segment; empty otherwise.
   */
  status_reason: "" | "card_required" | "contacts_over_limit" | "marketing_limit_reached" | (string & {});
  /** `null` without an A/B test. */
  ab_test: BroadcastABTest | null;
  /** The content in other languages; empty without any. */
  translations: ContentTranslation[];
  /** Each contact's email goes out at the hour they usually open email, within 24 hours of the start. */
  best_time: boolean;
  scheduled_at: string | null;
  sent_at: string | null;
  recipients: number;
  created_at: string;
  updated_at: string;
  /** On `broadcasts.get` once sent. */
  stats?: BroadcastStats;
  /** `null` unless the workspace requires approval of broadcasts, or the broadcast got it. */
  approval: BroadcastApproval | null;
}

/** Whether another Owner or Admin approved the broadcast in the dashboard; a change of it starts over. */
export interface BroadcastApproval {
  /** `needed` until a member asks for it. The broadcast can be sent once it is `approved`. */
  status: "needed" | "requested" | "approved";
  /** The email address of who asked for it; empty until then. */
  requested_by: string;
  requested_at: string | null;
  /** The email address of who approved it; empty until then. */
  approved_by: string;
  approved_at: string | null;
}

/** A broadcast's emails by outcome. */
export interface BroadcastStats {
  recipients: number;
  delivered: number;
  opened: number;
  /** Of `opened`, those only loaded by the email app itself (https://postilon.com/docs/domains#automatic-opens). */
  machine_opened: number;
  clicked: number;
  bounced: number;
  complained: number;
  unsubscribed: number;
  failed: number;
  canceled: number;
  /** Not sent, because the contact had already got as many marketing emails as `contact_limit` allows. */
  limited: number;
}

/** The letter of an A/B test's version. */
export type ABVersionLetter = "a" | "b" | "c" | "d";

/** What a version of an A/B test has of its own; what is left out or empty is the same as version A's. */
export interface ABVersionParams {
  /** Another sender, on a verified domain. */
  from?: string;
  subject?: string;
  preview_text?: string;
  /** Its content, with an unsubscribe link; `html` and `text` both left out, version A's. */
  html?: string;
  text?: string;
  /** The visual editor's design of `html`. */
  design?: Record<string, unknown> | null;
}

export interface ABVersion {
  /** Left out when it is the same as version A's. */
  from?: string;
  subject: string;
  preview_text: string;
  /** Empty when it is the same as version A's, and in `broadcasts.list`; `text` and `design` too. */
  html: string;
  text: string;
  design?: Record<string, unknown> | null;
}

/** Which version leads an A/B test, and how sure that is. */
export interface ABTestResult {
  leader: ABVersionLetter;
  /** How unlikely it is that the lead is chance, in percent up to 99.9; `null` while there are too few emails to tell. */
  confidence: number | null;
  /** The confidence is 95 or more. */
  significant: boolean;
}

/** Each version's results by letter; `c` and `d` only when the test has them. */
export type ABTestStats = { a: BroadcastStats; b: BroadcastStats; c?: BroadcastStats; d?: BroadcastStats };

/**
 * Version B of a broadcast, up to two more, and how they are tested: a sample of the segment gets
 * version A (the broadcast's own sender, subject, preview text and content) or another version, in
 * equal shares, and the best one goes to the rest. Every version must differ.
 */
export interface BroadcastABTestParams extends ABVersionParams {
  /** Versions C and D. */
  more_versions?: ABVersionParams[];
  /** The part of the segment in the test, 10 to 100 percent; 20 by default. 100 tests on everyone, without a winner. */
  sample_percent?: number;
  /** The winner is the version with the higher rate of this; `opened` by default. */
  metric?: "opened" | "clicked";
  /** Hours from the test to choosing the winner, 1 to 72; 4 by default. */
  wait_hours?: number;
}

export interface BroadcastABTest extends ABVersion {
  /** Versions C and D; left out without them. */
  more_versions?: ABVersion[];
  sample_percent: number;
  metric: "opened" | "clicked";
  wait_hours: number;
  /** When the winner is chosen; `null` until the test is sent. The broadcast is `sending` until then. */
  winner_at: string | null;
  /** Empty until it is chosen. */
  winner: "" | ABVersionLetter;
  /** The test's own emails, on `broadcasts.get` once sent. */
  stats?: ABTestStats;
  /** On `broadcasts.get` once sent. */
  result?: ABTestResult;
}

/**
 * A broadcast's, or an automation email's, content in another language. A contact gets the one in
 * their language, else in the wider language (`pt` for `pt-BR`), else the main content.
 */
export interface ContentTranslationParams {
  /** A language tag such as `id`, `en` or `pt-BR`. */
  language: string;
  /** Left out or empty, the main subject. */
  subject?: string;
  /** Left out or empty, the main preview text. */
  preview_text?: string;
  /** The content, with an unsubscribe link; `html` and `text` both left out, the main content. */
  html?: string;
  text?: string;
  /** The visual editor's design of `html`. */
  design?: Record<string, unknown> | null;
}

export interface ContentTranslation {
  language: string;
  subject: string;
  preview_text: string;
  /** Empty when it is the main content, and in `broadcasts.list`; `text` and `design` too. */
  html: string;
  text: string;
  design?: Record<string, unknown> | null;
}

export interface ChooseBroadcastWinnerParams {
  /** The version the rest of the segment gets. */
  winner: ABVersionLetter;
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
  /** Replaces the whole A/B test; `null` removes it. */
  ab_test?: BroadcastABTestParams | null;
  /** Up to 20 other languages, all of them at once; `null` or an empty list removes them. Not together with `ab_test`. */
  translations?: ContentTranslationParams[] | null;
  /** Send each contact's email at the hour they usually open email, within 24 hours of the start. Not together with `ab_test`. */
  best_time?: boolean;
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
  /**
   * Sends other versions to an equal share of the contacts each, until the step is changed. A contact
   * always gets the same version. The results are in `ab_tests` on `automations.get`.
   */
  ab_test?: ABVersionParams & {
    /** Versions C and D. */
    more_versions?: ABVersionParams[];
    /** What the results compare; `opened` by default. */
    metric?: "opened" | "clicked";
    /** Set by Postilon: when the versions last changed. */
    started_at?: string;
  };
  /** Up to 20 other languages. Not together with `ab_test`. */
  translations?: ContentTranslationParams[];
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
       * Such as `event.plan`, `contact.plan`, `segment.<id>`, `topic.<id>`, `email.opened` or `email.clicked` (`true` when the
       * contact opened, or clicked in, an email of this run; only with `eq`), or, after a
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
  /** A language tag such as `id`; one that is not a language tag fails the step. */
  language?: string | AutomationVariable;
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

/** An event that ends the contact's runs early, as `exited`: once an order is paid, no more cart reminders. */
export interface AutomationExitEvent {
  /** Such as `order.paid`. */
  event_name: string;
  /** Which events count, read as a `wait_for_event` step's `filter_rule`. */
  filter_rule?: AutomationCondition;
}

/** The event that counts a run as having reached the automation's goal. The run goes on as it was. */
export interface AutomationGoal {
  /** Such as `order.paid`. */
  event_name: string;
  /** Which events count, read as a `wait_for_event` step's `filter_rule`. */
  filter_rule?: AutomationCondition;
}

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
  /** The events that end a contact's run early. */
  exit_events: AutomationExitEvent[];
  /** Ends a contact's run early, before its next step, once the contact matches; `null` without one. */
  exit_condition: AutomationCondition | null;
  /** Counts the runs whose contact receives this event, without ending them; `null` without one. */
  goal: AutomationGoal | null;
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
    /** Ended by an exit event or the exit condition. */
    exited: number;
    emails: number;
    /** Runs whose contact received the goal's event while the run was in progress, or within 30 days of its start. */
    goal_reached: number;
  };
  /** The results of each A/B test in the steps, since its versions last changed; on `automations.get`, left out without a test. */
  ab_tests?: Array<{
    /** The step's key. */
    key: string;
    metric: "opened" | "clicked";
    stats: ABTestStats;
    result: ABTestResult;
  }>;
}

/** A draft or paused automation can change everything; an active one only its `name`. */
export interface UpdateAutomationParams {
  name?: string;
  trigger?: AutomationTrigger;
  steps?: AutomationStep[];
  /** At most 5; `[]` removes them. */
  exit_events?: AutomationExitEvent[];
  /**
   * Checked before each step: once the contact matches, its run ends as `exited`. Fields start with `contact.`,
   * `segment.`, `topic.` or `event.`; `null` removes it.
   */
  exit_condition?: AutomationCondition | null;
  /** `null` removes it. */
  goal?: AutomationGoal | null;
}

export interface CreateAutomationParams extends UpdateAutomationParams {
  /** `active` checks and activates it at once; default `draft`. */
  status?: "draft" | "active";
}

export interface ListAutomationsParams extends ListParams {
  status?: Automation["status"];
}

export type AutomationRunStatus = "running" | "completed" | "failed" | "canceled" | "skipped" | "quota_exceeded" | "exited";

export interface AutomationRun {
  id: string;
  automation_id: string;
  contact_id: string;
  email: string;
  status: AutomationRunStatus;
  /** Such as `contact_deleted`, `skip_repeats`, `exit_event`, `exit_condition`, `marketing_limit_reached`, `card_required` or `internal_error`. */
  status_reason?: string;
  /** The exit event that ended an `exited` run; not set when the exit condition did. */
  exit_event?: string;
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
     * `property_not_found`, `property_type_mismatch`, `skip_repeats`, `exit_event`, or for `wait_for_event` `received` or `timed_out`.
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
      language?: string;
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
  /** When the contact received the automation's goal event; `null` when it did not. */
  goal_at: string | null;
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
  /** The member it is assigned to; `null` for nobody. */
  assignee_email: string | null;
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
  /** A member's email address, or `none` for the threads assigned to nobody. */
  assignee?: string;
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
  /** The email address of an active member; `null` or `""` assigns the thread to nobody. */
  assignee_email?: string | null;
}

/** A file of a thread's message. */
export interface InboxAttachment {
  index: number;
  filename: string;
  content_type: string;
  /** Bytes; only of a received one. */
  size?: number;
  /** In `inbox.email.received` and `inbox.thread.created` events: downloads a received file without an API key until `expires_at`. */
  download_url?: string;
  expires_at?: string;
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
  attachments: InboxAttachment[];
  read: boolean;
  /** The message of the thread that a sent one forwards. */
  forwarded_email_id?: string;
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

export interface ForwardInboxEmailParams {
  to: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
  /** Defaults to `Fwd:` and the message's subject. */
  subject?: string;
  /** A note above the forwarded message. */
  html?: string;
  text?: string;
  /** Files besides those of the message, which are always sent. */
  attachments?: Attachment[];
}

/** An email the inbox has not sent yet. Every member of the workspace sees it. */
export interface InboxDraft {
  object: "inbox_draft";
  id: string;
  inbox_id: string;
  /** `reply` answers `reply_to_email_id` in `thread_id`; `standalone` starts a thread. */
  type: "reply" | "standalone";
  thread_id: string | null;
  reply_to_email_id: string | null;
  /** Also send a reply to the message's other recipients. */
  reply_all: boolean;
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  html: string;
  text: string;
  /** Without their content. */
  attachments: InboxDraftAttachment[];
  created_at: string;
  updated_at: string;
  /** The member who changed it last; `null` for an API key. */
  updated_by_email: string | null;
}

export interface InboxDraftAttachment {
  id: string;
  filename: string;
  content_type: string;
  size_bytes: number;
  /** Set on an inline image, which the draft's `html` shows as `cid:<content_id>`. */
  content_id?: string;
}

export interface AddDraftAttachmentParams {
  filename: string;
  /** The file's bytes, in Base64. */
  content: string;
  /** Default `application/octet-stream`. */
  content_type?: string;
  /** Makes it an inline image that the draft's `html` shows as `cid:<content_id>`. */
  content_id?: string;
}

export interface SendInboxDraftParams {
  /** The draft's `updated_at` as you last read it: when it was changed after that, it is not sent (`409 draft_changed`). */
  expected_updated_at?: string;
}

export interface ListInboxDraftsParams extends ListParams {
  /** Only the drafts that answer messages of this thread. */
  thread_id?: string;
}

export interface InboxDraftFields {
  /** Addresses are checked when the draft is sent. */
  to?: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
  subject?: string;
  /** Giving `html` or `text` replaces both. */
  html?: string;
  text?: string;
  /** Only for a reply. */
  reply_all?: boolean;
}

export interface UpdateInboxDraftParams extends InboxDraftFields {
  /** The draft's `updated_at` as you last read it: when it was changed after that, nothing is saved (`409 draft_changed`). */
  expected_updated_at?: string;
}

export interface CreateInboxDraftParams extends InboxDraftFields {
  /** With `reply_to_email_id`: the thread and the message in it that the draft answers. */
  thread_id?: string;
  reply_to_email_id?: string;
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
