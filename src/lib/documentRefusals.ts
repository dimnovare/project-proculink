import { ApiHttpError } from "@/lib/api/core";
import { errorField } from "@/lib/api/refusal";
import { LIMIT_CODES } from "@/lib/limitRefusal";
import { isPlanGateError } from "@/lib/planGate";

const GENERIC = "Something went wrong. Try again.";

export const COPY: Record<string, string> = {
  document_engine_not_enabled: "Flows aren't switched on for this workspace yet.",
  unsupported_format: "This file type can't be read.",
  file_too_large: "This file is too large.",
  unreadable_file: "This file couldn't be opened. It may be password-protected or damaged.",
  fields_unconfirmed: "Confirm this flow's fields first.",
  no_outputs: "Make a file for this flow before sending.",
  not_ready: "This document can't be sent right now. Reload to see its latest state.",
  document_sent: "This document was already sent, so its values can't change.",
  not_editable: "This document can't be edited in its current state.",
  processing_paused: "Processing is paused on this workspace.",
  destination_in_use: "A file still sends here. Change that file first.",
  unsupported_destination: "That kind of destination isn't available.",
  requires_org_admin: "Only a workspace admin can change this.",
  intake_not_found: "This pickup no longer exists.",
  unsupported_intake: "That kind of pickup isn't available.",
  intake_exists: "This flow already has API settings.",
  intake_required: "A flow's email address can be switched off, not removed.",
  document_not_found: "This document or flow no longer exists.",
  missing_original: "The original isn't available right now.",
  flow_not_found: "This document or flow no longer exists.",
  flow_in_use: "This flow can't be deleted: it has been put in use, or it has sent documents.",
  flow_busy: "One of its documents is still being read or sent. Try again in a moment.",
  document_busy: "This document is being read or sent. Try again in a moment.",
  not_retryable: "This document can't be read again.",
  invalid_name: "Use a name of 120 characters or fewer.",
  pilot_expired: "Your trial is used up, so new documents aren't being accepted.",
  order_limit_reached: "You've reached your plan's document limit for this month.",
  flow_limit_reached: "You've reached your plan's flow limit. Upgrade in Settings → Plan & billing to add more flows.",
  no_output_matches: "No file is set to send this document. Check “Send when” on the flow's files.",
  lookup_in_use: "A file uses this lookup. Remove it from the file first.",
  template: "This file has an empty step. Remove it or finish setting it up.",
  send_when: "Choose a field and a value for “Send when”, or set it to Always.",
  lookup: "A lookup this file uses no longer exists. Choose another, or remove the swap.",
  lookup_unavailable: "A lookup this file uses no longer exists. Choose another, or remove the swap.",
  lookup_not_found: "This lookup no longer exists.",
  output_invalid: "A file couldn't be made from this document. Check the flow's files.",
  lookup_invalid: "Check the rows: each needs a “From” value, and each “From” can appear only once.",
  lookup_suggestions_off: "AI suggestions aren't switched on for this workspace.",
  ai_usage_cap: "This workspace has used this month's AI allowance.",
  usage_cap: "This workspace has used this month's AI allowance.",
  no_egress: "This workspace keeps documents on our own servers, so they aren't sent to AI to be read.",
  unknown_spot: "That spot isn't on this document. Try again on the page.",
  widths: "Give every column a width from 1 to 1000.",
  layout: "Keep the title to 120 characters, and the top and bottom text to 500 each.",
  unknown_target: "That field is no longer on this flow. Reload to see its current fields.",
  invalid_logo: "Use a PNG or JPG image of 256 KB or less.",
  partner_ids: "Check the sender and receiver IDs. One is too long, uses a character this standard can't carry, or has a type but no ID.",
  moved_table_columns: "Columns that hold table values now come after the other columns.",
  docs_lead: "Upload the receiving system's import or API documentation: a PDF, a saved web page, OpenAPI or JSON Schema, XSD, or an example file.",
  docs_outputs_off: "Files from documentation aren't switched on for this workspace.",
  peppol_off: "E-invoice files aren't switched on for this workspace.",
  ai_error: "We couldn't read the documentation. Try again.",
  destination_not_found: "This destination no longer exists.",
  test_limit: "You've sent several tests in a short time. Wait a few minutes, then test again.",
  truncated: "This documentation is long, so only its first part was read.",
  left_out: "Some parts of the proposal were left out because they couldn't be used.",
  no_cite: "We couldn't find where the documentation says this.",
  required_tag: "Required",
  proposed_destination: "The documentation says to send to {url} ({method}).",
  test_gate: "Send a test to {destination} before creating this file.",
  test_passed: "Test sent. You can create the file now.",
  no_test_document: "Upload a document to this flow to send a test.",
  nothing_to_publish: "There are no changes to use.",
  publish_conflict: "Someone else put changes in use just now. Reload to see the latest setup.",
  version_references_missing: "This version sends to a destination or uses a lookup that has been deleted, so it can't be restored.",
  scanned_not_supported: "This looks like a scanned document, which can't be read yet.",
  native_connectors_off: "This isn't switched on for this workspace yet.",
  invalid_state: "That sign-in link expired. Start connecting again.",
  google_scope_missing: "ProcuLink needs access to the files you choose. Connect again and leave the Google Drive box ticked.",
  account_in_use: "A destination or a pickup still uses this account. Change it first.",
  account_reconnect: "Google access was removed. Reconnect the Google account.",
  account_not_found: "That account is no longer connected.",
  invalid_origin: "Connect from the ProcuLink app address.",
  google_unavailable: "Google didn't answer. Try again in a minute.",
  outlook_scope_missing: "ProcuLink needs permission to read and mark mail in this mailbox. Connect again and accept the permissions, or ask your Microsoft 365 admin to approve ProcuLink.",
  outlook_unavailable: "Microsoft didn't answer. Try again in a minute.",
  microsoft_unavailable: "Microsoft didn't answer. Try again in a minute.",
  microsoft_scope_missing: "ProcuLink needs permission to save files in your OneDrive. Connect again and accept the permissions.",
  not_movable: "This document can't be moved right now. Reload to see its latest state.",
  not_in_inbox: "This document has already been put with a flow. Reload to see where.",
  not_read: "We haven't finished reading this document yet.",
  invalid_format: "Choose Excel or CSV.",
  not_in_flow: "Put this document with a flow first, then teach it.",
  invalid_fields: "We couldn't set up a flow from what we read. Move it to a flow you have, or download it.",
  ksef_confirm: "This invoice goes to KSeF Production, so a person has to check and confirm it. Open the document and press Send.",
  ksef_changed: "The invoice changed after you checked it. Check it again before issuing it.",
  ksef_already_issued: "This document has already been issued in KSeF (number {ksefNumber}), so it isn't sent again.",
  // No number came back: KSeF took the invoice but the outcome was never confirmed.
  ksef_maybe_issued: "This document may already have been issued in KSeF, so it isn't sent again. Check it in Aplikacja Podatnika KSeF.",
};

/** Reasons a read can never succeed on a retry (`ReadDocumentJob`). A scan that failed before scans were switched on can be read now. */
const PERMANENT_READ_FAILURES = new Set(["unreadable_file", "scanned_not_supported", "no_egress"]);
export const canRetryRead = (reason: string | null, { scansOn }: { scansOn?: boolean } = {}) =>
  !PERMANENT_READ_FAILURES.has(reason ?? "") || (reason === "scanned_not_supported" && !!scansOn);
/** `ai_error` in COPY is the sentence for an output's documentation; a document whose read failed that way gets the plain line. */
export const readFailureMessage = (reason: string | null) =>
  (reason && reason !== "ai_error" && Object.hasOwn(COPY, reason) && COPY[reason]) || "We couldn't read this document.";

const body = (error: unknown) => (error instanceof ApiHttpError ? error.body : null);
const field = (error: unknown, key: string): string | null => {
  const v = (body(error) as Record<string, unknown> | null)?.[key];
  return typeof v === "string" && v.trim() ? v.trim() : null;
};

/** The server's machine token (`error`), or null when this isn't an API refusal. */
/** Shown when the legacy upload is refused because this workspace receives documents through flows. */
export const ORDERS_RETIRED_MESSAGE = "This workspace now receives documents through flows.";

export const refusalToken = (error: unknown): string | null => errorField(body(error));

/** The global rate limiter's 429: no code, a sentence. Every coded 429 is in `COPY` or is a plan gate. */
export const rateLimited = (e: unknown) => {
  const t = refusalToken(e);
  return e instanceof ApiHttpError && e.status === 429 && !(t && (Object.hasOwn(COPY, t) || isPlanGateError(t)));
};

/** A file that couldn't be made: its name and the server's reason when known (the reason names meanings by FIELD_MEANINGS labels). */
export function outputFailedMessage(output: string | null | undefined, detail: string | null | undefined): string {
  if (detail && Object.hasOwn(COPY, detail)) return COPY[detail];
  if (!output && !detail) return "One of this flow's files couldn't be made. Open the flow's files to see which one.";
  return `The file${output ? ` "${output}"` : ""} couldn't be made${detail ? `: ${detail}` : "."}`;
}

export function documentRefusalMessage(error: unknown): string {
  const token = refusalToken(error);
  const detail = field(error, "detail");
  if (token === "output_invalid") return outputFailedMessage(field(error, "output"), detail);
  // Set it up answers 422 with a machine detail; the flow's field editor answers 400 with a detail a person reads.
  if (token === "invalid_fields" && error instanceof ApiHttpError && error.status === 422) return COPY.invalid_fields;
  if (token === "invalid_destination" || token === "url_required" || token === "url_not_absolute" || token === "url_scheme_not_allowed" || token === "credentials_in_url_not_allowed" || token === "url_requires_tls" || token === "invalid_intake" || token === "invalid_fields" || token === "lookup_invalid") return detail ?? GENERIC;
  if (token === "ksef_already_issued") {
    const n = field(error, "ksefNumber");
    return n ? COPY.ksef_already_issued.replace("{ksefNumber}", n) : COPY.ksef_maybe_issued;
  }
  if (token && LIMIT_CODES.has(token))
    return token === "pilot_expired" ? COPY.pilot_expired : COPY.order_limit_reached;
  if (error instanceof ApiHttpError && error.status === 413 && !token) return COPY.file_too_large;
  return (token && Object.hasOwn(COPY, token) && COPY[token]) || GENERIC;
}
