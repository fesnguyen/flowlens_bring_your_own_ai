# Forge API Contracts

**Authority:** Level 4 — Implementation Specification  
**Parents:** [Investigation Context](../features/INVESTIGATION_CONTEXT.md), [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md)

## Current implementation

The React panel calls the resolver through Forge Bridge. The resolver derives the site, issue, and account from trusted Forge context. Every issue flow operation checks Jira visibility as the current user. The account preference operations need a signed-in account and are independent of issue membership.

| Resolver | Payload | Success value |
|---|---|---|
| `getInspectionIssue` | `{ includeAttachments }` | Authorized issue Markdown source fields and optional attachment metadata |
| `getInspectionAttachment` | `{ attachmentId }` | Permitted base64 bytes after verifying the attachment belongs to the issue |
| `listIssueFlows` | None | Current Jira issue key and ordered flow summaries |
| `getIssueFlow` | `{ id }` | One graph, its provenance and optional related original |
| `importIssueAnalysis` | `{ text }` | Updated summaries, first imported flow and count |
| `deleteIssueFlow` | `{ id }` | Updated summaries |
| `getCustomInstruction` | None | Saved text and revision, or an empty default |
| `saveCustomInstruction` | `{ text, revision }` | Committed text and new revision, with empty text for reset |

The workspace and account preference operations return either `{ ok: true, value }` or `{ ok: false, message }`. The manifest requires `read:jira-work` for Jira reads and `storage:app` for the Custom Entity Store. [Data Storage](DATA_STORAGE.md) describes transaction behavior and ownership.

Copy and Package use the same frontend inspection builder and the saved preference loaded from Forge. Attachment access remains limited by Jira permissions.

## Target contracts

Extend the typed Bridge contract in `src/definitions.ts` and the shared workspace types in `shared/workspace.ts`. The following describes operation shapes. Resolver names can be chosen when the app is updated.

| Operation | Request | Success value |
|---|---|---|
| List issue investigations | No payload | Current issue key and ordered summaries with saved ID, display name and record kind |
| Read investigation | Saved ID | Full normalized record discriminated as a report or legacy flow |
| Import investigation | JSON text | Updated summaries, first stored record and added count |
| Remove investigation | Saved ID | Updated summaries |
| Export report | Saved ID | Validated portable JSON and suggested filename |

Keep a typed success or actionable failure result. Resolve every ID under the trusted Forge site and stable issue scope and check Jira visibility as the current user before accessing issue data, including exports. The UI supplies only the operation inputs shown here. Keep the current Jira context and attachment methods and the account preference contract where compatible. See [Import and Export Pipeline](IMPORT_PIPELINE.md) for validation order, export scope and compatibility.
