# Investigation Import and Export Pipeline

**Authority:** Level 5 — Implementation Specification  
**Parent:** [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md)  
**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

## Current implementation

1. The user selects an analysis with **Import JSON**. The browser checks the file and serialized request size and sends the JSON text to the resolver.
2. The resolver reads the stable issue ID and user identity from Forge context, checks Jira access as the current user, and obtains the current Jira issue key.
3. Shared validation checks the schema version, shape, current issue key, and graph references. The adapter translates v1 and v2 into the same viewer contract.
4. The storage service reads the issue directory, assigns stable UUIDs and unique display names, and commits the new directory and graphs in one transaction.
5. The panel updates the flow list and opens the first new flow after confirmation. Later panel openings load the saved directory automatically.

Each successful import adds independent flows. If a name already exists, the resolver adds the first available suffix starting at `(0)`. IDs within an imported file are retained for graph references. A suggestion that references another flow in the same file also receives the corresponding saved UUID.

Validation errors leave saved flows intact and identify the affected field or relationship. If a write result cannot be confirmed, reload the saved list before retrying. The standalone preview also accepts analysis JSON for graph testing and discards those edits when reloaded.

See [Data Storage](DATA_STORAGE.md) for limits and concurrency.

## Target import

| Existing step | Required change |
|---|---|
| `useWorkspace.ts`, `importFile` | Keep file selection, size checks for the file and serialized `{ text }`, mutation locking, error feedback and reload handling. Feed the returned summary list and first saved record into the existing selection path once the resolver confirms the import. |
| `src/index.ts`, `importIssueAnalysis` and `src/workspace_resolver.ts`, `workspaceResolver.import` | Retain the Bridge request with JSON text only. Derive Jira issue scope and current issue key from trusted Forge context and an authorized Jira read. Continue through the existing success or actionable error result. |
| `src/investigation_storage.ts`, `investigationStorage.import` | Keep the server-side request limit and invoke `parseInspection(text, scope.issueKey)` before planning any writes. Prepare a whole successor report for persistence with one saved identity and its report-local references intact. Keep the current v1/v2 flow-per-record path and its batch limit. |
| `src/investigation_storage.ts`, directory and record writes | Allocate the unique display name against the current directory under the same revision-checked transaction. Keep full-report and directory size checks, retry only known revision conflicts, and commit the directory and record together. |
| `shared/workspace.ts`, `src/definitions.ts` and `useWorkspace.ts` | Extend the saved record and summary payloads so the panel can identify the record format, retrieve and remove by stable ID, and render accepted report data. Retain issue association, returned summaries, first saved record, and added count semantics. The standalone preview should continue to accept legacy fixtures and exercise new reports through the same validation contract. |

Preserve additive imports and the first free `(0)`-style name suffix, including repeat imports. A failed validation or rejected transaction must leave previous investigations available and create no partial item. If the server may have written the data and the result is unknown, prompt the developer to reload the saved list before retrying.

### Decisions for review

- **Stored compatibility.** Keep previously saved records readable and preserve their IDs, evidence and links. Evaluate recognizing the existing record shape and normalizing it at read time, or explicitly tagging new records while retaining the current decoder for existing rows. A stored-data migration requires a separate decision.
- **Bridge naming.** Extend the existing typed methods or introduce investigation-named operations for the same scoped interactions. Confirm the choice with the frontend and resolver changes together. See [Forge API Contracts](FORGE_API_CONTRACTS.md) for operation shapes.

### Acceptance checks

- Import a report with multiple targets and shared nodes, reload it from the same Jira issue, and verify its full graph. Select and remove it through the existing controls. Other records stay available.
- Reimport the same name to verify additive saves and suffixes. Verify the existing v1/v2 import, retrieval and removal behavior, including saved proposal associations where present.
- Exercise invalid, unauthorized, oversized and concurrent requests. Verify that a rejected import leaves no partial record and that an unconfirmed write offers the existing reload path.

## Target saved report export

The UI requests an authorized saved record by stable ID. Resolve it within the current issue, then serialize the report using its supported portable schema. Keep report-local node IDs, relationships, provenance, evidence and uncertainties. Supply the current authorized issue key in the output so a report remains re-importable to the same issue after a Jira key change. Keep internal UUIDs, revisions and storage keys out of the payload.

Validate the serialized document before offering it for download. Surface read, validation or serialization errors through the same operation feedback used for import. Verify round trips for multiple targets and shared nodes. Preserve existing legacy data and relationships when adding legacy export. Cross-record v1/v2 proposal references require a defined legacy export scope before enabling that option.
