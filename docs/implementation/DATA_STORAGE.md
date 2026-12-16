# Data Storage

**Authority:** Level 5 — Implementation Specification

**Parents:** [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md), [Investigation Context](../features/INVESTIGATION_CONTEXT.md)

**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

## Storage model

`src/investigation_storage.ts` owns the ordered issue directory and saved reports, and provides the legacy preference read path. `src/forge_storage.ts` adapts the `investigation-record` entity to a revision-checked Forge transaction. Forge isolates data by installation and environment. Issue keys in storage are scoped by trusted cloud ID and stable Jira issue ID. The strategy library uses trusted cloud ID and Atlassian account ID.

| Record | Contents |
|---|---|
| Issue directory | Ordered saved IDs, report names, strategy attribution, and import timestamps. |
| Saved investigation | Stable UUID, one validated version 2 report, and its strategy attribution and import timestamp. The resolver exposes the enclosing record revision as an opaque save token. |
| Strategy library | Private record containing an ordered list of custom strategies and the library revision. Each strategy contains a stable ID, name, and instructions. |

The existing `revision` and `data` fields hold the record envelope. Import assigns the ISO timestamp on the server and stores matching summary and detail metadata. The UI formats the date in the browser's locale and time zone. Older valid records remain readable and editable without backfill. The sidebar shows unknown attribution or import date where applicable.

Retrieval validates the report using the existing contract. Preserve existing incompatibility handling for invalid stored reports, including retaining their records and refusing removal. An older record missing app metadata is compatible if its report is valid.

## Strategy library and legacy instructions

Store the library under a separate account-scoped key in the existing `investigation-record` entity and reuse its revision-checked transaction adapter. Presets come from code. Use server-generated UUIDs for new custom strategies. Editing preserves the strategy ID and order. A confirmed remove drops only the targeted item.

When the library record is absent, read the existing account preference. If it has text, expose a synthetic strategy with the reserved ID `legacy-custom-instruction` and name **Previous custom instructions**. Combine the default preset instructions with the legacy text, excluding shared report rules that assembly adds separately. Materialize the projected list as part of the first successful library mutation, using an absent-record guard so concurrent first writes cannot initialize it twice. An explicitly saved empty list prevents the legacy entry from reappearing. Reads never mutate the old record. Leave the legacy data stored for compatibility and route new writes through the strategy library.

Check the expected library revision for every write. Reject stale, oversized, or invalid mutations without changing the library. Preserve drafts and use the existing reload-before-retry feedback for conflicts or ambiguous write outcomes. Validate name and body on the server and preflight in the editor. Use trimmed, nonblank plain text for the name and a nonblank plain-text or Markdown body. Reject NUL characters and preserve internal Markdown whitespace. Identify strategies by ID, including when two names match.

For new imports, store a public attribution value on both the issue directory entry and the saved report envelope. Supported values are a preset ID, a generic custom marker, or unknown. Private strategy IDs, names, and instructions stay in the private library. Read a legacy record's preset ID from its existing `method` metadata when new attribution is absent. Resolve missing or unrecognized attribution to **Unknown** without report backfill. Renaming or removing a custom strategy has no effect on saved report records.

## Report edits and concurrency

On save, check authorized issue scope and the expected report revision, apply the permitted card text changes, and validate the resulting full report before committing. Preserve metadata and report/node identity. Store the new report and revision atomically. The revision is a concurrency token for the current snapshot.

Import, save, and removal compare the directory revision with a conditional `transact.set` and update the affected record in the same transaction. Forge commits all operations only when the conditions pass. Save reads the directory first, checks the supplied report revision, and writes a new directory revision even when the summaries are identical. This makes a competing removal or edit invalidate an in-flight save guard. Removal records the report revision it first observed and rejects a retry if an edit has since changed it.

A known directory conflict can retry up to four total attempts. Save rechecks the report revision each time. An unconfirmed transport failure requires a reload before retry. See the [Forge Custom Entity Store transaction contract](https://developer.atlassian.com/platform/forge/storage-reference/entities-transactions/).

| Limit | Behavior |
|---|---|
| 450,000 bytes serialized import or save request | Check the full payload including attribution or revision before report validation. |
| 220 KiB per stored record, including the issue directory | Measure the full record with metadata and revision. Reject oversized imports and edits before commit. |
| 120 UTF-8 bytes for a strategy name | Reject the save and retain the draft. |
| 48 KiB UTF-8 for strategy instructions | Accommodate a migrated 32 KiB instruction plus the default preset. Reject oversize saves and retain the draft. |
| 220 KiB for the serialized strategy library including revision | Apply the existing record limit to the complete library after mutation. Keep the previous library and surface which limit was reached. |

## Acceptance criteria

- Import and removal retain transaction consistency. Attribution and timestamp survive reload. Older valid reports remain usable.
- A confirmed edit updates one report and returns its new token. Stale, invalid, oversized, or unauthorized saves preserve the stored report.
- Concurrent edits and removal cannot lose a successful write or resurrect a deleted record. An uncertain outcome requires a reload before retry.
- Strategy CRUD is private to the trusted site and account. Legacy text is accessible once through the projected entry, including across reloads and concurrent first saves. A deleted migrated entry stays deleted.

See [Import Pipeline](IMPORT_PIPELINE.md), [Forge API Contracts](FORGE_API_CONTRACTS.md), and [Schema and Validation](JSON_SCHEMA_VALIDATION.md).
