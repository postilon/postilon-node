import { errorFromResponse } from "./errors.js";
import { rendered, type WithReact } from "./react.js";
import { verifyWebhookSignature, type VerifySignatureOptions } from "./signature.js";
import type {
  AddDraftAttachmentParams,
  Analytics,
  AnalyticsParams,
  ApiKey,
  Automation,
  AutomationRun,
  Broadcast,
  BroadcastRecipient,
  CancelBroadcastResponse,
  Contact,
  ContactConsent,
  ContactImport,
  ContactProperty,
  ContactSegmentMembership,
  ContactTopic,
  CreateApiKeyParams,
  CreateApiKeyResponse,
  CreateAutomationParams,
  CreateBroadcastParams,
  CreateContactParams,
  CreateContactPropertyParams,
  CreateEventParams,
  CreateInboxDraftParams,
  CreateInboxParams,
  CreateLabelParams,
  CreateFormParams,
  CreateTopicParams,
  CustomEvent,
  CreateDomainParams,
  CreateEditorSessionParams,
  CreditLedgerEntry,
  Credits,
  CreditsParams,
  CreateStreamParams,
  CreateSuppressionParams,
  CreateTemplateParams,
  CreateWebhookParams,
  Deleted,
  Domain,
  DomainConnectLink,
  DmarcReport,
  DmarcReportParams,
  DomainVerification,
  ChooseBroadcastWinnerParams,
  CheckEmailParams,
  Email,
  EmailCheck,
  EmailValidation,
  EmailValidationList,
  EmailFilters,
  FileObject,
  ImportContactsParams,
  ImportSuppressionsParams,
  CreateForwardingRuleParams,
  ForwardingRule,
  ForwardInboundParams,
  UpdateForwardingRuleParams,
  InboundEmail,
  ForwardInboxEmailParams,
  Inbox,
  InboxDraft,
  InboxEmailResponse,
  InboxLabel,
  InboxMessage,
  InboxThread,
  List,
  ListAutomationRunsParams,
  ListAutomationsParams,
  ListBroadcastRecipientsParams,
  ListContactsParams,
  EmailEventPage,
  ListEmailEventsParams,
  ListEmailsParams,
  ListInboundParams,
  ListSuppressionsParams,
  ListFormSubmissionsParams,
  ListParams,
  ListTemplatesParams,
  ListSegmentContactsParams,
  ListInboxDraftsParams,
  ListThreadsParams,
  ListWebhookDeliveriesParams,
  MarketingSettings,
  MarketingUsage,
  NoTrackingDomain,
  ReplyInboxEmailParams,
  SearchThreadsParams,
  Segment,
  SegmentConditions,
  SegmentParams,
  SendBatchEmail,
  SendBatchOptions,
  SendBatchParams,
  SendBatchResponse,
  SendBroadcastParams,
  SendEmailOptions,
  SendEmailParams,
  SendEmailResponse,
  SendEventOptions,
  SendEventParams,
  SendEventResponse,
  SendInboxEmailParams,
  SetTrackingDomainParams,
  Stream,
  Suppression,
  SuppressionImport,
  EditorSession,
  Template,
  TemplateVersion,
  TemplateVersionSummary,
  TestAutomationStepParams,
  TestAutomationStepResponse,
  TestBroadcastParams,
  TestBroadcastResponse,
  Form,
  FormSubmission,
  Topic,
  TrackingDomain,
  UpdateAutomationParams,
  UpdateBroadcastParams,
  UpdateContactParams,
  UpdateContactPropertyParams,
  UpdateContactTopicsParams,
  UpdateDomainParams,
  UpdateEmailParams,
  UpdateEventParams,
  SendInboxDraftParams,
  UpdateInboxDraftParams,
  UpdateInboxParams,
  UpdateLabelParams,
  UpdateStreamParams,
  UpdateTemplateParams,
  UpdateThreadParams,
  UpdateSegmentParams,
  UpdateMarketingSettingsParams,
  UpdateFormParams,
  UpdateTopicParams,
  UpdateWebhookParams,
  ResendEmailParams,
  RotateWebhookSecretParams,
  UploadFileParams,
  Webhook,
  WebhookDelivery,
  WebhookEventType,
  WorkspaceUsage,
  AuditLogEntry,
  AuditLogParams,
  SharedEmail,
} from "./types.js";

export interface PostilonOptions {
  /** Defaults to `https://api.postilon.com`. */
  baseUrl?: string;
}

type Query = Record<string, string | number | boolean | undefined>;

interface RequestOptions {
  query?: Query;
  body?: unknown;
  idempotencyKey?: string;
  batchValidation?: string;
  /** How to read a successful response: JSON (the default), bytes or text. */
  as?: "json" | "bytes" | "text";
}

type RequestFn = <T>(method: string, path: string, options?: RequestOptions) => Promise<T>;

const id = (value: string) => encodeURIComponent(value);
/** A list sent as one comma-separated query value. */
const csv = (value: string | string[] | undefined) => (Array.isArray(value) ? value.join(",") : value);

/**
 * Client for the Postilon API. Every method resolves with the parsed JSON response, and
 * rejects with a `PostilonError` when the API answers with an error.
 *
 * ```ts
 * const postilon = new Postilon(process.env.POSTILON_API_KEY!);
 * await postilon.emails.send({ from: "hello@acme.com", to: "jane@example.com", subject: "Hi", text: "Hello" });
 * ```
 */
export class Postilon {
  readonly emails: Emails;
  readonly domains: Domains;
  readonly templates: Templates;
  readonly files: Files;
  readonly suppressions: Suppressions;
  readonly webhooks: Webhooks;
  readonly inbound: Inbound;
  readonly forwardingRules: ForwardingRules;
  readonly streams: Streams;
  readonly analytics: AnalyticsResource;
  readonly contacts: Contacts;
  readonly contactProperties: ContactProperties;
  readonly segments: Segments;
  readonly topics: Topics;
  readonly forms: Forms;
  readonly marketing: Marketing;
  readonly broadcasts: Broadcasts;
  readonly automations: Automations;
  readonly events: Events;
  readonly inboxes: Inboxes;
  readonly apiKeys: ApiKeys;
  readonly credits: CreditsResource;
  readonly workspaces: Workspaces;

  /** @param apiKey A `ps_live_…` or `ps_test_…` key. */
  constructor(apiKey: string, options: PostilonOptions = {}) {
    if (!apiKey) throw new Error("Postilon: an API key is required (ps_live_… or ps_test_…).");
    const baseUrl = (options.baseUrl ?? "https://api.postilon.com").replace(/\/+$/, "");

    const request: RequestFn = async <T>(method: string, path: string, { query, body, idempotencyKey, batchValidation, as }: RequestOptions = {}) => {
      const url = new URL(baseUrl + path);
      for (const [key, value] of Object.entries(query ?? {})) {
        if (value !== undefined) url.searchParams.set(key, String(value));
      }
      const headers: Record<string, string> = {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      };
      // FormData sets its own multipart Content-Type.
      const form = body instanceof FormData;
      if (body !== undefined && !form) headers["Content-Type"] = "application/json";
      if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
      if (batchValidation) headers["X-Batch-Validation"] = batchValidation;

      const res = await fetch(url, {
        method,
        headers,
        body: body === undefined ? undefined : form ? body : JSON.stringify(body),
      });
      if (res.ok && as === "bytes") return new Uint8Array(await res.arrayBuffer()) as T;
      const text = await res.text();
      if (!res.ok) throw errorFromResponse(res.status, res.headers, text);
      return (as === "text" ? text : JSON.parse(text)) as T;
    };

    this.emails = new Emails(request);
    this.domains = new Domains(request);
    this.templates = new Templates(request);
    this.files = new Files(request);
    this.suppressions = new Suppressions(request);
    this.webhooks = new Webhooks(request);
    this.inbound = new Inbound(request);
    this.forwardingRules = new ForwardingRules(request);
    this.streams = new Streams(request);
    this.analytics = new AnalyticsResource(request);
    this.contacts = new Contacts(request);
    this.contactProperties = new ContactProperties(request);
    this.segments = new Segments(request);
    this.topics = new Topics(request);
    this.forms = new Forms(request);
    this.marketing = new Marketing(request);
    this.broadcasts = new Broadcasts(request);
    this.automations = new Automations(request);
    this.events = new Events(request);
    this.inboxes = new Inboxes(request);
    this.apiKeys = new ApiKeys(request);
    this.credits = new CreditsResource(request);
    this.workspaces = new Workspaces(request);
  }
}

export class Emails {
  constructor(private readonly request: RequestFn) {}

  /** `POST /v1/emails`. `idempotencyKey` is sent as the `Idempotency-Key` header. */
  async send(params: WithReact<SendEmailParams>, options: SendEmailOptions = {}): Promise<SendEmailResponse> {
    return this.request("POST", "/v1/emails", { body: await rendered<SendEmailParams>(params), idempotencyKey: options.idempotencyKey });
  }

  /**
   * `POST /v1/emails/batch`: up to 1,000 emails. Either a list of whole emails, each with its own
   * `from`, `to`, content and `scheduled_at` (as Resend's batch send, without attachments), or shared content
   * with a `batch` of recipients. One email that cannot be sent refuses the whole batch, unless
   * `batchValidation` is `permissive`. `idempotencyKey` is sent as the `Idempotency-Key` header.
   */
  async sendBatch(params: WithReact<SendBatchEmail[] | SendBatchParams>, options: SendBatchOptions = {}): Promise<SendBatchResponse> {
    return this.request("POST", "/v1/emails/batch", {
      body: await rendered<SendBatchEmail[] | SendBatchParams>(params), idempotencyKey: options.idempotencyKey, batchValidation: options.batchValidation,
    });
  }

  /** `GET /v1/emails/{id}`, with its events. */
  get(emailId: string): Promise<Email> {
    return this.request("GET", `/v1/emails/${id(emailId)}`);
  }

  /** `GET /v1/emails`, newest first. */
  list(params: ListEmailsParams = {}): Promise<List<Email>> {
    return this.request("GET", "/v1/emails", { query: { ...params } });
  }

  /**
   * `GET /v1/emails/events`: the events of all emails, oldest first, for copying them into a warehouse. Each call goes
   * on from the last one's `next_cursor`. An event is listed about a minute after it was recorded.
   */
  listEvents(params: ListEmailEventsParams = {}): Promise<EmailEventPage> {
    return this.request("GET", "/v1/emails/events", { query: { ...params } });
  }

  /**
   * `PATCH /v1/emails/{id}`: moves a scheduled email to a new `scheduled_at` in the future (`400 invalid_scheduled_at`
   * otherwise), and adds an `email.rescheduled` event. Fails with `409 cannot_reschedule` once it is no longer `scheduled`.
   */
  update(emailId: string, params: UpdateEmailParams): Promise<Email> {
    return this.request("PATCH", `/v1/emails/${id(emailId)}`, { body: params });
  }

  /** `POST /v1/emails/{id}/cancel`: a queued or scheduled email; fails with `409 cannot_cancel` once delivery started. */
  cancel(emailId: string): Promise<Omit<Email, "source">> {
    return this.request("POST", `/v1/emails/${id(emailId)}/cancel`);
  }

  /**
   * `POST /v1/emails/{id}/resend`: sends an email again, as a new email with the same content, to the same people or to
   * those in `to`. For email sent through the API or SMTP whose content is still stored; fails with `409 cannot_resend`
   * while it waits to be sent. `idempotencyKey` is sent as the `Idempotency-Key` header.
   */
  resend(emailId: string, params: ResendEmailParams = {}, options: SendEmailOptions = {}): Promise<SendEmailResponse> {
    return this.request("POST", `/v1/emails/${id(emailId)}/resend`, { body: params, idempotencyKey: options.idempotencyKey });
  }

  /** `POST /v1/emails/check`: looks for problems in an email without sending it, and opens its links. At most 20 a minute. */
  check(params: CheckEmailParams): Promise<EmailCheck> {
    return this.request("POST", "/v1/emails/check", { body: params });
  }

  /**
   * `POST /v1/emails/validate`: whether mail to an address is likely to arrive, without sending any.
   * 40 credits per address, for workspaces with a paid plan; at most 10 a second.
   */
  validate(email: string): Promise<EmailValidation> {
    return this.request("POST", "/v1/emails/validate", { body: { email } });
  }

  /**
   * `POST /v1/emails/validate/batch`: `validate` for 1 to 100 addresses at once, about 10 a second. Credits for all
   * are needed at the start; an address listed twice costs once, and one without an answer nothing.
   */
  validateBatch(emails: string[]): Promise<EmailValidationList> {
    return this.request("POST", "/v1/emails/validate/batch", { body: { emails } });
  }

  /**
   * `POST /v1/emails/{id}/share`: a link that shows the email to anyone who has it, for 48 hours. It cannot be
   * taken back, so do not share an email with a password reset link or a code in it.
   */
  share(emailId: string): Promise<SharedEmail> {
    return this.request("POST", `/v1/emails/${id(emailId)}/share`);
  }

  /** `GET /v1/emails/export.csv`: the workspace's emails as CSV text, newest first; all of them, or those `params` match. */
  exportCsv(params: EmailFilters = {}): Promise<string> {
    return this.request("GET", "/v1/emails/export.csv", { query: { ...params }, as: "text" });
  }
}

export class Domains {
  constructor(private readonly request: RequestFn) {}

  create(params: CreateDomainParams): Promise<Domain> {
    return this.request("POST", "/v1/domains", { body: params });
  }

  list(params: ListParams = {}): Promise<List<Domain>> {
    return this.request("GET", "/v1/domains", { query: { ...params } });
  }

  get(domainId: string): Promise<Domain> {
    return this.request("GET", `/v1/domains/${id(domainId)}`);
  }

  /** Checks the domain's DNS records now. */
  verify(domainId: string): Promise<DomainVerification> {
    return this.request("POST", `/v1/domains/${id(domainId)}/verify`);
  }

  /** Turns open or click tracking on or off, or inbound email (`inbound_domain`, `""` for off). */
  update(domainId: string, params: UpdateDomainParams): Promise<Domain> {
    return this.request("PATCH", `/v1/domains/${id(domainId)}`, { body: params });
  }

  delete(domainId: string): Promise<Deleted> {
    return this.request("DELETE", `/v1/domains/${id(domainId)}`);
  }

  /**
   * A link at which the owner of the domain approves adding its missing DNS records, when its DNS is
   * at Cloudflare; `{ supported: false }` otherwise.
   */
  getConnectLink(domainId: string): Promise<DomainConnectLink> {
    return this.request("GET", `/v1/domains/${id(domainId)}/connect-link`);
  }

  /** The records DNS does not have yet as a zone file (BIND's format), to import at a DNS provider. */
  getZoneFile(domainId: string): Promise<string> {
    return this.request("GET", `/v1/domains/${id(domainId)}/zone-file`, { as: "text" });
  }

  /** What mail providers reported about the mail sent in the domain's name, by sender, and its DMARC record. */
  getDmarcReport(domainId: string, params: DmarcReportParams = {}): Promise<DmarcReport> {
    return this.request("GET", `/v1/domains/${id(domainId)}/dmarc`, { query: { ...params } });
  }

  /** The domain's tracking subdomain, or `{ hostname: null }` without one. */
  getTracking(domainId: string): Promise<TrackingDomain | NoTrackingDomain> {
    return this.request("GET", `/v1/domains/${id(domainId)}/tracking`);
  }

  /** Sets the tracking subdomain of a verified domain; add the CNAME in `record`. */
  setTracking(domainId: string, params: SetTrackingDomainParams): Promise<TrackingDomain> {
    return this.request("PUT", `/v1/domains/${id(domainId)}/tracking`, { body: params });
  }

  /** Checks the tracking subdomain's CNAME and certificate again now. */
  verifyTracking(domainId: string): Promise<TrackingDomain> {
    return this.request("POST", `/v1/domains/${id(domainId)}/tracking/verify`);
  }

  /** New emails go back to `track.postilon.com`; tracked links in emails sent through it stop working. */
  deleteTracking(domainId: string): Promise<Deleted> {
    return this.request("DELETE", `/v1/domains/${id(domainId)}/tracking`);
  }
}

export class Templates {
  constructor(private readonly request: RequestFn) {}

  create(params: CreateTemplateParams): Promise<Template> {
    return this.request("POST", "/v1/templates", { body: params });
  }

  list(params: ListTemplatesParams = {}): Promise<List<Template>> {
    return this.request("GET", "/v1/templates", { query: { ...params } });
  }

  get(templateId: string): Promise<Template> {
    return this.request("GET", `/v1/templates/${id(templateId)}`);
  }

  update(templateId: string, params: UpdateTemplateParams): Promise<Template> {
    return this.request("PATCH", `/v1/templates/${id(templateId)}`, { body: params });
  }

  /** Publishes the draft: emails sent from then on use it. */
  publish(templateId: string): Promise<Template> {
    return this.request("POST", `/v1/templates/${id(templateId)}/publish`);
  }

  /** Copies the draft into a new draft template named "<name> (copy)". */
  duplicate(templateId: string): Promise<Template> {
    return this.request("POST", `/v1/templates/${id(templateId)}/duplicate`);
  }

  /** The versions the template was published in, newest first, without their content; the newest 50 are kept. */
  listVersions(templateId: string, params: ListParams = {}): Promise<List<TemplateVersionSummary>> {
    return this.request("GET", `/v1/templates/${id(templateId)}/versions`, { query: { ...params } });
  }

  getVersion(templateId: string, version: number): Promise<TemplateVersion> {
    return this.request("GET", `/v1/templates/${id(templateId)}/versions/${version}`);
  }

  /** Copies a version into the draft, replacing it; emails use it once the draft is published. */
  restoreVersion(templateId: string, version: number): Promise<Template> {
    return this.request("POST", `/v1/templates/${id(templateId)}/versions/${version}/restore`);
  }

  /**
   * Lets one of your own customers edit this template inside your product: show the answer's `url` in
   * an iframe. Call it from your server, for the person who is signed in there.
   */
  createEditorSession(templateId: string, params: CreateEditorSessionParams): Promise<EditorSession> {
    return this.request("POST", `/v1/templates/${id(templateId)}/editor-sessions`, { body: params });
  }

  /** Ends an editor session at once. */
  deleteEditorSession(templateId: string, sessionId: string): Promise<Deleted> {
    return this.request("DELETE", `/v1/templates/${id(templateId)}/editor-sessions/${id(sessionId)}`);
  }

  delete(templateId: string): Promise<Deleted> {
    return this.request("DELETE", `/v1/templates/${id(templateId)}`);
  }
}

export class Files {
  constructor(private readonly request: RequestFn) {}

  /** Uploads an attachment to reuse in many emails as `{ file_id }`. */
  upload(params: UploadFileParams): Promise<FileObject> {
    return this.request("POST", "/v1/files", { body: params });
  }

  list(params: ListParams = {}): Promise<List<FileObject>> {
    return this.request("GET", "/v1/files", { query: { ...params } });
  }

  delete(fileId: string): Promise<Deleted> {
    return this.request("DELETE", `/v1/files/${id(fileId)}`);
  }
}

export class Suppressions {
  constructor(private readonly request: RequestFn) {}

  list(params: ListSuppressionsParams = {}): Promise<List<Suppression>> {
    return this.request("GET", "/v1/suppressions", { query: { ...params } });
  }

  /** `reason` defaults to `manual`; without `stream` the address is suppressed in every stream. */
  create(params: CreateSuppressionParams): Promise<Suppression> {
    return this.request("POST", "/v1/suppressions", { body: params });
  }

  /**
   * `POST /v1/suppressions/import`: adds the addresses of a CSV, all or nothing. Those already on the
   * list stay as they are, and no `suppression.added` events are sent.
   */
  import(params: ImportSuppressionsParams): Promise<SuppressionImport> {
    const { file, filename = "suppressions.csv", reason, stream } = params;
    const form = new FormData();
    form.append("file", file instanceof Blob ? file : new Blob([file], { type: "text/csv" }), filename);
    if (reason) form.append("reason", reason);
    if (stream) form.append("stream", stream);
    return this.request("POST", "/v1/suppressions/import", { body: form });
  }

  /** `GET /v1/suppressions/export.csv`: every suppression as CSV text, oldest first, with the columns an import reads. */
  exportCsv(): Promise<string> {
    return this.request("GET", "/v1/suppressions/export.csv", { as: "text" });
  }

  /** Removes a suppression (`sup_…`), so the address can be sent to again. */
  delete(suppressionId: string): Promise<Deleted> {
    return this.request("DELETE", `/v1/suppressions/${id(suppressionId)}`);
  }
}

export class Webhooks {
  constructor(private readonly request: RequestFn) {}

  /** The response's `signing_secret` is the key for `verifySignature`. */
  create(params: CreateWebhookParams): Promise<Webhook> {
    return this.request("POST", "/v1/webhooks", { body: params });
  }

  list(params: ListParams = {}): Promise<List<Webhook>> {
    return this.request("GET", "/v1/webhooks", { query: { ...params } });
  }

  get(webhookId: string): Promise<Webhook> {
    return this.request("GET", `/v1/webhooks/${id(webhookId)}`);
  }

  update(webhookId: string, params: UpdateWebhookParams): Promise<Webhook> {
    return this.request("PATCH", `/v1/webhooks/${id(webhookId)}`, { body: params });
  }

  delete(webhookId: string): Promise<Deleted> {
    return this.request("DELETE", `/v1/webhooks/${id(webhookId)}`);
  }

  /**
   * Gives the endpoint a new `signing_secret`. The old one signs too for `keep_old_hours`, so you can
   * put the new one in place without refusing a request.
   */
  rotateSecret(webhookId: string, params: RotateWebhookSecretParams = {}): Promise<Webhook> {
    return this.request("POST", `/v1/webhooks/${id(webhookId)}/rotate-secret`, { body: params });
  }

  /** Sends a `webhook.test` event to the endpoint. */
  test(webhookId: string): Promise<WebhookDelivery> {
    return this.request("POST", `/v1/webhooks/${id(webhookId)}/test`);
  }

  /** `GET /v1/webhooks/events`: the event types an endpoint can subscribe to. */
  listEventTypes(): Promise<{ data: WebhookEventType[] }> {
    return this.request("GET", "/v1/webhooks/events");
  }

  /** Recent deliveries, optionally of one endpoint (`webhook_id`). */
  listDeliveries(params: ListWebhookDeliveriesParams = {}): Promise<List<WebhookDelivery>> {
    return this.request("GET", "/v1/webhooks/deliveries", { query: { ...params } });
  }

  /**
   * Queues the endpoint's failed deliveries again, the oldest first and at most 10,000 in one call.
   * Test events stay failed.
   */
  replayFailed(webhookId: string): Promise<{ queued: number }> {
    return this.request("POST", `/v1/webhooks/${id(webhookId)}/replay-failed`);
  }

  /** Sends a delivery again, as a new delivery. */
  replayDelivery(deliveryId: string): Promise<WebhookDelivery> {
    return this.request("POST", `/v1/webhooks/deliveries/${id(deliveryId)}/replay`);
  }

  /** See `verifyWebhookSignature`. */
  verifySignature(
    rawBody: string | Uint8Array,
    header: string | null | undefined,
    secret: string,
    options?: VerifySignatureOptions,
  ): boolean {
    return verifyWebhookSignature(rawBody, header, secret, options);
  }
}

/** Email received on an inbound domain (https://postilon.com/docs/inbound). */
export class Inbound {
  constructor(private readonly request: RequestFn) {}

  /** `GET /v1/inbound`, newest first; `q` searches the subject, sender and recipient. */
  list(params: ListInboundParams = {}): Promise<List<InboundEmail>> {
    return this.request("GET", "/v1/inbound", { query: { ...params } });
  }

  /** `GET /v1/inbound/{id}`, with its headers. */
  get(inboundId: string): Promise<InboundEmail> {
    return this.request("GET", `/v1/inbound/${id(inboundId)}`);
  }

  /** Attachment `index` (from 0, as in `attachments`), as bytes. */
  attachment(inboundId: string, index: number): Promise<Uint8Array> {
    return this.request("GET", `/v1/inbound/${id(inboundId)}/attachments/${index}`, { as: "bytes" });
  }

  /** The message as received (RFC 5322). */
  raw(inboundId: string): Promise<string> {
    return this.request("GET", `/v1/inbound/${id(inboundId)}/raw`, { as: "text" });
  }

  /** Sends the email on to other addresses, with its attachments; answers go to its sender. Needs a live key. */
  forward(inboundId: string, params: ForwardInboundParams, options: SendEmailOptions = {}): Promise<SendEmailResponse> {
    return this.request("POST", `/v1/inbound/${id(inboundId)}/forward`, { body: params, idempotencyKey: options.idempotencyKey });
  }
}

/** Rules that forward received email (https://postilon.com/docs/inbound#forwarding). Changing them needs a live key. */
export class ForwardingRules {
  constructor(private readonly request: RequestFn) {}

  create(params: CreateForwardingRuleParams): Promise<ForwardingRule> {
    return this.request("POST", "/v1/forwarding-rules", { body: params });
  }

  /** Every rule, in one list. */
  list(): Promise<List<ForwardingRule>> {
    return this.request("GET", "/v1/forwarding-rules");
  }

  get(ruleId: string): Promise<ForwardingRule> {
    return this.request("GET", `/v1/forwarding-rules/${id(ruleId)}`);
  }

  update(ruleId: string, params: UpdateForwardingRuleParams): Promise<ForwardingRule> {
    return this.request("PATCH", `/v1/forwarding-rules/${id(ruleId)}`, { body: params });
  }

  delete(ruleId: string): Promise<Deleted> {
    return this.request("DELETE", `/v1/forwarding-rules/${id(ruleId)}`);
  }
}

/**
 * Sending streams keep kinds of email apart, each with its own suppressions. `transactional` is
 * the default stream and cannot be changed or deleted.
 */
export class Streams {
  constructor(private readonly request: RequestFn) {}

  /** Every stream, in one list. */
  list(): Promise<List<Stream>> {
    return this.request("GET", "/v1/streams");
  }

  create(params: CreateStreamParams): Promise<Stream> {
    return this.request("POST", "/v1/streams", { body: params });
  }

  get(name: string): Promise<Stream> {
    return this.request("GET", `/v1/streams/${id(name)}`);
  }

  update(name: string, params: UpdateStreamParams): Promise<Stream> {
    return this.request("PATCH", `/v1/streams/${id(name)}`, { body: params });
  }

  /** Fails with `409 stream_in_use` while an active API key sends in the stream. */
  delete(name: string): Promise<Deleted> {
    return this.request("DELETE", `/v1/streams/${id(name)}`);
  }
}

/** `GET /v1/analytics`: the workspace's emails counted per day. */
export class AnalyticsResource {
  constructor(private readonly request: RequestFn) {}

  get(params: AnalyticsParams = {}): Promise<Analytics> {
    return this.request("GET", "/v1/analytics", { query: { ...params } });
  }
}

/** The people broadcasts and automations go to (https://postilon.com/docs/audience). */
export class Contacts {
  constructor(private readonly request: RequestFn) {}

  create(params: CreateContactParams): Promise<Contact> {
    return this.request("POST", "/v1/contacts", { body: params });
  }

  list(params: ListContactsParams = {}): Promise<List<Contact>> {
    return this.request("GET", "/v1/contacts", { query: { ...params } });
  }

  /** `GET /v1/contacts/export.csv`: every contact as CSV text, oldest first, with one column per property. */
  exportCsv(): Promise<string> {
    return this.request("GET", "/v1/contacts/export.csv", { as: "text" });
  }

  /** `contact` is the contact's ID or email address, here and below. */
  get(contact: string): Promise<Contact> {
    return this.request("GET", `/v1/contacts/${id(contact)}`);
  }

  update(contact: string, params: UpdateContactParams): Promise<Contact> {
    return this.request("PATCH", `/v1/contacts/${id(contact)}`, { body: params });
  }

  delete(contact: string): Promise<Deleted> {
    return this.request("DELETE", `/v1/contacts/${id(contact)}`);
  }

  /** The segments the contact is in. */
  listSegments(contact: string): Promise<List<Segment>> {
    return this.request("GET", `/v1/contacts/${id(contact)}/segments`);
  }

  addToSegment(contact: string, segmentId: string): Promise<ContactSegmentMembership> {
    return this.request("POST", `/v1/contacts/${id(contact)}/segments/${id(segmentId)}`);
  }

  removeFromSegment(contact: string, segmentId: string): Promise<ContactSegmentMembership> {
    return this.request("DELETE", `/v1/contacts/${id(contact)}/segments/${id(segmentId)}`);
  }

  /** The contact's subscription to every topic. */
  listTopics(contact: string): Promise<List<ContactTopic>> {
    return this.request("GET", `/v1/contacts/${id(contact)}/topics`);
  }

  /** Changes the topics given and answers with every topic. */
  updateTopics(contact: string, params: UpdateContactTopicsParams): Promise<List<ContactTopic>> {
    return this.request("PATCH", `/v1/contacts/${id(contact)}/topics`, { body: params });
  }

  /** The changes of the contact's subscriptions, newest first: when and how it opted in or out. */
  listConsents(contact: string, params: ListParams = {}): Promise<List<ContactConsent>> {
    return this.request("GET", `/v1/contacts/${id(contact)}/consents`, { query: { ...params } });
  }

  /** `POST /v1/contacts/imports`: imports a CSV, all or nothing. */
  import(params: ImportContactsParams): Promise<ContactImport> {
    const { file, filename = "contacts.csv", column_map, on_conflict, segments, topics } = params;
    const form = new FormData();
    form.append("file", file instanceof Blob ? file : new Blob([file], { type: "text/csv" }), filename);
    if (column_map) form.append("column_map", JSON.stringify(column_map));
    if (on_conflict) form.append("on_conflict", on_conflict);
    if (segments) form.append("segments", JSON.stringify(segments));
    if (topics) form.append("topics", JSON.stringify(topics));
    return this.request("POST", "/v1/contacts/imports", { body: form });
  }

  /** Recent imports. */
  listImports(): Promise<List<ContactImport>> {
    return this.request("GET", "/v1/contacts/imports");
  }

  getImport(importId: string): Promise<ContactImport> {
    return this.request("GET", `/v1/contacts/imports/${id(importId)}`);
  }
}

/** Your own contact fields, defined before contacts carry them. */
export class ContactProperties {
  constructor(private readonly request: RequestFn) {}

  create(params: CreateContactPropertyParams): Promise<ContactProperty> {
    return this.request("POST", "/v1/contact-properties", { body: params });
  }

  /** Every property, in one list. */
  list(): Promise<List<ContactProperty>> {
    return this.request("GET", "/v1/contact-properties");
  }

  get(propertyId: string): Promise<ContactProperty> {
    return this.request("GET", `/v1/contact-properties/${id(propertyId)}`);
  }

  /** Only the fallback value can change. */
  update(propertyId: string, params: UpdateContactPropertyParams): Promise<ContactProperty> {
    return this.request("PATCH", `/v1/contact-properties/${id(propertyId)}`, { body: params });
  }

  /** Also removes the property's values from every contact. */
  delete(propertyId: string): Promise<Deleted> {
    return this.request("DELETE", `/v1/contact-properties/${id(propertyId)}`);
  }
}

/** Groups of contacts that broadcasts go to. Deleting one keeps its contacts. */
export class Segments {
  constructor(private readonly request: RequestFn) {}

  create(params: SegmentParams): Promise<Segment> {
    return this.request("POST", "/v1/segments", { body: params });
  }

  /** Every segment, in one list. */
  list(): Promise<List<Segment>> {
    return this.request("GET", "/v1/segments");
  }

  get(segmentId: string): Promise<Segment> {
    return this.request("GET", `/v1/segments/${id(segmentId)}`);
  }

  /** How many contacts meet conditions now, without creating a segment. */
  preview(conditions: SegmentConditions): Promise<{ contact_count: number }> {
    return this.request("POST", "/v1/segments/preview", { body: { conditions } });
  }

  /** Renames the segment, or replaces a dynamic segment's conditions. */
  update(segmentId: string, params: UpdateSegmentParams): Promise<Segment> {
    return this.request("PATCH", `/v1/segments/${id(segmentId)}`, { body: params });
  }

  delete(segmentId: string): Promise<Deleted> {
    return this.request("DELETE", `/v1/segments/${id(segmentId)}`);
  }

  listContacts(segmentId: string, params: ListSegmentContactsParams = {}): Promise<List<Contact>> {
    return this.request("GET", `/v1/segments/${id(segmentId)}/contacts`, { query: { ...params } });
  }
}

/** Kinds of email contacts subscribe to or leave. */
export class Topics {
  constructor(private readonly request: RequestFn) {}

  create(params: CreateTopicParams): Promise<Topic> {
    return this.request("POST", "/v1/topics", { body: params });
  }

  /** Every topic, in one list. */
  list(): Promise<List<Topic>> {
    return this.request("GET", "/v1/topics");
  }

  get(topicId: string): Promise<Topic> {
    return this.request("GET", `/v1/topics/${id(topicId)}`);
  }

  /** `default_subscription` cannot change. */
  update(topicId: string, params: UpdateTopicParams): Promise<Topic> {
    return this.request("PATCH", `/v1/topics/${id(topicId)}`, { body: params });
  }

  delete(topicId: string): Promise<Deleted> {
    return this.request("DELETE", `/v1/topics/${id(topicId)}`);
  }
}

/** Signup forms that add people to the Audience (https://postilon.com/docs/forms). */
export class Forms {
  constructor(private readonly request: RequestFn) {}

  create(params: CreateFormParams): Promise<Form> {
    return this.request("POST", "/v1/forms", { body: params });
  }

  /** Every form, in one list. */
  list(): Promise<List<Form>> {
    return this.request("GET", "/v1/forms");
  }

  get(formId: string): Promise<Form> {
    return this.request("GET", `/v1/forms/${id(formId)}`);
  }

  update(formId: string, params: UpdateFormParams): Promise<Form> {
    return this.request("PATCH", `/v1/forms/${id(formId)}`, { body: params });
  }

  /** Deletes the form and its signups; the contacts stay. */
  delete(formId: string): Promise<Deleted> {
    return this.request("DELETE", `/v1/forms/${id(formId)}`);
  }

  /** Who signed up, newest first: one entry per email address. */
  listSubmissions(formId: string, params: ListFormSubmissionsParams = {}): Promise<List<FormSubmission>> {
    return this.request("GET", `/v1/forms/${id(formId)}/submissions`, { query: { ...params } });
  }
}

export class Marketing {
  constructor(private readonly request: RequestFn) {}

  /** Contacts, segments and marketing emails this month against the plan. */
  usage(): Promise<MarketingUsage> {
    return this.request("GET", "/v1/marketing/usage");
  }

  getSettings(): Promise<MarketingSettings> {
    return this.request("GET", "/v1/marketing/settings");
  }

  /** Sets the postal address every broadcast shows, and how many marketing emails a contact gets. */
  updateSettings(params: UpdateMarketingSettingsParams): Promise<MarketingSettings> {
    return this.request("PUT", "/v1/marketing/settings", { body: params });
  }
}

/** Marketing email to a segment (https://postilon.com/docs/broadcasts). */
export class Broadcasts {
  constructor(private readonly request: RequestFn) {}

  /** Saves a draft; with `send: true`, sends or schedules it too. */
  async create(params: WithReact<CreateBroadcastParams>): Promise<Broadcast> {
    return this.request("POST", "/v1/broadcasts", { body: await rendered<CreateBroadcastParams>(params) });
  }

  list(params: ListParams = {}): Promise<List<Broadcast>> {
    return this.request("GET", "/v1/broadcasts", { query: { ...params } });
  }

  /** With `stats` once sent. */
  get(broadcastId: string): Promise<Broadcast> {
    return this.request("GET", `/v1/broadcasts/${id(broadcastId)}`);
  }

  /** A draft or scheduled broadcast only (`409 broadcast_not_editable`). */
  async update(broadcastId: string, params: WithReact<UpdateBroadcastParams>): Promise<Broadcast> {
    return this.request("PATCH", `/v1/broadcasts/${id(broadcastId)}`, { body: await rendered<UpdateBroadcastParams>(params) });
  }

  delete(broadcastId: string): Promise<Deleted> {
    return this.request("DELETE", `/v1/broadcasts/${id(broadcastId)}`);
  }

  /** Sends now, or at `scheduled_at`. */
  send(broadcastId: string, params: SendBroadcastParams = {}): Promise<Broadcast> {
    return this.request("POST", `/v1/broadcasts/${id(broadcastId)}/send`, { body: params });
  }

  /** Stops a scheduled broadcast, or a sent one's queued emails. */
  cancel(broadcastId: string): Promise<CancelBroadcastResponse> {
    return this.request("POST", `/v1/broadcasts/${id(broadcastId)}/cancel`);
  }

  /** Ends an A/B test early: the version goes to the rest of the segment now (`409 no_ab_test_waiting` when none waits). */
  chooseWinner(broadcastId: string, params: ChooseBroadcastWinnerParams): Promise<Broadcast> {
    return this.request("POST", `/v1/broadcasts/${id(broadcastId)}/winner`, { body: params });
  }

  /** Copies the broadcast into a new draft. */
  duplicate(broadcastId: string): Promise<Broadcast> {
    return this.request("POST", `/v1/broadcasts/${id(broadcastId)}/duplicate`);
  }

  /** Sends a test, its subject starting with `[Test]`. */
  test(broadcastId: string, params: TestBroadcastParams): Promise<TestBroadcastResponse> {
    return this.request("POST", `/v1/broadcasts/${id(broadcastId)}/test`, { body: params });
  }

  /** The broadcast's emails and their status. */
  listRecipients(broadcastId: string, params: ListBroadcastRecipientsParams = {}): Promise<List<BroadcastRecipient>> {
    return this.request("GET", `/v1/broadcasts/${id(broadcastId)}/recipients`, { query: { ...params } });
  }

  /** `GET /v1/broadcasts/{id}/recipients/export.csv`: every email of the broadcast as CSV text, with when it was delivered, opened and clicked. */
  exportRecipientsCsv(broadcastId: string): Promise<string> {
    return this.request("GET", `/v1/broadcasts/${id(broadcastId)}/recipients/export.csv`, { as: "text" });
  }
}

/** Marketing email sent when something happens to a contact (https://postilon.com/docs/automations). */
export class Automations {
  constructor(private readonly request: RequestFn) {}

  /** Saves a draft; with `status: "active"`, activates it too. */
  create(params: CreateAutomationParams): Promise<Automation> {
    return this.request("POST", "/v1/automations", { body: params });
  }

  list(params: ListAutomationsParams = {}): Promise<List<Automation>> {
    return this.request("GET", "/v1/automations", { query: { ...params } });
  }

  /** With `stats` of its runs and emails. */
  get(automationId: string): Promise<Automation> {
    return this.request("GET", `/v1/automations/${id(automationId)}`);
  }

  /** Pause an active automation before changing its trigger, steps, exit events or goal (`409 automation_active`). */
  update(automationId: string, params: UpdateAutomationParams): Promise<Automation> {
    return this.request("PATCH", `/v1/automations/${id(automationId)}`, { body: params });
  }

  /** Deletes the automation and its runs. */
  delete(automationId: string): Promise<Deleted> {
    return this.request("DELETE", `/v1/automations/${id(automationId)}`);
  }

  /** Copies the automation, without its runs, into a new draft named "<name> (copy)". */
  duplicate(automationId: string): Promise<Automation> {
    return this.request("POST", `/v1/automations/${id(automationId)}/duplicate`);
  }

  /** Checks the automation and turns it on. */
  activate(automationId: string): Promise<Automation> {
    return this.request("POST", `/v1/automations/${id(automationId)}/activate`);
  }

  /** Stops new runs; runs in progress wait at their step. */
  pause(automationId: string): Promise<Automation> {
    return this.request("POST", `/v1/automations/${id(automationId)}/pause`);
  }

  /** Sends a `send_email` step, in any branch, as a test, its subject starting with `[Test]`. */
  testStep(automationId: string, stepKey: string, params: TestAutomationStepParams): Promise<TestAutomationStepResponse> {
    return this.request("POST", `/v1/automations/${id(automationId)}/steps/${id(stepKey)}/test`, { body: params });
  }

  /** Its runs, newest first. */
  listRuns(automationId: string, params: ListAutomationRunsParams = {}): Promise<List<AutomationRun>> {
    return this.request("GET", `/v1/automations/${id(automationId)}/runs`, { query: { ...params, status: csv(params.status) } });
  }

  /** One run, with the steps it went through. */
  getRun(automationId: string, runId: string): Promise<AutomationRun> {
    return this.request("GET", `/v1/automations/${id(automationId)}/runs/${id(runId)}`);
  }

  /** Cancels a `running` or `quota_exceeded` run. */
  cancelRun(automationId: string, runId: string): Promise<AutomationRun> {
    return this.request("POST", `/v1/automations/${id(automationId)}/runs/${id(runId)}/cancel`);
  }

  /**
   * Retries a run without sending the event again; the automation must be active. A `failed` run is retried
   * once, within 30 days, if it sent no email, as a new run from the trigger (`retry_of`); a `quota_exceeded` run
   * goes on at once (`402 card_required`, `429 marketing_limit_reached` while what held it is there). Answers
   * the run that goes on. It can send real email.
   */
  retryRun(automationId: string, runId: string): Promise<AutomationRun> {
    return this.request("POST", `/v1/automations/${id(automationId)}/runs/${id(runId)}/retry`);
  }
}

/** Custom events that start automations. */
export class Events {
  constructor(private readonly request: RequestFn) {}

  /**
   * `POST /v1/events/send`: starts a run of every active automation the event triggers.
   * `idempotencyKey` is sent as the `Idempotency-Key` header.
   */
  send(params: SendEventParams, options: SendEventOptions = {}): Promise<SendEventResponse> {
    return this.request("POST", "/v1/events/send", { body: params, idempotencyKey: options.idempotencyKey });
  }

  create(params: CreateEventParams): Promise<CustomEvent> {
    return this.request("POST", "/v1/events", { body: params });
  }

  /** Every event, in one list. */
  list(): Promise<List<CustomEvent>> {
    return this.request("GET", "/v1/events");
  }

  /** `event` is the event's ID or name, here and below. */
  get(event: string): Promise<CustomEvent> {
    return this.request("GET", `/v1/events/${id(event)}`);
  }

  update(event: string, params: UpdateEventParams): Promise<CustomEvent> {
    return this.request("PATCH", `/v1/events/${id(event)}`, { body: params });
  }

  delete(event: string): Promise<Deleted> {
    return this.request("DELETE", `/v1/events/${id(event)}`);
  }
}

/**
 * Mailboxes on your inbound domains, with threads to read, label and answer
 * (https://postilon.com/docs/inboxes). `inbox` is the inbox's ID or address.
 */
export class Inboxes {
  constructor(private readonly request: RequestFn) {}

  create(params: CreateInboxParams): Promise<Inbox> {
    return this.request("POST", "/v1/inboxes", { body: params });
  }

  /** Every inbox, in one list. */
  list(): Promise<List<Inbox>> {
    return this.request("GET", "/v1/inboxes");
  }

  get(inbox: string): Promise<Inbox> {
    return this.request("GET", `/v1/inboxes/${id(inbox)}`);
  }

  update(inbox: string, params: UpdateInboxParams): Promise<Inbox> {
    return this.request("PATCH", `/v1/inboxes/${id(inbox)}`, { body: params });
  }

  /** Deletes the inbox with its threads and labels; its messages stay under inbound and emails. */
  delete(inbox: string): Promise<Deleted & { object: "inbox"; id: string }> {
    return this.request("DELETE", `/v1/inboxes/${id(inbox)}`);
  }

  /** Sends a new email from the inbox, starting a thread. Needs a live key. */
  send(inbox: string, params: SendInboxEmailParams, options: SendEmailOptions = {}): Promise<InboxEmailResponse> {
    return this.request("POST", `/v1/inboxes/${id(inbox)}/emails`, { body: params, idempotencyKey: options.idempotencyKey });
  }

  /** Threads, most recently active first. */
  listThreads(inbox: string, params: ListThreadsParams = {}): Promise<List<InboxThread>> {
    return this.request("GET", `/v1/inboxes/${id(inbox)}/threads`, { query: threadQuery(params) });
  }

  /** Threads whose subject, addresses or text match `query`. */
  searchThreads(inbox: string, params: SearchThreadsParams): Promise<List<InboxThread>> {
    return this.request("GET", `/v1/inboxes/${id(inbox)}/threads/search`, { query: threadQuery(params) });
  }

  getThread(inbox: string, threadId: string): Promise<InboxThread> {
    return this.request("GET", `/v1/inboxes/${id(inbox)}/threads/${id(threadId)}`);
  }

  /** Marks the thread read or unread, moves it to another folder, or assigns it to a member. */
  updateThread(inbox: string, threadId: string, params: UpdateThreadParams): Promise<InboxThread> {
    return this.request("PATCH", `/v1/inboxes/${id(inbox)}/threads/${id(threadId)}`, { body: params });
  }

  /** Moves the thread to the trash, where it is deleted after 30 days. */
  deleteThread(inbox: string, threadId: string): Promise<{ object: "inbox_thread"; id: string; deleted: boolean }> {
    return this.request("DELETE", `/v1/inboxes/${id(inbox)}/threads/${id(threadId)}`);
  }

  /** The thread's messages, oldest first. */
  listThreadEmails(inbox: string, threadId: string): Promise<List<InboxMessage>> {
    return this.request("GET", `/v1/inboxes/${id(inbox)}/threads/${id(threadId)}/emails`);
  }

  getThreadEmail(inbox: string, threadId: string, emailId: string): Promise<InboxMessage> {
    return this.request("GET", `/v1/inboxes/${id(inbox)}/threads/${id(threadId)}/emails/${id(emailId)}`);
  }

  /** Replies to a message in the thread. Needs a live key. */
  reply(inbox: string, threadId: string, emailId: string, params: ReplyInboxEmailParams, options: SendEmailOptions = {}): Promise<InboxEmailResponse> {
    return this.request("POST", `/v1/inboxes/${id(inbox)}/threads/${id(threadId)}/emails/${id(emailId)}/reply`, {
      body: params,
      idempotencyKey: options.idempotencyKey,
    });
  }

  /** Sends a message of the thread on to others, with its attachments and a note above it. Needs a live key. */
  forward(inbox: string, threadId: string, emailId: string, params: ForwardInboxEmailParams, options: SendEmailOptions = {}): Promise<InboxEmailResponse> {
    return this.request("POST", `/v1/inboxes/${id(inbox)}/threads/${id(threadId)}/emails/${id(emailId)}/forward`, {
      body: params,
      idempotencyKey: options.idempotencyKey,
    });
  }

  /** Starts a draft, which every member sees. A message has one reply draft: when it has one already, you get that one. */
  createDraft(inbox: string, params: CreateInboxDraftParams): Promise<InboxDraft> {
    return this.request("POST", `/v1/inboxes/${id(inbox)}/drafts`, { body: params });
  }

  /** Drafts not sent yet, last changed first. */
  listDrafts(inbox: string, params: ListInboxDraftsParams = {}): Promise<List<InboxDraft>> {
    return this.request("GET", `/v1/inboxes/${id(inbox)}/drafts`, { query: { ...params } });
  }

  getDraft(inbox: string, draftId: string): Promise<InboxDraft> {
    return this.request("GET", `/v1/inboxes/${id(inbox)}/drafts/${id(draftId)}`);
  }

  updateDraft(inbox: string, draftId: string, params: UpdateInboxDraftParams): Promise<InboxDraft> {
    return this.request("PATCH", `/v1/inboxes/${id(inbox)}/drafts/${id(draftId)}`, { body: params });
  }

  /** Discards the draft. */
  deleteDraft(inbox: string, draftId: string): Promise<Deleted & { object: "inbox_draft"; id: string }> {
    return this.request("DELETE", `/v1/inboxes/${id(inbox)}/drafts/${id(draftId)}`);
  }

  /** Sends the draft and deletes it. A draft is sent once: calling this again answers with the same email. Needs a live key. */
  sendDraft(inbox: string, draftId: string, params?: SendInboxDraftParams): Promise<InboxEmailResponse> {
    return this.request("POST", `/v1/inboxes/${id(inbox)}/drafts/${id(draftId)}/send`, { body: params });
  }

  /** Attaches a file, up to 20 to a draft, and answers with the draft. */
  addDraftAttachment(inbox: string, draftId: string, params: AddDraftAttachmentParams): Promise<InboxDraft> {
    return this.request("POST", `/v1/inboxes/${id(inbox)}/drafts/${id(draftId)}/attachments`, { body: params });
  }

  /** Removes a file from the draft and answers with the draft. */
  deleteDraftAttachment(inbox: string, draftId: string, attachmentId: string): Promise<InboxDraft> {
    return this.request("DELETE", `/v1/inboxes/${id(inbox)}/drafts/${id(draftId)}/attachments/${id(attachmentId)}`);
  }

  /** Adds labels (IDs) to the thread and answers with all of its labels. */
  addThreadLabels(inbox: string, threadId: string, labels: string[]): Promise<List<InboxLabel>> {
    return this.request("POST", `/v1/inboxes/${id(inbox)}/threads/${id(threadId)}/labels`, { body: { labels } });
  }

  /** Replaces the thread's labels; `[]` clears them. */
  setThreadLabels(inbox: string, threadId: string, labels: string[]): Promise<List<InboxLabel>> {
    return this.request("PUT", `/v1/inboxes/${id(inbox)}/threads/${id(threadId)}/labels`, { body: { labels } });
  }

  /** Takes a label off the thread and answers with the labels left. */
  removeThreadLabel(inbox: string, threadId: string, labelId: string): Promise<List<InboxLabel>> {
    return this.request("DELETE", `/v1/inboxes/${id(inbox)}/threads/${id(threadId)}/labels/${id(labelId)}`);
  }

  createLabel(inbox: string, params: CreateLabelParams): Promise<InboxLabel> {
    return this.request("POST", `/v1/inboxes/${id(inbox)}/labels`, { body: params });
  }

  /** The inbox's labels, oldest first. */
  listLabels(inbox: string): Promise<List<InboxLabel>> {
    return this.request("GET", `/v1/inboxes/${id(inbox)}/labels`);
  }

  updateLabel(inbox: string, labelId: string, params: UpdateLabelParams): Promise<InboxLabel> {
    return this.request("PATCH", `/v1/inboxes/${id(inbox)}/labels/${id(labelId)}`, { body: params });
  }

  /** Deletes the label; it leaves every thread. */
  deleteLabel(inbox: string, labelId: string): Promise<Deleted & { object: "inbox_label"; id: string }> {
    return this.request("DELETE", `/v1/inboxes/${id(inbox)}/labels/${id(labelId)}`);
  }
}

/** API keys of the workspace. A key cannot create one that may do more than itself. */
export class ApiKeys {
  constructor(private readonly request: RequestFn) {}

  /** The response's `token` is the key itself, shown only this once. */
  create(params: CreateApiKeyParams): Promise<CreateApiKeyResponse> {
    return this.request("POST", "/v1/api-keys", { body: params });
  }

  /** Keys without their secret. */
  list(params: ListParams = {}): Promise<List<ApiKey>> {
    return this.request("GET", "/v1/api-keys", { query: { ...params } });
  }

  /** Stops the key until it is resumed. */
  pause(apiKeyId: string): Promise<ApiKey> {
    return this.request("POST", `/v1/api-keys/${id(apiKeyId)}/pause`);
  }

  /** Lets a paused key work again. A restricted key cannot resume one that may do more. */
  resume(apiKeyId: string): Promise<ApiKey> {
    return this.request("POST", `/v1/api-keys/${id(apiKeyId)}/resume`);
  }

  /** Stops the key at once, for good; it stays listed as `revoked`. */
  revoke(apiKeyId: string): Promise<ApiKey> {
    return this.request("POST", `/v1/api-keys/${id(apiKeyId)}/revoke`);
  }

  delete(apiKeyId: string): Promise<Deleted> {
    return this.request("DELETE", `/v1/api-keys/${id(apiKeyId)}`);
  }
}

/** The workspace's credits. Credits are bought in the dashboard. */
export class CreditsResource {
  constructor(private readonly request: RequestFn) {}

  /** `GET /v1/credits`: the balance, the next expiry and the live recipients in the last 24 hours. */
  get(params: CreditsParams = {}): Promise<Credits> {
    return this.request("GET", "/v1/credits", { query: { ...params } });
  }

  /** `GET /v1/credits/ledger`: every change of the balance, newest first. */
  listLedger(params: ListParams = {}): Promise<List<CreditLedgerEntry>> {
    return this.request("GET", "/v1/credits/ledger", { query: { ...params } });
  }
}

export class Workspaces {
  constructor(private readonly request: RequestFn) {}

  /** `GET /v1/workspaces/usage`: domains, members and the request rate against the workspace's limits. */
  usage(): Promise<WorkspaceUsage> {
    return this.request("GET", "/v1/workspaces/usage");
  }

  /**
   * `GET /v1/workspaces/audit-log`: who changed what, and who signed in, newest first; kept for a year. Needs a key
   * with `scope: "custom"` and the permission `audit_log: "read"`, which an Owner or Admin makes in the dashboard.
   */
  listAuditLog(params: AuditLogParams = {}): Promise<List<AuditLogEntry>> {
    return this.request("GET", "/v1/workspaces/audit-log", { query: { ...params } });
  }
}

function threadQuery(params: ListThreadsParams | SearchThreadsParams): Query {
  return { ...params, folders: csv(params.folders), labels: csv(params.labels) };
}
