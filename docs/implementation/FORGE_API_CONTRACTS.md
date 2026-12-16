# Forge API Contracts

**Authority:** Level 5 — Implementation Specification

**Parents:** [Investigation Context](../features/INVESTIGATION_CONTEXT.md), [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md)

**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

`src/definitions.ts` defines the typed Forge Bridge contract. `src/index.ts` registers handlers. `src/workspace_resolver.ts` obtains the site, issue and account from trusted Forge context and checks Jira visibility as the current user before issue operations. The Explorer extends these paths and retains the `read:jira-work` and `storage:app` scopes.

| Resolver | Payload | Success value |
|---|---|---|
| `getInspectionIssue` | `{ includeAttachments }` | Authorized issue fields and optional attachment metadata. |
| `getInspectionAttachment` | `{ attachmentId }` | Permitted base64 bytes after verifying membership. |
| `listIssueFlows` | None | `{ issueKey, flows }` with ordered summaries containing `id`, `name`, `strategyAttribution`, and optional `importedAt`. |
| `getIssueFlow` | `{ id }` | Validated `{ id, report, revision }` with `strategyAttribution` and optional `importedAt`. |
| `importIssueAnalysis` | `{ text, strategyAttribution }` plus an optional confirmed strategy snapshot if approved | `{ flows, saved }`, including the new saved report and revision. |
| `deleteIssueFlow` | `{ id }` | Updated summaries following confirmed removal. |
| `saveInvestigationCard` | `{ id, nodeId, revision, changes }` | Confirmed updated record and new revision. |
| `getPromptingStrategies` | None | `{ strategies, revision }` for the current account and site. A null revision represents an absent library record. |
| `savePromptingStrategy` | `{ id?, name, instructions, revision }` | Updated library with new revision and the saved strategy ID. Omit `id` to create. |
| `deletePromptingStrategy` | `{ id, revision }` | Updated library with new revision after removal. |

`CardSave` and `CardChanges` in `shared/card_edit.ts` define the allowed save fields. Optional scalar text can be cleared with `null`. The optional `blocks` payload supplies the desired list of blocks. Existing blocks are referenced by their index in the expected revision, and new blocks omit the index. Validate and apply changes server-side, then validate the full report before persisting it.

Resolve strategy ownership from trusted Forge context. Read or mutate only the caller's private library. For edit and delete, require the ID to exist in that library, including its legacy projection when applicable. The Strategy Builder uses `getIssueFlow` for an explicitly selected saved report and `getInspectionIssue` for current issue content.

`strategyAttribution` is a discriminated value with `kind: 'preset'` and a registered `presetId`, `kind: 'custom'`, or `kind: 'unknown'`. Validate the exact allowed fields before storing it. Normalize legacy preset metadata when reading list and detail records.

Workspace calls return `{ ok: true, value }` or `{ ok: false, message }`. A save failure requiring a refresh includes `reload: true`. The server obtains Jira scope from trusted context and validates request IDs and inputs. See [Data Storage](DATA_STORAGE.md) for write guards and limits.

## Proposed snapshot access

If approved, add `getInvestigationStrategy` with the saved report ID as input. Use trusted issue and account context. Verify current issue visibility and the saved report's issue association before reading historical strategy text. Return `{ strategy: { name, instructions } }` for an authorized owner or `{ strategy: null }` when no accessible snapshot exists. A temporary read failure follows the resolver error contract. Standard report list, detail, card save, and export paths carry no historical strategy text. See [Data Storage](DATA_STORAGE.md#proposed-historical-strategy-context) for transaction and lifecycle rules.

## Acceptance criteria

- An authorized list and detail load expose consistent sidebar metadata. A caller from a different issue or without current issue access cannot read or mutate the record.
- Shared import metadata contains public attribution. An approved snapshot uses the separate private record. The saved report validates as v2 JSON.
- Save returns only after persistence confirms it. Stale or invalid changes fail without losing the current saved report. The UI can distinguish when a reload is needed before retry.
- Jira retrieval and attachment access retain their existing authorization. Strategy mutations use trusted ownership and revision checks.
