# Data Storage

**Authority:** Level 5 — Implementation Specification

**Parent:** [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md)

**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

## Existing storage

`src/investigation_storage.ts` owns the ordered issue directory, saved reports and custom instructions. `src/forge_storage.ts` adapts the `investigation-record` entity to a revision-checked Forge transaction. Forge isolates data by installation and environment. Issue keys in storage are scoped by trusted cloud ID and stable Jira issue ID. Preferences use cloud ID and Atlassian account ID.

| Record | Contents |
|---|---|
| Issue directory | Ordered saved IDs, report names, method IDs, and import timestamps. |
| Saved investigation | Stable UUID, one validated version 2 report, and its method ID and import timestamp. The resolver exposes the enclosing record revision as an opaque save token. |
| Custom instruction | Private preference with an empty default. |

The existing `revision` and `data` fields hold the record envelope. Import assigns the ISO timestamp on the server and stores matching summary and detail metadata. The UI formats the date in the browser's locale and time zone. Older valid records remain readable and editable without backfill. The sidebar shows unknown method or import date where applicable.

Retrieval validates the report using the existing contract. Preserve existing incompatibility handling for invalid stored reports, including retaining their records and refusing removal. An older record missing app metadata is compatible if its report is valid.

## Edit and concurrency

On save, check authorized issue scope and the expected report revision, apply the permitted card text changes, and validate the resulting full report before committing. Preserve metadata and report/node identity. Store the new report and revision atomically. The revision is a concurrency token for the current snapshot.

Import, save, and removal compare the directory revision with a conditional `transact.set` and update the affected record in the same transaction. Forge commits all operations only when the conditions pass. Save reads the directory first, checks the supplied report revision, and writes a new directory revision even when the summaries are identical. This makes a competing removal or edit invalidate an in-flight save guard. Removal records the report revision it first observed and rejects a retry if an edit has since changed it.

A known directory conflict can retry up to four total attempts. Save rechecks the report revision each time. An unconfirmed transport failure requires a reload before retry. See the [Forge Custom Entity Store transaction contract](https://developer.atlassian.com/platform/forge/storage-reference/entities-transactions/).

| Limit | Behavior |
|---|---|
| 450,000 bytes serialized import or save request | Check the full payload including method or revision before report validation. |
| 220 KiB per stored record, including the issue directory | Measure the full record with metadata and revision. Reject oversized imports and edits before commit. |
| 32 KiB UTF-8 custom instruction | Reject the save and retain the draft. |

## Acceptance criteria

- Import and removal retain transaction consistency. Method and timestamp survive reload. Older valid reports remain usable.
- A confirmed edit updates one report and returns its new token. Stale, invalid, oversized, or unauthorized saves preserve the stored report.
- Concurrent edits and removal cannot lose a successful write or resurrect a deleted record. An uncertain outcome requires a reload before retry.
- Private custom instructions retain their current scope and revision checks.

See [Import Pipeline](IMPORT_PIPELINE.md), [Forge API Contracts](FORGE_API_CONTRACTS.md), and [Schema and Validation](JSON_SCHEMA_VALIDATION.md).
