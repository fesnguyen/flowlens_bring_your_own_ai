# Data Storage

**Authority:** Level 5 — Implementation Specification

**Parent:** [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md)

**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

## Existing storage

`src/investigation_storage.ts` owns the ordered issue directory, saved reports and custom instructions. `src/forge_storage.ts` adapts the `investigation-record` entity to a revision-checked Forge transaction. Forge isolates data by installation and environment. Issue keys in storage are scoped by trusted cloud ID and stable Jira issue ID. Preferences use cloud ID and Atlassian account ID.

| Record | Current contents | Explorer target |
|---|---|---|
| Issue directory | Ordered saved IDs and display names | Include enough method and import-time metadata to render the sidebar without loading each report. |
| Saved investigation | Stable UUID and one validated version 2 report | Keep one authoritative report and its application-managed research method identifier and import timestamp. Expose the record's current revision as an opaque save token. |
| Custom instruction | Private preference with an empty default | Keep the current account/site scope, reset and revision semantics. |

Keep the entity's `revision` and `data` fields. Import writes coherent summary and detail metadata. Use a server-assigned import timestamp from the successful import operation and a validated method identifier. The user-facing date and time are rendered by the app. Older records without metadata remain readable and editable. Their original import times cannot be recovered from the UUID revisions alone. Display treatment and any backfill are open decisions.

Retrieval validates the report using the existing contract. Preserve existing incompatibility handling for invalid stored reports, including retaining their records and refusing removal. An older record missing app metadata is compatible if its report is valid.

## Edit and concurrency

On save, check authorized issue scope and the expected report revision, apply the permitted card text changes, and validate the resulting full report before committing. Preserve metadata and report/node identity. Store the new report and revision atomically. The revision is a concurrency token for the current snapshot.

The current import/remove transactions compare and write the issue directory revision along with the affected record. The existing adapter applies its guard to a set operation. When adding edit, ensure every competing edit and removal participates in an atomic guard so a stale write cannot overwrite data or recreate a deleted report. One option to verify is to compare the loaded report revision and update the directory revision alongside the report in the same guarded transaction. A directory-only conflict may retry after checking the report revision again. A changed report revision requires refreshing the saved state and reconciling the draft.

Retain the existing bounded retry for known directory conflicts and reload-before-retry behavior for uncertain transport outcomes. Confirm the guard strategy against Forge before finalizing the save implementation.

| Limit | Behavior |
|---|---|
| 450,000 bytes serialized import request | Reject before JSON validation. Include method metadata in request sizing. |
| 220 KiB per stored record, including the issue directory | Measure the full record with metadata and revision. Reject oversized imports and edits before commit. |
| 32 KiB UTF-8 custom instruction | Reject the save and retain the draft. |

The card-save request limit and payload encoding are open. Apply a request bound before parsing and retain the existing storage bound. Keep code and evidence in full.

## Acceptance criteria

- Import and removal retain transaction consistency. Method and timestamp survive reload. Older valid reports remain usable.
- A confirmed edit updates one report and returns its new token. Stale, invalid, oversized, or unauthorized saves preserve the stored report.
- Concurrent edits and removal cannot lose a successful write or resurrect a deleted record. An uncertain outcome requires a reload before retry.
- Private custom instructions retain their current scope and revision checks.

See [Import Pipeline](IMPORT_PIPELINE.md), [Forge API Contracts](FORGE_API_CONTRACTS.md), and [Schema and Validation](JSON_SCHEMA_VALIDATION.md).
