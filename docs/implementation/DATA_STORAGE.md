# Data Storage

**Authority:** Level 5 — Implementation Specification

**Parents:** [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md), [Investigation Context](../features/INVESTIGATION_CONTEXT.md)

**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

## Storage model

`src/investigation_storage.ts` owns the ordered issue directory and saved reports, and provides the legacy preference read path. `src/forge_storage.ts` adapts the `investigation-record` entity to a revision-checked Forge transaction. Forge isolates data by installation and environment. Issue keys in storage are scoped by trusted cloud ID and stable Jira issue ID. The strategy library uses trusted cloud ID and Atlassian account ID.

| Record | Contents |
|---|---|
| Issue directory | Ordered saved IDs, report names, strategy attribution, and import timestamps. |
| Saved investigation | Stable UUID, one validated version 3 report, and its strategy attribution and import timestamp. The resolver exposes the enclosing record revision as an opaque save token. |
| Strategy library | Private record containing separate lists of available and removed custom strategies and the library revision. Each strategy contains a stable ID, name, and instructions. |

The existing `revision` and `data` fields hold the record envelope. Import assigns the ISO timestamp on the server and stores matching summary and detail metadata. The UI formats the date in the browser's locale and time zone. Older valid records remain readable and editable without backfill. The sidebar shows unknown attribution or import date where applicable.

Retrieval validates the report using the existing contract. Preserve existing incompatibility handling for invalid stored reports, including retaining their records and refusing removal. An older record missing app metadata is compatible if its report is valid.

## Private strategy library

Store the library under an account-scoped key in the existing `investigation-record` entity. Preset revisions come from the append-only catalog in code. Validate the file's two fields, trim the name, and preserve the instructions. SHA-256 of the UTF-8 JSON array `[name, instructions]` forms the ID after the `custom:` prefix. Re-importing a removed strategy moves its existing entry back to the available list. Re-importing an available strategy is idempotent. A modified file has a new ID.

Read the previous single-instruction preference when the library record is absent. If it has text, expose **Previous custom instructions**, combining the original Quick understanding preset revision with the saved text. The first successful mutation materializes the library. Existing libraries without a removed list load with an empty removed list.

Check the expected library revision for each mutation. Reject stale or invalid writes and provide a reload path. Removal moves the strategy to the requesting account's removed list in the same guarded write. Its ID, name, and instructions stay intact. The UI derives available badge colors from the current strategy order and uses a neutral badge when unavailable. Strategy writes operate independently of issue directories and reports.

Index the report's optional `strategyId` on the directory entry and report envelope. The report retains the exact strategy ID through card edits and strategy removal. Old records can display a preset label from `method`. A legacy label alone does not establish the instructions originally used. Shared report records carry the ID. The private library owns custom names and instruction bodies, and the Builder uses current authorized Jira content.

## Report edits and concurrency

On save, check authorized issue scope and the expected report revision, apply the permitted card text changes or a bounded review decision batch, and validate the resulting full report before committing. Preserve metadata and report/node identity. Store the new report and revision atomically. The revision is a concurrency token for the current snapshot. Developer assessments are stored separately from report JSON on the saved investigation envelope. An absent assessment means unreviewed. An assessment update uses the same transaction and revision guard as a card edit. Every occurrence of a shared node receives optimistic local review state immediately. Up to twelve distinct review updates are validated together and committed in one transaction. Acknowledgements advance the confirmed revision without overwriting newer pending decisions; stale or uncertain updates are not retried blindly.

Import, save, and removal compare the directory revision with a conditional `transact.set` and update the affected record in the same transaction. Forge commits all operations only when the conditions pass. Save reads the directory first, checks the supplied report revision, and writes a new directory revision even when the summaries are identical. This makes a competing removal or edit invalidate an in-flight save guard. Removal records the report revision it first observed and rejects a retry if an edit has since changed it.

A known directory conflict can retry up to four total attempts. Save rechecks the report revision each time. An unconfirmed transport failure requires a reload before retry. See the [Forge Custom Entity Store transaction contract](https://developer.atlassian.com/platform/forge/storage-reference/entities-transactions/).

| Limit | Behavior |
|---|---|
| 450,000 bytes serialized import or save request | Check the full payload including the report text or card revision before report validation. |
| 220 KiB per stored record, including the issue directory | Measure the full record with metadata and revision. Reject oversized imports and edits before commit. |
| 48 KiB UTF-8 for strategy instructions | Allow Markdown and preserve spacing. Reject oversized strategy files before saving. |
| 219 KiB library data budget for new entries | Both available and removed strategies count toward the budget. Reserve space for the complete record envelope. Removal and restoration move existing entries within that record. |

## Acceptance criteria

- Import and removal retain transaction consistency. Attribution and timestamp survive reload. Older valid reports remain usable.
- A confirmed edit updates one report and returns its new token. Stale, invalid, oversized, or unauthorized saves preserve the stored report.
- Concurrent edits and removal cannot lose a successful write or resurrect a deleted record. An uncertain outcome requires a reload before retry.
- Strategy imports and removals stay within the trusted site and account. A removed legacy entry stays unavailable until explicitly re-imported.
- Report attribution remains available to the owner after removal. A strategy removed before soft removal was introduced can be recovered by importing its original file.
- A colleague with Jira issue access can read the report and import the same strategy JSON to resolve its ID in their own library.

See [Import Pipeline](IMPORT_PIPELINE.md), [Forge API Contracts](FORGE_API_CONTRACTS.md), and [Schema and Validation](JSON_SCHEMA_VALIDATION.md).

## Refinement and review state

Review targets are derived from the report, counted once per unique ID, and assessments live on the saved envelope rather than in the AI report. `shared/review.ts` owns target identity, validation and canonical comparison. Card edits and AI refinements preserve only decisions whose target content/evidence remains identical. A change in repository or source revision invalidates all decisions.

A refinement verifies the base revision, original issue and strategy ID. It atomically writes the current report and an archive of the previous report with its assessments. The investigation's ID, saved name and attribution remain stable. Keep up to 20 prior refinement snapshots (no automatic deletion); beyond that limit instruct the developer to start another investigation. Report removal also removes its archives in one guarded transaction. History is accessible through Markdown copy. All operations use existing Jira issue visibility authorization and directory transaction guards. Existing v2 reports are validated against a migration-only schema, mapped to v3 with deterministic finding IDs and legacy task statuses rendered as historical text, never as review decisions. Migration is materialized on the next successful write.
