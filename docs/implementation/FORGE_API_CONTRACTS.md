# Forge API Contracts

**Authority:** Level 5 — Implementation Specification

**Parents:** [Investigation Context](../features/INVESTIGATION_CONTEXT.md), [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md)

**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

`src/definitions.ts` defines the typed Forge Bridge contract. `src/index.ts` registers handlers. `src/workspace_resolver.ts` obtains the site, issue and account from trusted Forge context and checks Jira visibility as the current user before issue operations. The Explorer extends these paths and retains the `read:jira-work` and `storage:app` scopes.

| Resolver | Current payload and result | Explorer change |
|---|---|---|
| `getInspectionIssue` | `{ includeAttachments }` returns authorized issue fields and optional attachment metadata | Retain. |
| `getInspectionAttachment` | `{ attachmentId }` returns permitted base64 bytes after verifying membership | Retain. |
| `listIssueFlows` | No payload. Returns `{ issueKey, flows }` with ordered summaries containing `id` and `name` | Add sidebar metadata to each summary. Support older records where metadata is absent. |
| `getIssueFlow` | `{ id }` returns a validated `{ id, report }` | Return method, import timestamp, and current revision token alongside the report. Reuse the call for each selected ID. |
| `importIssueAnalysis` | `{ text }` returns `{ flows, saved }` after commit | Accept and validate the method identifier outside `text`. Return assigned metadata and revision. |
| `deleteIssueFlow` | `{ id }` returns updated summaries | Return the same summary format as the list. Preserve confirmed removal and guard behavior. |
| Card save (new) | — | Accept the saved investigation ID, node ID, expected revision, and permitted card text changes. Resolve the record under the authorized issue. Return the confirmed updated record and revision. |
| `getCustomInstruction` | No payload. Returns saved text and revision or the empty default | Retain. |
| `saveCustomInstruction` | `{ text, revision }` returns text and new revision | Retain, including reset with empty text. |

Workspace and preference calls keep `{ ok: true, value }` and `{ ok: false, message }`. Update shared types in `shared/workspace.ts` and `src/definitions.ts` together. Keep issue and account identities under server control. Validate malformed IDs, method identifiers, revisions, and edit inputs at the resolver/service boundary. A stale edit, missing record, or invalid change must leave the stored record intact. Reuse Jira access checks for the new save path.

The save resolver name, exact edit payload, and representation of recoverable errors remain open. Preserve actionable validation, conflict, permission, and uncertain-outcome feedback. See [Data Storage](DATA_STORAGE.md) for write guards and limits.

## Acceptance criteria

- An authorized list and detail load expose consistent sidebar metadata. A caller from a different issue or without current issue access cannot read or mutate the record.
- Imports accept the method as app data. The saved report remains valid v2 JSON.
- Save returns only after persistence confirms it. Stale or invalid changes fail without losing the current saved report. The UI can distinguish when a reload is needed before retry.
- Existing Jira retrieval, attachment, and preference behavior remains available.
