# Investigation Import and Export Pipeline

**Authority:** Level 4 — Implementation Specification  
**Parent:** [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md)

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

Reuse the browser preflight, shared validator, trusted issue lookup, and atomic storage path. Dispatch on the schema version before normalization. For the successor format, persist the entire report as one saved map so its targets and shared nodes stay together. Allocate the saved UUID and unique display name within the revision-checked operation. Preserve report-local IDs, references and provenance. Continue the existing flow-per-record import for v1/v2.

Refresh the directory and open the returned record after commit. When delivery is ambiguous, reload the issue directory before retrying. See [Schema and Validation](JSON_SCHEMA_VALIDATION.md) for validation and [Forge API Contracts](FORGE_API_CONTRACTS.md) for the UI boundary.

## Target saved report export

The UI requests an authorized saved record by stable ID. Resolve it within the current issue, then serialize the report using its supported portable schema. Keep report-local node IDs, relationships, provenance, evidence and uncertainties. Supply the current authorized issue key in the output so a report remains re-importable to the same issue after a Jira key change. Keep internal UUIDs, revisions and storage keys out of the payload.

Validate the serialized document before offering it for download. Surface read, validation or serialization errors through the same operation feedback used for import. Verify round trips for multiple targets and shared nodes. Preserve existing legacy data and relationships when adding legacy export. Cross-record v1/v2 proposal references require a defined legacy export scope before enabling that option.
