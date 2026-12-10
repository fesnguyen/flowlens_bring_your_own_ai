# Forge API Contracts

**Authority:** Level 5 — Implementation Specification

**Parents:** [Investigation Context](../features/INVESTIGATION_CONTEXT.md), [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md)

**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

The Jira panel uses Forge Bridge and `ResolverDefinitions` in `src/definitions.ts`. The resolver derives the site, issue and account from trusted Forge context. Issue operations check Jira visibility as the current user. Preference operations use the signed-in account and site.

| Resolver | Payload | Success value |
|---|---|---|
| `getInspectionIssue` | `{ includeAttachments }` | Authorized issue fields and optional attachment metadata |
| `getInspectionAttachment` | `{ attachmentId }` | Permitted base64 bytes after verifying attachment membership |
| `listIssueFlows` | None | `{ issueKey, flows }`, where `flows` holds ordered investigation summaries with `id` and `name` |
| `getIssueFlow` | `{ id }` | Saved investigation `{ id, report }`, validated against the shared contract |
| `importIssueAnalysis` | `{ text }` | `{ flows, saved }` with the updated summaries and the one newly saved investigation |
| `deleteIssueFlow` | `{ id }` | Updated investigation summaries |
| `getCustomInstruction` | None | Saved text and revision, or the empty default |
| `saveCustomInstruction` | `{ text, revision }` | Saved text and new revision, with empty text for reset |

Workspace and preference calls return `{ ok: true, value }` or `{ ok: false, message }`. The payload names remain part of the Bridge contract. The UI uses investigation terminology. The manifest declares `read:jira-work` and `storage:app`. See [Data Storage](DATA_STORAGE.md) for limits and record handling.
