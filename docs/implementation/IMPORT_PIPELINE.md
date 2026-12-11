# Investigation Import and Export Pipeline

**Authority:** Level 5 — Implementation Specification  
**Parent:** [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md)  
**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

## Current import

`useWorkspace.ts` preflights file size and serialized request size and locks the import mutation. `workspaceResolver.import` resolves trusted issue scope using an authorized Jira read. `investigationStorage.import` checks request size, calls `parseInspection(text, scope.issueKey)`, and assigns a stable saved ID and unique report name. It commits the report and updated issue directory in a revision-checked transaction. The panel opens the returned investigation after confirmation.

## Explorer import

1. Capture the research method for this import as an application input. Resolve it to a supported identifier. The exact control and how it attributes a report prepared outside the current panel session remain open.
2. Include that identifier in the serialized request preflight alongside the report text. Retain raw-file preflight, mutation lock, trusted Jira scope, and full version 2 validation.
3. Assign the saved ID and import timestamp in the storage path. Preserve the existing unique-name suffix rule and report-local IDs and links. Write report and sidebar metadata together under the existing directory guard.
4. Return the updated list and saved detail after commit. Add the new ID to the Explorer selection. Reload the directory on later visits and fetch selected records on demand.
5. Keep the existing compatibility handling, error feedback, and reload-before-retry flow for unconfirmed writes. An import retry after an uncertain result begins by checking the saved list.

The preview uses the same parser and name allocation. Extend it to exercise metadata and multi-selection in memory.

## Acceptance criteria

- Two valid imports create two saved IDs with their own method and timestamp, even if their contents match.
- An invalid report, issue mismatch, invalid method, or oversized request creates no partial directory entry or report. Existing data and selection remain available.
- Confirmed imports open alongside the other selected reports. An unconfirmed result prompts a reload before retry.
- The parser continues to accept the same version 2 JSON. See [Schema and Validation](JSON_SCHEMA_VALIDATION.md), [Data Storage](DATA_STORAGE.md), and [Forge API Contracts](FORGE_API_CONTRACTS.md).

## Planned saved report export

Fetch the authorized saved investigation by ID and serialize only its validated report using the [version 2 contract](../../shared/flowlens.schema.json). Supply the current authorized issue key so the download can be re-imported after an issue rename. Do not serialize the saved ID, method, import time, or concurrency token. Surface failures through workspace feedback. **Export Package** is the separate AI-input delivery action described in [Investigation Context Builder](INVESTIGATION_CONTEXT_BUILDER.md).
