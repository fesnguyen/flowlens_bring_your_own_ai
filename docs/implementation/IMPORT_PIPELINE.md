# Investigation Import and Export Pipeline

**Authority:** Level 5 — Implementation Specification  
**Parent:** [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md)  
**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

## Import

1. `useWorkspace.ts` reads the selected file and preflights both its raw size and the serialized `{ text }` request. It locks the current mutation and invokes `importIssueAnalysis`.
2. `workspaceResolver.import` uses trusted Forge context and an authorized Jira read to resolve the stable issue ID and current key.
3. `investigationStorage.import` checks request size and calls `parseInspection(text, scope.issueKey)`. It then assigns a saved ID and a unique display name and commits the complete report and updated issue directory in one revision-checked transaction. Report-local node IDs and links remain intact.
4. The UI receives `flows` and `saved`, updates its list after confirmation, and opens the returned saved investigation. Later visits reload the issue directory and fetch the selected report on demand.

Imports are additive. A duplicate name receives the first free suffix starting at `(0)`. A rejected import leaves saved data intact. An unconfirmed transport result offers a reload before retry. The preview uses the same JSON validation and name allocation and keeps its changes in memory.

See [Schema and Validation](JSON_SCHEMA_VALIDATION.md), [Data Storage](DATA_STORAGE.md), and [Forge API Contracts](FORGE_API_CONTRACTS.md).

## Planned saved report export

Fetch the authorized saved investigation by ID and serialize its report using the [same contract](../../shared/flowlens.schema.json). Supply the current authorized issue key so the download can be re-imported after an issue rename. Keep internal IDs and revision tokens out of the JSON. Validate the report before initiating download and surface failures through the workspace feedback path.
