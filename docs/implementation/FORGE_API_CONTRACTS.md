# Forge API Contracts

**Authority:** Level 5 — Implementation Specification

**Parents:** [Investigation Context](../features/INVESTIGATION_CONTEXT.md), [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md)

**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

`src/definitions.ts` defines the typed Forge Bridge contract. `src/index.ts` registers handlers. `src/workspace_resolver.ts` obtains the site, issue and account from trusted Forge context and checks Jira visibility as the current user before issue operations. The Explorer extends these paths and retains the `read:jira-work` and `storage:app` scopes.

| Resolver | Payload | Success value |
|---|---|---|
| `getInspectionIssue` | `{ includeAttachments }` | Authorized issue fields and optional attachment metadata. |
| `getInspectionAttachment` | `{ attachmentId }` | Permitted base64 bytes after verifying membership. |
| `listIssueFlows` | None | `{ issueKey, flows }` with ordered summaries containing `id`, `name`, and optional `method` and `importedAt`. |
| `getIssueFlow` | `{ id }` | Validated `{ id, report, revision }` and optional import metadata. |
| `importIssueAnalysis` | `{ text, method }` | `{ flows, saved }`, including the new saved report and revision. |
| `deleteIssueFlow` | `{ id }` | Updated summaries following confirmed removal. |
| `saveInvestigationCard` | `{ id, nodeId, revision, changes }` | Confirmed updated record and new revision. |
| `getCustomInstruction` | None | Private saved text and revision or the empty default. |
| `saveCustomInstruction` | `{ text, revision }` | Saved text and new revision. Empty text resets the instruction. |

`CardSave` and `CardChanges` in `shared/card_edit.ts` define the allowed save fields. Optional scalar text can be cleared with `null`. The optional `blocks` payload supplies the desired list of blocks. Existing blocks are referenced by their index in the expected revision, and new blocks omit the index. Validate and apply changes server-side, then validate the full report before persisting it.

Workspace calls return `{ ok: true, value }` or `{ ok: false, message }`. A save failure requiring a refresh includes `reload: true`. The server obtains Jira scope from trusted context and validates request IDs and inputs. See [Data Storage](DATA_STORAGE.md) for write guards and limits.

## Acceptance criteria

- An authorized list and detail load expose consistent sidebar metadata. A caller from a different issue or without current issue access cannot read or mutate the record.
- Imports accept the method as app data. The saved report remains valid v2 JSON.
- Save returns only after persistence confirms it. Stale or invalid changes fail without losing the current saved report. The UI can distinguish when a reload is needed before retry.
- Existing Jira retrieval, attachment, and preference behavior remains available.
