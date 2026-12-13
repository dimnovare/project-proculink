// auditActionManifest — the ONE place the frontend writes down what the backend's
// audit vocabulary is, and the only list any coverage test is allowed to walk.
//
// WHY THIS FILE EXISTS
//
// `/operations/log` renders `GET /api/audit`, and that endpoint returns the audit
// action VERBATIM (`AuditController.cs:186`, `action = action`). The delivery log
// used to translate it with a fourteen-entry hand-typed object literal whose keys
// were all snake_case:
//
//     const ACTION_TO_EVENT = { created: "uploaded", ..., delivery_failed: "failed" };
//     const event = ACTION_TO_EVENT[e.action.toLowerCase()] ?? "crossed";
//     //                                                      ^^^^^^^^^^ → "delivered"
//
// The backend's action vocabulary is overwhelmingly PascalCase. Of the thirty
// actions a production writer can actually emit, that map matched THREE
// (`Created`, `Parsed`, `Resolved` — and only because the lookup lowercased first).
// Every other one — every `ParseFailed`, `TransformFailed`, `DeliveryDeadLettered`,
// `AcceptanceBlocked`, `DeliverySlaBreached`, `StuckTimeout` — missed the map and
// took the `?? "crossed"` fallback, which resolves to the canonical event
// `delivered`. So the screen whose job is to show what went wrong rendered a wall
// of green "Delivered" rows, the "Failed" filter chip matched nothing that could
// ever exist, and the "Open to resend" button — gated on the failed event — was
// unreachable for exactly the rows that needed it.
//
// A hand-maintained map produced that. A hand-maintained *corrected* map would
// drift again the next time the backend adds an action, and it would drift the
// same silent way, because the fallback made "I do not recognise this" and "this
// succeeded" the same rendering.
//
// So this file follows `src/lib/orderStatusManifest.ts` exactly: one table, every
// row carrying the C# site it mirrors, derived sets rather than second copies, and
// a cross-repo diff (`src/test/auditActionMirror.test.ts`) that parses the real C#
// whenever a backend checkout is reachable. Unknown actions resolve to `unknown`,
// which is a rendering of its own and is never a success.
//
// PROVENANCE — backend repo ProcuLink @ main 5db0b05, read 2026-08-06.
//
// The vocabulary has no central constants class; it is scattered literals. The
// enumeration below is every `AuditEvents.Add` site in production code (there are
// no `AddRange` sites), which were the files below (the six that held the ops requeue and the delivery sweeps were deleted on 2026-11-13, and OrdersController.cs lost its last writer the same day when the order API was cut to a read-only archive (plan 13b, 2026-11-13); their rows are `historical` below). Six more went the same day with the order pipeline itself (plan 13b, task 7a) — AcceptanceGate.cs, OrderIngestionService.cs, OrderResolutionService.cs, OrderTransformService.cs, ReplayService.cs and DeliveryService.cs — and their eighteen actions are `historical` too. Writers this table mirrors (NOT a complete
// list of everything that writes an audit row):
//
//   ProcuLink.Api/Controllers/AdminController.cs            admin.* via WriteAdminAuditAsync
//   ProcuLink.Api/Controllers/SettingsController.cs         InvoiceDestinationChanged
//   ProcuLink.Infrastructure/Services/Email/InboundEmailRouter.cs   inbound_email.* via WriteAuditAsync
//   ProcuLink.Infrastructure/Services/Delivery/DeliveryBounceHandler.cs   DeliveryBounced
//   ProcuLink.Api/Services/Documents/FlowDestinationService.cs   destination.tested
//
// Linked accounts (plan 9b, 2026-11-13) write through a private `Audit(account, "…", userId)`
// helper in ProcuLink.Api/Services/Google/GoogleConnectService.cs.
//
// Flow documents (added with plan 10) write through `DocumentAudit.Add`, `AddAudit`
// and one `Action =` initialiser, in these five files:
//
//   ProcuLink.Api/Controllers/DocumentsController.cs        retry_read / value_taught / value_edited
//   ProcuLink.Api/Jobs/ReadDocumentJob.cs                   read / read_failed
//   ProcuLink.Api/Jobs/DeliverDocumentJob.cs                delivered / delivery_failed (ternary)
//   ProcuLink.Api/Services/Documents/DocumentIntakeService.cs   received
//   ProcuLink.Api/Services/Documents/DocumentSender.cs      sent
//
// Two further sources are folded in:
//   ProcuLink.Api/Controllers/AuditController.cs:234  BuildMessage's switch, which is
//       the backend's own presentation layer and names four actions no writer emits
//   ProcuLink.Api/Controllers/OrdersController.cs:498 the error-message query, which
//       reads `DeliveryFailed` — an action no writer emits either
//
// `GET /api/audit` applies NO EntityType filter (`AuditController.cs:60-67`, only
// `e.OrgId == orgId`), so the org-scoped admin and inbound-email events land in this
// same log alongside order events. They are in the table for that reason.

// The repo's single door between a server-authored string and operator-facing prose.
// See `auditEventReason` at the foot of this file for why an audit payload has to go
// through it — these strings can be a raw exception, or a supplier's HTML error page.
import { serverReasonOrNull } from "@/lib/serverText";

/**
 * How a row is rendered, and which filter chip claims it.
 *
 * This is a PRESENTATION slot, not a second copy of the backend's semantics — the
 * backend has no such classification, which is precisely why the frontend has to
 * write one down somewhere checkable.
 *
 *  created    the order/record came into existence
 *  parsed     the source document was read
 *  validated  a pipeline stage completed cleanly
 *  edited     data on the order changed (by a person, or by the mapping engine)
 *  delivered  the supplier has it. GREEN, and reserved
 *  failed     something broke and someone has to act
 *  held       nothing broke, but the order stopped and only a person or a billing
 *             settlement restarts it. The same distinction OrderStatusFact draws
 *             between its `failure` and `parked` buckets, for the same reason
 *  recovered  a detection service or an operator un-stuck something
 *  unknown    THE BACKEND SENT AN ACTION THIS FILE DOES NOT KNOW. Never stored in
 *             the table below; only ever produced by auditActionFact missing. It
 *             renders as its own neutral row and is never a success — the previous
 *             behaviour, silently rendering it as `delivered`, is the whole defect
 */
export type AuditEventKind =
  | "created"
  | "parsed"
  | "validated"
  | "edited"
  | "delivered"
  | "failed"
  | "held"
  | "recovered"
  | "unknown";

export interface AuditActionFact {
  /** The exact string the API sends in `action`. Matched case-insensitively. */
  action: string;
  /** Never "unknown" — that kind exists only for actions absent from this table. */
  kind: Exclude<AuditEventKind, "unknown">;
  /**
   * What the row calls this event.
   *
   * The backend's `BuildMessage` only has sentences for the seven snake_case names,
   * and falls through to `$"{action}{po}"` for everything else — which is why a
   * dead-lettered delivery used to describe itself to an operator as
   * "DeliveryDeadLettered · PO-4711". The label is the fix for that half.
   */
  label: string;
  /**
   * False when no production writer can emit this action.
   *
   * Recorded rather than deleted, exactly as `OrderStatusFact.reachable` is: the
   * name is still live somewhere in the backend (a `BuildMessage` arm, or a query
   * that reads it), so a future writer would make it reachable without telling
   * anyone, and the frontend is already correct for it when that happens.
   */
  reachable: boolean;
  /**
   * True when a writer existed and was deleted with the legacy order pipeline. Archived audit rows
   * still carry the action, so the label stays and the row still reads in plain words. The
   * mirror test pins this set exactly, so a row cannot become "historical" without a decision.
   */
  historical?: boolean;
  /** file:line of a writer (or, for unreachable rows, of whatever still names it). */
  backendSite: string;
  /**
   * The TOP-LEVEL payload keys that carry this action's reason, best first.
   *
   * The audit DTO has always carried `payload` (`AuditController.cs:191`, a real
   * nested JSON object, camelCase keys — the backend applies no naming policy when
   * it serialises, so the key is whatever the C# anonymous member is called). The
   * delivery log discarded it wholesale, so the screen could say an order failed but
   * never why, which is precisely what an operator needs at the moment a first
   * supplier config does not work.
   *
   * WHY PER-ACTION AND NOT A GENERIC SNIFF. There is no single key. `ParseFailed` and
   * `TransformFailed` use `error`; `DeliveryDeadLettered` uses `lastError`;
   * `DeliveryUnconfirmed` and the sweepers use `detail`; `AcceptanceBlocked` puts the
   * text inside `blockers[]`. And the obvious-looking keys are traps in both
   * directions:
   *
   *   • `reason` is a MACHINE CODE in nine payloads (`DeliverySlaBreached` writes
   *     `reason = "DeliverySlaBreached"`, its own action name) and human free text in
   *     three. A reader that took `reason` on sight would print an engine identifier
   *     to an operator as the explanation.
   *   • `AcceptanceBlocked` writes `error = "acceptance_gate_unavailable"` on the one
   *     arm where the gate could not answer — a slug, deliberately distinct from a
   *     refusal. That arm has NO reason fit to show, so `error` is not listed for it.
   *   • Several SUCCESSES carry error-shaped keys: `AcceptanceOverrideUsed` ships a
   *     `blocked` list of blocking-rule sentences even though the transform went
   *     through. "Has an error-ish property" is not "is a failure".
   *
   * So the key is a property of the action, and it lives in the table with the rest of
   * the per-action truth. EMPTY MEANS SAY NOTHING: an action with no listed key
   * renders no reason at all rather than a guess. `src/test/auditActionMirror.test.ts`
   * parses the real C# payload literals and fails when a key named here is not one
   * the backend writes for that action.
   *
   * ONLY `failed` AND `held` ROWS DECLARE A KEY. That is a scope decision, not an
   * oversight: several successes and recoveries do carry prose — `DeliveryConfirmedManually`
   * (historical since plan 13b) and `DeliveryHoldReleased` both write a `detail` sentence — and none of it is
   * listed, because "why?" is the question a stopped order raises and a completed one
   * does not. It also makes "a success never gains a reason" structural rather than
   * incidental, which is what the guard asserts. A later packet that wants the
   * recovery narrative adds the key and the test that reads it, together.
   *
   * A key's value may be a string, or an array of objects carrying `message`
   * (`blockers[]`) — both shapes are real, and `auditEventReason` reads both.
   */
  reasonKeys: readonly string[];
  /** Why this row reads the way it does. */
  note: string;
}

/**
 * Every audit action the backend can put on the wire.
 *
 * Grouped by writer. Case is the backend's own — `auditActionFact` matches
 * case-insensitively because `AuditController.BuildMessage` does
 * (`StringComparison.OrdinalIgnoreCase`), so `Created` and `created` are ONE row.
 *
 * Case folding is NOT underscore folding: `delivery_failed` and `DeliveryFailed`
 * lower-case to different keys, so they are two rows on purpose. The old map held
 * only the underscored one, which is the direct reason it matched nothing a writer
 * emits.
 */
export const AUDIT_ACTION_FACTS: readonly AuditActionFact[] = [
  // ── Ingestion ───────────────────────────────────────────────────────────────
  {
    action: "Created",
    kind: "created",
    label: "Order created",
    reachable: false,
    historical: true,
    backendSite: "No writer: the order pipeline's ingest (OrderIngestionService) was deleted with the order pipeline (plan 13b, 2026-11-13); archived rows still carry this action.",
    reasonKeys: [],
    note: "Also written at :374 and :644 for the split/derived order paths.",
  },
  {
    action: "ClassifiedAsInvoice",
    kind: "parsed",
    label: "Classified as an invoice",
    reachable: false,
    historical: true,
    backendSite: "No writer: the order pipeline's ingest (OrderIngestionService) was deleted with the order pipeline (plan 13b, 2026-11-13); archived rows still carry this action.",
    reasonKeys: [],
    note: "The document was read and turned out not to be a purchase order. A routing outcome, not a break.",
  },
  {
    action: "InvoiceSentAnyway",
    kind: "edited",
    label: "Invoice sent anyway",
    reachable: false,
    historical: true,
    backendSite: "No writer: the order invoice \"send anyway\" endpoint was deleted when the order API was cut to a read-only archive (plan 13b, 2026-11-13); archived rows still carry this action.",
    reasonKeys: ["reason"],
    note: "An admin released an invoice held by its checks and typed why; `reason` is that free text.",
  },
  {
    action: "InvoiceDestinationChanged",
    kind: "edited",
    label: "Invoice destination changed",
    reachable: true,
    backendSite: "ProcuLink.Api/Controllers/SettingsController.cs:77",
    reasonKeys: [],
    note: "Org-level audit row (admin only). Payload is `{ by, from, to }`: supplier ids. (Until 2026-11-13 it also carried `moved`, how many parked invoices moved; plan 13b deleted that re-route with the order pipeline.)",
  },
  {
    action: "DeliveryBounced",
    kind: "failed",
    label: "Delivery bounced",
    reachable: true,
    backendSite: "ProcuLink.Infrastructure/Services/Delivery/DeliveryBounceHandler.cs:107",
    reasonKeys: [],
    note: "The mail provider reported an emailed delivery as bounced (InboundEmailController's bounce webhook → DeliveryBounceHandler). No reason key: `description` is the provider's own sentence and no live action declares one yet. The handler also flips a still-sending order to delivery_failed (`orderStatusChanged`). Correlates only to order delivery attempts written before plan 13b; flow email deliveries do not produce this row (bounce rewrite parked, R4).",
  },
  {
    action: "destination.tested",
    kind: "edited",
    label: "Destination tested",
    reachable: true,
    backendSite: "ProcuLink.Api/Services/Documents/FlowDestinationService.cs:166",
    reasonKeys: [],
    note: "A test send to a flow destination. Payload is `{ success, responseCode }`, plus `error`, `destinationId`, `destination`, `protocol` on newer rows: the outcome is in the payload, not the action, so the kind claims neither — `edited` because it is neutral; `validated` would render a failed test as a success. activityView reads `success` itself and says nothing when it is absent.",
  },
  {
    action: "SupplierSuggested",
    kind: "edited",
    label: "Supplier suggested",
    reachable: false,
    historical: true,
    backendSite: "No writer: the order pipeline's ingest (OrderIngestionService) was deleted with the order pipeline (plan 13b, 2026-11-13); archived rows still carry this action.",
    reasonKeys: [],
    note: "Detection proposed a supplier; nothing is committed until it is accepted.",
  },
  {
    action: "ParseFailed",
    kind: "failed",
    label: "Couldn't read file",
    reachable: false,
    historical: true,
    backendSite: "No writer: the order pipeline's ingest (OrderIngestionService) was deleted with the order pipeline (plan 13b, 2026-11-13); archived rows still carry this action.",
    reasonKeys: ["error"],
    note:
      "Also :982 and :1002. Its payload carries `error`, which OrdersController.cs:498 surfaces on the order. " +
      "`error` is ParseFailureExplain's operator-facing sentence; the sibling `detail` is `ex.Message` verbatim " +
      "and is deliberately NOT listed — `error` is written at all three sites, so `detail` would never be " +
      "reached, and a parser stack trace is not an explanation.",
  },
  {
    action: "Parsed",
    kind: "parsed",
    label: "Parsed",
    reachable: false,
    historical: true,
    backendSite: "No writer: the order pipeline's ingest (OrderIngestionService) was deleted with the order pipeline (plan 13b, 2026-11-13); archived rows still carry this action.",
    reasonKeys: [],
    note: "Also :1517.",
  },

  // ── Resolution ──────────────────────────────────────────────────────────────
  {
    action: "Resolved",
    kind: "edited",
    label: "Lines resolved",
    reachable: false,
    historical: true,
    backendSite: "No writer: the order pipeline's line resolution (OrderResolutionService) was deleted with the order pipeline (plan 13b, 2026-11-13); archived rows still carry this action.",
    reasonKeys: [],
    note: "Supplier item codes were settled for the order's lines.",
  },
  {
    action: "MarkedRejected",
    kind: "failed",
    label: "Supplier rejected",
    reachable: false,
    historical: true,
    backendSite: "No writer: the order pipeline's line resolution (OrderResolutionService) was deleted with the order pipeline (plan 13b, 2026-11-13); archived rows still carry this action.",
    reasonKeys: ["reason"],
    note:
      "The supplier read it and refused it — a failure the operator must act on, not a delivery. One of only " +
      "three payloads where `reason` is human free text (an operator typed it) rather than a machine code; the " +
      "nine sweeper/SLA payloads write their own action name into `reason`, which is why this is a per-action " +
      "list and not a `reason`-first lookup.",
  },
  {
    action: "AiSuggestionsBulkAccepted",
    kind: "edited",
    label: "AI suggestions accepted",
    reachable: false,
    historical: true,
    backendSite: "No writer: the order pipeline's line resolution (OrderResolutionService) was deleted with the order pipeline (plan 13b, 2026-11-13); archived rows still carry this action.",
    reasonKeys: [],
    note: "A person accepted a batch of mapping suggestions.",
  },

  // ── Transform + acceptance gate ─────────────────────────────────────────────
  {
    action: "Transformed",
    kind: "validated",
    label: "Supplier file built",
    reachable: false,
    historical: true,
    backendSite: "No writer: the order pipeline's transform (OrderTransformService) was deleted with the order pipeline (plan 13b, 2026-11-13); archived rows still carry this action.",
    reasonKeys: [],
    note: "The output exists. NOT a delivery — nothing has been sent to the supplier yet.",
  },
  {
    action: "TransformFailed",
    kind: "failed",
    label: "Couldn't build output",
    reachable: false,
    historical: true,
    backendSite: "No writer: the order pipeline's transform (OrderTransformService) was deleted with the order pipeline (plan 13b, 2026-11-13); archived rows still carry this action.",
    reasonKeys: ["error"],
    note:
      "Payload carries `error`. Usually curated prose, but the template/validation arm passes `ex.Message` " +
      "straight through, so this one can be a raw Scriban exception of any length — which is why it goes " +
      "through the sanitiser and why the row wraps rather than assuming a short sentence.",
  },
  {
    action: "AcceptanceBlocked",
    kind: "failed",
    label: "Blocked by the supplier's rules",
    reachable: false,
    historical: true,
    backendSite: "No writer: the order acceptance gate (AcceptanceGate) was deleted with the order pipeline (plan 13b, 2026-11-13); archived rows still carry this action.",
    reasonKeys: ["blockers"],
    note:
      "Was written by the order transform, the orders controller and the ops controller (all deleted in plan 13b). The gate " +
      "refused a transform; the payload lists the blockers. The reason is the ARRAY, not `error`: one of the four " +
      "sites writes `error = \"acceptance_gate_unavailable\"` — a machine slug marking the arm where the gate " +
      "could not answer at all — and it ships `blockers = []` alongside. Listing `error` would print that slug to " +
      "an operator as the supplier's reason for refusing, which is the fabrication this field exists to avoid. " +
      "On that arm nothing legible is found and the row correctly shows no reason.",
  },
  {
    action: "AcceptanceOverridden",
    kind: "edited",
    label: "Acceptance overridden",
    reachable: false,
    historical: true,
    backendSite: "No writer: the order acceptance gate (AcceptanceGate) was deleted with the order pipeline (plan 13b, 2026-11-13); archived rows still carry this action.",
    reasonKeys: [],
    note: "Written at AcceptanceGate.cs:103. An operator authorised sending an order the rules refuse.",
  },
  {
    action: "AcceptanceOverrideUsed",
    kind: "validated",
    label: "Sent under an override",
    reachable: false,
    historical: true,
    backendSite: "No writer: the order acceptance gate (AcceptanceGate) was deleted with the order pipeline (plan 13b, 2026-11-13); archived rows still carry this action.",
    reasonKeys: [],
    note: "Written at AcceptanceGate.cs:128. The transform proceeded only because a recorded override covered every blocker.",
  },

  // ── Supplier assignment + replay ────────────────────────────────────────────
  {
    action: "SupplierSuggestionAccepted",
    kind: "edited",
    label: "Supplier suggestion accepted",
    reachable: false,
    historical: true,
    backendSite: "No writer: the order assign-supplier endpoint was deleted when the order API was cut to a read-only archive (plan 13b, 2026-11-13); archived rows still carry this action.",
    reasonKeys: [],
    note: "One ternary in that endpoint emitted this or SupplierAssignedManually.",
  },
  {
    action: "SupplierAssignedManually",
    kind: "edited",
    label: "Supplier assigned",
    reachable: false,
    historical: true,
    backendSite: "No writer: the order assign-supplier endpoint was deleted when the order API was cut to a read-only archive (plan 13b, 2026-11-13); archived rows still carry this action.",
    reasonKeys: [],
    note: "The other arm of the same ternary — a person picked the supplier.",
  },
  {
    action: "Reprocessed",
    kind: "edited",
    label: "Reprocessed under a new version",
    reachable: false,
    historical: true,
    backendSite: "No writer: the order replay (ReplayService) was deleted with the order pipeline (plan 13b, 2026-11-13); archived rows still carry this action.",
    reasonKeys: [],
    note: "An operator re-ran one order against a newer mapping/template revision.",
  },

  // ── Delivery ────────────────────────────────────────────────────────────────
  {
    action: "DeliveryConfirmedManually",
    kind: "delivered",
    label: "Marked delivered by an operator",
    reachable: false,
    historical: true,
    backendSite: "No writer: the order mark-delivered endpoint was deleted when the order API was cut to a read-only archive (plan 13b, 2026-11-13); archived rows still carry this action.",
    reasonKeys: [],
    note: "A person marked an order delivered by hand. Since plan 13b the only reachable `delivered`-kind action is `document.delivered`.",
  },
  {
    action: "DeliveryRequeuedByOperator",
    kind: "recovered",
    label: "Requeued by an operator",
    reachable: false,
    historical: true,
    backendSite: "No writer: the legacy order delivery sweeps and operations screens were deleted (2026-11-13); archived rows still carry this action.",
    reasonKeys: [],
    note: "A person put a delivery that was out of retries, or had failed, back on the queue.",
  },
  {
    action: "DeliveryUnconfirmed",
    kind: "held",
    label: "Delivery unknown",
    reachable: false,
    historical: true,
    backendSite: "No writer: the order delivery service (DeliveryService) was deleted with the order pipeline (plan 13b, 2026-11-13); archived rows still carry this action.",
    reasonKeys: ["detail"],
    note:
      "A send was attempted on a channel that cannot de-duplicate and the outcome was lost. Not a failure, not a " +
      "success — only a person may resolve it. `detail` is the park reason. DELIBERATE DIFFERENCE FROM /inbox: " +
      "the order screen shows BuildUnconfirmedMessage(protocol, parkReason), which wraps this same string in a " +
      "fuller sentence. The log shows the bare park reason — less context, never contradicting substance — " +
      "because the alternative is the log staying silent about the one event a person has to resolve by hand.",
  },
  {
    action: "DeliveryHeldForBilling",
    kind: "held",
    label: "Delivery paused",
    reachable: false,
    historical: true,
    backendSite: "No writer: the order delivery service (DeliveryService) was deleted with the order pipeline (plan 13b, 2026-11-13); archived rows still carry this action.",
    reasonKeys: ["detail"],
    note: "Nothing broke; the send is paused until the org is back in good standing. `detail` says what standing.",
  },
  {
    action: "DeliveryHoldReleased",
    kind: "recovered",
    label: "Billing hold released",
    reachable: false,
    historical: true,
    backendSite: "No writer: the order delivery service (DeliveryService) was deleted with the order pipeline (plan 13b, 2026-11-13); archived rows still carry this action.",
    reasonKeys: [],
    note: "The billing hold cleared automatically and the order can move again.",
  },
  {
    action: "DeliveryDeadLettered",
    kind: "failed",
    label: "Out of retries",
    reachable: false,
    historical: true,
    backendSite: "No writer: the order delivery service (DeliveryService) was deleted with the order pipeline (plan 13b, 2026-11-13); archived rows still carry this action.",
    reasonKeys: ["lastError"],
    note:
      "The automatic attempts are spent. Payload carries `lastError` (not `error`) — the reason a delivery gave " +
      "up, and the closest thing this log has to a delivery-failure explanation, since no writer emits a " +
      "`DeliveryFailed` action at all. It is `string?`, so JSON null is reachable and renders as no reason. It " +
      "is also the dispatcher's sentence with the supplier's own response body appended, which is how a " +
      "production screen once showed an operator `<!DOCTYPE html>`; hence the sanitiser.",
  },
  {
    action: "DeliverySlaBreached",
    kind: "failed",
    label: "Delivery SLA breached",
    reachable: false,
    historical: true,
    backendSite: "No writer: the legacy order delivery sweeps and operations screens were deleted (2026-11-13); archived rows still carry this action.",
    reasonKeys: [],
    note:
      "The order did not reach the supplier inside its promised window. NO reason key on purpose: its payload's " +
      "`reason` is the literal string \"DeliverySlaBreached\" — the action's own name — so listing it would " +
      "answer \"why did this fail?\" with \"because it failed\". The numbers that do explain it (dueAt, " +
      "overdueMinutes) are not prose and are not invented into a sentence here.",
  },

  // ── Detection / recovery services ───────────────────────────────────────────
  {
    action: "StrandedFailedDeliveryRecovered",
    kind: "recovered",
    label: "Stranded failed delivery recovered",
    reachable: false,
    historical: true,
    backendSite: "No writer: the legacy order delivery sweeps and operations screens were deleted (2026-11-13); archived rows still carry this action.",
    reasonKeys: [],
    note: "A failed delivery with no live retry was put back on the queue by the sweeper.",
  },
  {
    action: "StrandedReadyDeliveryRecovered",
    kind: "recovered",
    label: "Stranded delivery recovered",
    reachable: false,
    historical: true,
    backendSite: "No writer: the legacy order delivery sweeps and operations screens were deleted (2026-11-13); archived rows still carry this action.",
    reasonKeys: [],
    note: "A ready-to-deliver order that nothing had claimed was re-enqueued.",
  },
  {
    action: "StuckDeliveryRequeued",
    kind: "recovered",
    label: "Stalled delivery requeued",
    reachable: false,
    historical: true,
    backendSite: "No writer: the legacy order delivery sweeps and operations screens were deleted (2026-11-13); archived rows still carry this action.",
    reasonKeys: [],
    note: "A delivery claim outlived its lease and was handed back.",
  },
  {
    action: "StuckDeliveryDeadLettered",
    kind: "failed",
    label: "Out of retries after a stall",
    reachable: false,
    historical: true,
    backendSite: "No writer: the legacy order delivery sweeps and operations screens were deleted (2026-11-13); archived rows still carry this action.",
    reasonKeys: ["detail"],
    note:
      "The sweeper exhausted a stuck delivery's attempts rather than requeueing it again. `detail` is the " +
      "sweeper's own sentence; its sibling `reason` is the action name again, so `detail` is the only prose here.",
  },
  {
    action: "StuckRequeued",
    kind: "recovered",
    label: "Stuck order requeued",
    reachable: false,
    historical: true,
    backendSite: "No writer: the legacy order delivery sweeps and operations screens were deleted (2026-11-13); archived rows still carry this action.",
    reasonKeys: [],
    note: "A parse/transform claim outlived its lease and was handed back.",
  },
  {
    action: "StuckTransformRecovered",
    kind: "recovered",
    label: "Stuck transform recovered",
    reachable: false,
    historical: true,
    backendSite: "No writer: the legacy order delivery sweeps and operations screens were deleted (2026-11-13); archived rows still carry this action.",
    reasonKeys: [],
    note: "A transform that had already produced its artifact was released from the stuck state.",
  },
  {
    action: "StuckTimeout",
    kind: "failed",
    label: "Timed out",
    reachable: false,
    historical: true,
    backendSite: "No writer: the legacy order delivery sweeps and operations screens were deleted (2026-11-13); archived rows still carry this action.",
    reasonKeys: ["detail"],
    note:
      "The order sat in an in-flight status past its ceiling and was failed rather than retried again. `detail` " +
      "names how many times it was re-enqueued first; `reason` is the action name.",
  },

  // ── Inbound email (org-scoped; reaches this log because /api/audit has no
  //    EntityType filter) ──────────────────────────────────────────────────────
  //
  // Every row below is a refusal, and NOT ONE declares a reasonKey. Their payloads
  // carry routing facts — the recipient address, attachment names, sizes — and no
  // prose field. The label already states the refusal ("Email had no attachments"),
  // so there is nothing further the backend sent that this screen is withholding.
  // The plaintext `to` address is deliberately not surfaced either: it is a fact,
  // not an explanation, and it is a counterparty identity.
  {
    action: "inbound_email.processed",
    kind: "created",
    label: "Email ingested",
    reachable: false,
    historical: true,
    backendSite: "No writer: the legacy order email path was deleted; archived rows still carry this action.",
    reasonKeys: [],
    note: "The only inbound_email.* action that is not a refusal.",
  },
  {
    action: "inbound_email.rejected_read_only",
    kind: "failed",
    label: "Email rejected — plan is read-only",
    reachable: false,
    historical: true,
    backendSite: "No writer: the legacy order email path was deleted; archived rows still carry this action.",
    reasonKeys: [],
    note: "Nothing was queued for later; the order simply never arrived. §11.5's cancellation rule, seen from the log.",
  },
  {
    action: "inbound_email.rejected_plan_gate",
    kind: "failed",
    label: "Email rejected — plan does not include email intake",
    reachable: false,
    historical: true,
    backendSite: "No writer: the legacy order email path was deleted; archived rows still carry this action.",
    reasonKeys: [],
    note:
      "Hosted inbound email was BillingFeature.EmailIngestion, Growth and up (the gate was deleted in " +
      "plan 13b), but the inbound address was minted for every org on every plan — so a Pilot could be " +
      "sent mail it could not process. The refusal was transient: Postmark kept re-delivering for " +
      "~10.5 hours, so an upgrade inside that window still landed the order.",
  },
  {
    action: "inbound_email.rejected_order_limit",
    kind: "failed",
    label: "Email rejected — order allowance exhausted",
    reachable: false,
    historical: true,
    backendSite: "No writer: the legacy order email path was deleted; archived rows still carry this action.",
    reasonKeys: [],
    note:
      "The same CheckOrderLimitAsync gate the upload and REST paths apply, so this is Pilot's hard " +
      "cap or a non-processing account status — never a paid plan going over its monthly allowance, " +
      "which accrues overage and still ingests.",
  },
  {
    action: "inbound_email.rejected_orders_retired",
    kind: "failed",
    label: "Email rejected — this workspace now receives documents through flows",
    reachable: true,
    backendSite: "ProcuLink.Infrastructure/Services/Email/InboundEmailRouter.cs:126",
    reasonKeys: [],
    note:
      "Written by InboundEmailRouter.RouteAsync (the line number is the guard's format and will drift). A legacy order email reached a workspace on the document engine. The refusal is permanent: the " +
      "provider is told to drop it and it was not turned into an order.",
  },
  {
    action: "inbound_email.unrouted_no_supplier",
    kind: "failed",
    label: "Email not routed — no matching supplier",
    reachable: false,
    historical: true,
    backendSite: "No writer: the legacy order email path was deleted; archived rows still carry this action.",
    reasonKeys: [],
    note: "No order was created, so this is an ingestion failure rather than the `unrouted` order status.",
  },
  {
    action: "inbound_email.no_attachments",
    kind: "failed",
    label: "Email had no attachments",
    reachable: false,
    historical: true,
    backendSite: "No writer: the legacy order email path was deleted; archived rows still carry this action.",
    reasonKeys: [],
    note: "Nothing to ingest.",
  },
  {
    action: "inbound_email.attachment_skipped_unsupported",
    kind: "failed",
    label: "Attachment skipped — unsupported type",
    reachable: false,
    historical: true,
    backendSite: "No writer: the legacy order email path was deleted; archived rows still carry this action.",
    reasonKeys: [],
    note: "One attachment was dropped; the rest of the email may still have been processed.",
  },
  // The next two used to be ONE branch that wrote a log line and no audit row, so a
  // purchase order that arrived as an attachment nobody could decode left no trace an
  // operator could see: the webhook answered 200, the provider never re-delivered, and
  // no order was created. Backend PR 199 split the branch by cause and gave each a row.
  // (The PR number is written bare on purpose — a hash in front of three hex digits is a
  // colour literal to the design-token gate, and this file is not exempt from it.)
  {
    action: "inbound_email.attachment_skipped_undecodable",
    kind: "failed",
    label: "Attachment skipped — could not be read",
    // Reachable again: the flow email path writes it since backend PR 303.
    reachable: true,
    backendSite: "ProcuLink.Infrastructure/Services/Email/InboundEmailRouter.cs:169",
    reasonKeys: [],
    note:
      "The sender attached something the decoder could not turn into bytes. Deliberately not a rejection: a " +
      "re-delivery replays the same bytes and fails the same way, so only this row makes the loss visible.",
  },
  {
    action: "inbound_email.attachment_refused",
    kind: "failed",
    label: "Attachment refused — too large or could not be opened",
    reachable: true,
    backendSite: "ProcuLink.Infrastructure/Services/Email/InboundEmailRouter.cs:217",
    reasonKeys: [],
    note:
      "A flow's own email address refused one attached file at the door (over the size limit, protected, or not a " +
      "file we can open). The sender gets no bounce, so this row and the intake message are the only trace.",
  },
  {
    action: "inbound_email.attachment_skipped_empty",
    kind: "failed",
    label: "Attachment skipped — empty file",
    reachable: false,
    historical: true,
    backendSite: "No writer: the legacy order email path was deleted; archived rows still carry this action.",
    reasonKeys: [],
    note:
      "Decoded cleanly to nothing — the sender really did attach an empty file. Distinct from " +
      "attachment_skipped_undecodable, which is a file we could not read rather than a file with nothing in it.",
  },
  {
    action: "inbound_email.attachment_skipped_too_large",
    kind: "failed",
    label: "Attachment skipped — too large",
    reachable: false,
    historical: true,
    backendSite: "No writer: the legacy order email path was deleted; archived rows still carry this action.",
    reasonKeys: [],
    note: "Over IngressLimits.MaxFileBytes.",
  },

  // ── Admin (org-scoped, EntityType "Organisation" or "Order") ────────────────
  {
    action: "admin.invoice.created",
    kind: "created",
    label: "Invoice created (admin)",
    reachable: true,
    backendSite: "ProcuLink.Api/Controllers/AdminController.cs:328",
    reasonKeys: [],
    note: "Written through WriteAdminAuditAsync (AdminController.cs:735).",
  },
  {
    action: "admin.org.limits_changed",
    kind: "edited",
    label: "Plan limits changed (admin)",
    reachable: true,
    backendSite: "ProcuLink.Api/Controllers/AdminController.cs:429",
    reasonKeys: [],
    note: "",
  },
  {
    action: "admin.org.account_status_changed",
    kind: "edited",
    label: "Account status changed (admin)",
    reachable: true,
    backendSite: "ProcuLink.Api/Controllers/AdminController.cs:574",
    reasonKeys: [],
    note: "",
  },
  {
    action: "admin.org.retention_changed",
    kind: "edited",
    label: "Retention policy changed (admin)",
    reachable: true,
    backendSite: "ProcuLink.Api/Controllers/AdminController.cs:638",
    reasonKeys: [],
    note: "",
  },
  {
    action: "admin.order.erased",
    kind: "edited",
    label: "Order erased (admin)",
    reachable: true,
    backendSite: "ProcuLink.Api/Controllers/AdminController.cs:664",
    reasonKeys: [],
    note: "GDPR erasure. Deliberate, so not a failure — but destructive, so never a success tint either.",
  },
  {
    action: "admin.orders.bulk_erased",
    kind: "edited",
    label: "Orders bulk-erased (admin)",
    reachable: true,
    backendSite: "ProcuLink.Api/Controllers/AdminController.cs:709",
    reasonKeys: [],
    note: "",
  },

  // ── Flow documents (entity type FlowDocument; written via DocumentAudit.Add) ─
  // Same org-scoped log as orders. The backend builds `message` for these
  // (AuditController.cs:261), so the row text is the server's; these rows give the
  // badge, filters and kind.
  {
    action: "document.received",
    kind: "created",
    label: "Document received",
    reachable: true,
    backendSite: "ProcuLink.Api/Services/Documents/DocumentIntakeService.cs:96",
    reasonKeys: [],
    note: "",
  },
  {
    action: "document.read",
    kind: "parsed",
    label: "Document read",
    reachable: true,
    backendSite: "ProcuLink.Api/Jobs/ReadDocumentJob.cs:180",
    reasonKeys: [],
    note: "",
  },
  {
    action: "document.read_failed",
    kind: "failed",
    label: "Couldn't read",
    reachable: true,
    backendSite: "ProcuLink.Api/Jobs/ReadDocumentJob.cs:196",
    reasonKeys: [],
    note: "",
  },
  {
    action: "document.retry_read",
    kind: "recovered",
    label: "Read again",
    reachable: true,
    backendSite: "ProcuLink.Api/Controllers/DocumentsController.cs:146",
    reasonKeys: [],
    note: "",
  },
  {
    action: "document.value_edited",
    kind: "edited",
    label: "Value changed",
    reachable: true,
    backendSite: "ProcuLink.Api/Controllers/DocumentsController.cs:296",
    reasonKeys: [],
    note: "",
  },
  {
    action: "document.value_taught",
    kind: "edited",
    label: "Value taught",
    reachable: true,
    backendSite: "ProcuLink.Api/Controllers/DocumentsController.cs:222",
    reasonKeys: [],
    note: "",
  },
  {
    action: "document.sent",
    kind: "validated",
    label: "Sent",
    reachable: true,
    backendSite: "ProcuLink.Api/Services/Documents/DocumentSender.cs:157",
    reasonKeys: [],
    note: "",
  },
  {
    action: "document.ksef_issue_confirmed",
    // A person confirmed issuing the invoice in KSeF Production (plan 33): their decision, recorded before the send.
    kind: "validated",
    label: "KSeF issue confirmed",
    reachable: true,
    backendSite: "ProcuLink.Api/Services/Documents/DocumentSender.cs:119",
    reasonKeys: [],
    note: "",
  },
  {
    action: "document.delivered",
    kind: "delivered",
    label: "Delivered",
    reachable: true,
    backendSite: "ProcuLink.Api/Jobs/DeliverDocumentJob.cs:122",
    reasonKeys: [],
    note: "",
  },
  {
    action: "document.delivery_failed",
    kind: "failed",
    label: "Couldn't send", // statusVocabulary.test.ts retires the title-case "Delivery failed"
    reachable: true,
    backendSite: "ProcuLink.Api/Jobs/DeliverDocumentJob.cs:122",
    reasonKeys: [],
    note: "",
  },
  {
    action: "document.sorted",
    // The machine's act, like the read: not a person's change.
    kind: "parsed",
    label: "Put with a flow",
    reachable: true,
    backendSite: "ProcuLink.Api/Services/Documents/DocumentSort.cs:21",
    reasonKeys: [],
    note: "Written by the sorter, with no person.",
  },
  {
    action: "document.moved",
    kind: "edited",
    label: "Moved to another flow",
    reachable: true,
    // The literal is passed to DocumentSort.MoveToAsync here (Move it at 121, Set it up at 168).
    backendSite: "ProcuLink.Api/Controllers/InboxController.cs:121",
    reasonKeys: [],
    note: "Move it, or Set it up (payload newFlow).",
  },
  {
    action: "document.split",
    // The machine's act, like the read: not a person's change.
    kind: "parsed",
    label: "Split into documents",
    reachable: true,
    backendSite: "ProcuLink.Api/Jobs/ReadDocumentJob.cs:374",
    reasonKeys: [],
    note: "One file held several documents; payload documents is how many, file the name it arrived with.",
  },
  {
    action: "document.downloaded",
    kind: "delivered",
    label: "Downloaded",
    reachable: true,
    backendSite: "ProcuLink.Api/Services/Documents/DocumentSort.cs:109",
    reasonKeys: [],
    note: "Just this one. Not a delivery to a destination (R26).",
  },
  {
    action: "flow.published",
    kind: "edited",
    label: "Version put in use",
    reachable: true,
    backendSite: "ProcuLink.Api/Services/Documents/FlowVersions.cs:49",
    reasonKeys: [],
    note: "A flow version was published (entity type Flow; payload { version, flow, by }). The list gives the row the flow's id and name.",
  },
  {
    action: "flow.deleted",
    kind: "edited",
    label: "Flow deleted",
    reachable: true,
    backendSite: "ProcuLink.Api/Services/Documents/FlowDeletion.cs:58",
    reasonKeys: [],
    note: "A flow that was never put in use was deleted (entity type Flow; payload { flow, by }). The flow is gone, so the row has only its name.",
  },
  {
    action: "document.removed",
    kind: "edited",
    label: "Document removed",
    reachable: true,
    backendSite: "ProcuLink.Api/Services/Documents/DocumentRemoval.cs:21",
    reasonKeys: [],
    note: "A person removed one document (entity type Flow, the flow's id; payload { flow, by }). Written in the erase's own transaction; no file name, since the document leaves nothing behind.",
  },
  {
    action: "flow_intake.file_refused",
    kind: "failed",
    label: "File refused at pickup — too large or could not be opened",
    reachable: true,
    backendSite: "ProcuLink.Api/Jobs/FlowPickupJob.cs:230",
    reasonKeys: [],
    note: "A pickup (IMAP, SFTP, FTP, S3, Outlook) found a file it would not take (entity type FlowIntake; payload { fileName, reason }). No reason key: `reason` is the machine code `file_too_large` on one arm, and the label already says both causes.",
  },
  {
    action: "lookup.created",
    kind: "edited",
    label: "Lookup created",
    reachable: true,
    backendSite: "ProcuLink.Api/Controllers/LookupsController.cs:80",
    reasonKeys: [],
    note: "Entity type Lookup; payload { lookup, by }: the lookup's name, never its values.",
  },
  {
    action: "lookup.changed",
    kind: "edited",
    label: "Lookup changed",
    reachable: true,
    backendSite: "ProcuLink.Api/Controllers/LookupsController.cs:102",
    reasonKeys: [],
    note: "A save of the lookup (name, values or suggestions). Payload { lookup, by }, the name after the save.",
  },
  {
    action: "lookup.removed",
    kind: "edited",
    label: "Lookup removed",
    reachable: true,
    backendSite: "ProcuLink.Api/Controllers/LookupsController.cs:119",
    reasonKeys: [],
    note: "Payload { lookup, by }. The lookup is gone, so the row has only its name.",
  },

  // ── Linked accounts (entity type LinkedAccount; payload {provider, by}, never the email) ─
  {
    action: "linked_account.connected",
    kind: "edited",
    label: "Cloud account connected",
    reachable: true,
    backendSite: "ProcuLink.Api/Services/Google/GoogleConnectService.cs:94",
    reasonKeys: [],
    note: "A Google or Microsoft account (payload provider). Also written when the same account is connected again, which renews its access.",
  },
  {
    action: "linked_account.disconnected",
    kind: "edited",
    label: "Cloud account disconnected",
    reachable: true,
    backendSite: "ProcuLink.Api/Services/Google/GoogleConnectService.cs:117",
    reasonKeys: [],
    note: "ProcuLink's copy of the access is deleted; nothing is revoked at Google or Microsoft.",
  },

  // ── Declared but unwritten ──────────────────────────────────────────────────
  // Four names live in the backend with no producer. They are here, marked
  // unreachable, for the same reason `pending_parse` is in orderStatusManifest: the
  // name is real, something still reads it, and a future writer must not be the
  // event that discovers the frontend has no row for it.
  {
    action: "DeliveryFailed",
    kind: "failed",
    label: "Couldn't send",
    reachable: false,
    backendSite: "ProcuLink.Api/Controllers/OrdersController.cs:498 (read), AuditController.cs:245 (BuildMessage arm, as `delivery_failed`)",
    reasonKeys: [],
    note:
      "NO WRITER EMITS THIS. OrdersController's error-message query asks for it alongside " +
      "ParseFailed/TransformFailed/DeliveryDeadLettered, and BuildMessage has a sentence for its " +
      "snake_case spelling, but every `AuditEvents.Add` site in production was enumerated and none " +
      "produces it — delivery failure is recorded on DeliveryAttempt and the order status instead. " +
      "Kept as `failed` so the day a writer appears, this log is already right.",
  },
  {
    action: "delivery_failed",
    kind: "failed",
    label: "Couldn't send",
    reachable: false,
    backendSite: "ProcuLink.Api/Controllers/AuditController.cs:245 (BuildMessage arm)",
    reasonKeys: [],
    note:
      "The snake_case spelling, and a SEPARATE ROW from `DeliveryFailed` on purpose: the lookup " +
      "folds case, not underscores, so `delivery_failed` and `deliveryfailed` are different keys. " +
      "Two spellings of one concept, both of which have to resolve — the old map held only this " +
      "one, which is why it matched nothing a writer emits.",
  },
  {
    action: "delivered",
    kind: "delivered",
    label: "Delivered",
    reachable: false,
    backendSite: "ProcuLink.Api/Controllers/AuditController.cs:244 (BuildMessage arm)",
    reasonKeys: [],
    note:
      "NO WRITER EMITS THIS EITHER. The only reachable `delivered`-kind action is " +
      "`document.delivered`; `DeliveryConfirmedManually` lost its writer in plan 13b, and an " +
      "automatic successful ORDER send never left an audit row of its own.",
  },
  {
    action: "status_changed",
    kind: "edited",
    label: "Status updated",
    reachable: false,
    backendSite: "ProcuLink.Api/Controllers/AuditController.cs:242 (BuildMessage arm)",
    reasonKeys: [],
    note: "No writer. Kept because BuildMessage still has a sentence for it.",
  },
  {
    action: "transform_queued",
    kind: "edited",
    label: "Transform queued",
    reachable: false,
    backendSite: "ProcuLink.Api/Controllers/AuditController.cs:243 (BuildMessage arm)",
    reasonKeys: [],
    note: "No writer. Kept because BuildMessage still has a sentence for it.",
  },
] as const;

/** Every action this file knows, reachable or not. */
export const AUDIT_ACTIONS: readonly string[] = AUDIT_ACTION_FACTS.map((f) => f.action);

/** The actions a production writer can actually emit. */
export const REACHABLE_AUDIT_ACTIONS: readonly string[] = AUDIT_ACTION_FACTS.filter((f) => f.reachable).map(
  (f) => f.action,
);

const FACT_BY_ACTION = new Map(AUDIT_ACTION_FACTS.map((f) => [f.action.toLowerCase(), f] as const));

/**
 * The manifest row for a raw action, or null when the backend has sent something
 * this file has never heard of.
 *
 * Case-insensitive because `AuditController.BuildMessage` compares with
 * `StringComparison.OrdinalIgnoreCase`, so the same action reaches the client in
 * whichever case its writer happened to use.
 */
export function auditActionFact(action: string | null | undefined): AuditActionFact | null {
  if (!action) return null;
  return FACT_BY_ACTION.get(action.trim().toLowerCase()) ?? null;
}

/**
 * How to render a raw action.
 *
 * UNKNOWN ACTIONS ANSWER "unknown", NOT A SUCCESS. That is the entire point of this
 * module: the previous `?? "crossed"` fallback made an unrecognised action
 * indistinguishable from a completed delivery, so a backend that added one failure
 * action would silently paint it green on the one screen an operator opens to find
 * out what broke.
 */
export function auditEventKind(action: string | null | undefined): AuditEventKind {
  return auditActionFact(action)?.kind ?? "unknown";
}

/**
 * What to call the event in the row.
 *
 * Falls back to the raw action rather than inventing a sentence — an operator
 * seeing a literal `SomethingNewHappened` has something to search for and report,
 * which a friendly-but-wrong label would take away.
 */
export function auditActionLabel(action: string | null | undefined): string {
  const fact = auditActionFact(action);
  if (fact) return fact.label;
  const raw = (action ?? "").trim();
  return raw.length > 0 ? raw : "Unrecognised event";
}

/** The actions that declare a reason key — the ones a reader can explain at all. */
export const EXPLAINED_AUDIT_ACTIONS: readonly string[] = AUDIT_ACTION_FACTS.filter(
  (f) => f.reasonKeys.length > 0,
).map((f) => f.action);

/**
 * The prose inside one payload value, or null.
 *
 * Two shapes, both real: a string (`error`, `lastError`, `detail`), and an array of
 * objects carrying `message` (`AcceptanceBlocked`'s `blockers[]`, whose entries are
 * `{ code, line, message }`). Anything else — a number, an object, an empty array —
 * is not a sentence and answers null rather than being coerced into one.
 */
function proseFromValue(value: unknown): string | null {
  if (typeof value === "string") return value.trim() || null;
  if (Array.isArray(value)) {
    const messages = value
      .map((item) =>
        item && typeof item === "object" && typeof (item as { message?: unknown }).message === "string"
          ? ((item as { message: string }).message.trim() || null)
          : null,
      )
      .filter((m): m is string => m !== null);
    return messages.length > 0 ? messages.join("; ") : null;
  }
  return null;
}

/**
 * Why this audit event happened, in words fit to show an operator — or null.
 *
 * NULL IS A REAL ANSWER, and the common one. An action with no declared reason key,
 * a payload that is absent (legacy rows predate their writer, and the DTO emits
 * `null` for them), a key the backend wrote as null (`DeliveryDeadLettered.lastError`
 * is `string?`), a body that survives sanitising as nothing legible — every one of
 * those renders no reason rather than a fabricated one. This repo has six recorded
 * cases of an unknown value rendering as a confident answer; a made-up failure cause
 * on the one screen an operator opens to find out what broke would be the seventh.
 *
 * EVERY CANDIDATE GOES THROUGH THE SANITISER, and through the SAME one the Order
 * Problem panel uses (`supplierReasonText`, re-exported by `@/lib/serverText` as
 * `serverReasonOrNull`). These strings are not ProcuLink's prose: `TransformFailed`
 * can carry a raw Scriban/template exception message, `ParseFailed` interpolates
 * `ex.Message` into two of its branches, and `DeliveryDeadLettered.lastError` is the
 * dispatcher's sentence with the supplier's own response body concatenated onto it —
 * which on 2026-08-06 meant a production screen showing an operator `<!DOCTYPE html>`
 * as the reason their order failed. `serverReasonOrNull` strips markup, lifts the
 * message out of a JSON body, clamps at SUPPLIER_REASON_MAX, and returns null when
 * nothing legible survives. Two sanitisers that disagree is worse than one, so this
 * reuses it rather than adding a second.
 *
 * The evidence is never destroyed: the untouched body stays on the order passport.
 */
export function auditEventReason(action: string | null | undefined, payload: unknown): string | null {
  const fact = auditActionFact(action);
  if (!fact || fact.reasonKeys.length === 0) return null;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;

  const bag = payload as Record<string, unknown>;
  for (const key of fact.reasonKeys) {
    const cleaned = serverReasonOrNull(proseFromValue(bag[key]));
    if (cleaned) return cleaned;
  }
  return null;
}
