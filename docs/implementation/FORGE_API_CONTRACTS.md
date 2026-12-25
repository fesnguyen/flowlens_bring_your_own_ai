# Forge API Contracts

**Authority:** Level 5 — Implementation Specification

**Parents:** [Investigation Context](../features/INVESTIGATION_CONTEXT.md), [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md)

**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

`src/definitions.ts` defines the typed Forge Bridge contract. `src/index.ts` registers handlers. `src/workspace_resolver.ts` obtains the site, issue and account from trusted Forge context and checks Jira visibility as the current user before issue operations. The Explorer extends these paths and retains the `read:jira-work` and `storage:app` scopes.

| Resolver | Payload | Success value |
|---|---|---|
| `getInspectionIssue` | `{ includeAttachments }` | Authorized issue fields and optional attachment metadata. |
| `getInspectionAttachment` | `{ attachmentId }` | Permitted base64 bytes after verifying membership. |
| `listIssueFlows` | None | `{ issueKey, flows }` with ordered summaries containing `id`, `name` and optional `strategyId` and `importedAt`. |
| `getIssueFlow` | `{ id }` | Validated `{ id, report, revision }` with optional `strategyId` and `importedAt`. |
| `importIssueAnalysis` | `{ text }` | `{ flows, saved }`, including the new saved report and revision. |
| `deleteIssueFlow` | `{ id }` | Updated summaries following confirmed removal. |
| `saveInvestigationCard` | `{ id, nodeId, revision, changes }` | Confirmed updated record and new revision; nodeId is null for overview or relationship text. |
| `getStrategies` | None | `{ strategies, removedStrategies, revision }` for the current account and site. A null revision represents an absent library record. |
| `addStrategy` | `{ strategy: { name, instructions }, revision }` | Updated library. The server derives the stable ID from the validated contents and makes a matching removed entry available again. |
| `removeStrategy` | `{ id, revision }` | Updated library with the strategy moved to `removedStrategies` and a new revision. |

`CardSave` and `CardChanges` in `shared/card_edit.ts` define the allowed save fields. Optional scalar text can be cleared with `null`. A standalone `textEdits` array of allowlisted relative paths and text values permits overview name/summary, node title/description and nested prose edits. A null nodeId addresses report-level text. Reject unknown paths, duplicate edits, identity changes, and mixed patch types. Report name changes use collision-safe allocation and update the directory in the same guarded transaction. The optional `blocks` payload supplies the desired list of blocks. Existing blocks are referenced by their index in the expected revision, and new blocks omit the index and may define a type (default note). Existing types and metadata cannot be silently changed. The standalone `changes.review = { targetId, decision, comment? }` patch updates one existing review target; require accepted/questioned/rejected or unreviewed (clear), and reject mixed patches. Validate and apply changes server-side, then validate the full report before persisting it. No new resolver is required.

Resolve strategy ownership from trusted Forge context. Only the caller's library can be read or mutated. Markdown report copy reuses `getIssueFlow` to retrieve the latest authorized saved revision before client-side serialization. The Strategy Builder uses `getIssueFlow` for the explicitly selected report and `getInspectionIssue` for current issue content. It looks up the report's optional `strategyId` in all released preset revisions and both lists in the caller's private library.

Workspace calls return `{ ok: true, value }` or `{ ok: false, message }`. A save failure requiring a refresh includes `reload: true`. The server obtains Jira scope from trusted context and validates request IDs and inputs. See [Data Storage](DATA_STORAGE.md) for write guards and limits.

## Acceptance criteria

- An authorized list and detail load expose consistent sidebar metadata. A caller from a different issue or without current issue access cannot read or mutate the record.
- Shared report metadata exposes the optional strategy ID. The report validates as v3 JSON.
- Save returns only after persistence confirms it. Stale or invalid changes fail without losing the current saved report. The UI can distinguish when a reload is needed before retry.
- Jira retrieval and attachment access retain their existing authorization. Strategy mutations use trusted ownership and revision checks.

## Refinement endpoints

- `refineIssueAnalysis({ id, revision, text })`: validate the AI response envelope and expected revision, archive the prior saved report plus review decisions, replace its report with the validated v3 revision, then return the saved investigation.
- `getInvestigationHistory({ id, revision })`: resolve an archived snapshot only under the authorized current issue and selected investigation. Return it read-only for Markdown copy.

Review batches use the existing `saveInvestigationCard` resolver with `nodeId: null` and `changes: { reviews: ReviewUpdate[] }`. Each request contains one to twelve distinct target IDs; validate the entire batch before the transaction. The legacy single `review` patch remains valid. Reject mixed text edits and review changes. The returned saved envelope advances the revision for the next queued batch.
