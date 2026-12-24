# Investigation Import and Export Pipeline

**Authority:** Level 5 — Implementation Specification  
**Parent:** [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md)  
**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

## Explorer import

1. Use **Import Report** to select a file. Validate it before opening the confirmation with an editable name prefilled from the JSON. Require a nonblank, trimmed name; show the expected unique name when it already exists. Read any strategy ID from the report itself.
2. Serialize the report with only the chosen name substituted and preflight the serialized request with that report text. Retain raw-file preflight, mutation lock, trusted Jira scope, and full version 3 validation.
3. Assign the saved ID and import timestamp in the storage path. Preserve the existing unique-name suffix rule and report-local IDs and links. Write report and sidebar metadata together under the existing directory guard.
4. Return the updated list and saved detail after commit. Add the new ID to the Explorer selection. Reload the directory on later visits and fetch selected records on demand.
5. Keep the existing compatibility handling, error feedback, and reload-before-retry flow for unconfirmed writes. An import retry after an uncertain result begins by checking the saved list.

The preview uses the same parser and name allocation. Extend it to exercise metadata and multi-selection in memory.

## Acceptance criteria

- An edited name is saved in the report and directory without changing strategy attribution or node data. Two valid imports create two saved IDs with their own attribution and timestamp, even if their contents match.
- An invalid report, issue mismatch, invalid strategy ID, or oversized request creates no partial directory entry or report. Existing data and selection remain available.
- Confirmed imports open alongside the other selected reports. An unconfirmed result prompts a reload before retry.
- A report that has no strategy ID or whose strategy is absent from the user's library can still be imported.
- The parser continues to accept the same version 3 JSON. See [Schema and Validation](JSON_SCHEMA_VALIDATION.md), [Data Storage](DATA_STORAGE.md), and [Forge API Contracts](FORGE_API_CONTRACTS.md).

## Saved report Markdown copy

Fetch the latest authorized saved investigation by ID through the existing `getIssueFlow` resolver, independent of report selection. Serialize in the client to Markdown clipboard text using the current issue key, report name and strategy attribution, repository/revision, import timestamp, summary, node descriptions and category-specific details, ordered statements and developer assessments and comments, literal code fences, sources, references, impacts, diagnostics and open questions. List each node once with its local ID and name; represent relationships using named endpoints and their IDs so shared nodes are not duplicated. Exclude storage revision tokens, private strategy instructions, and unsaved drafts. The copied text is a human-readable report for people and AI, not an importable report JSON. Use the deferred clipboard write and provide selectable Markdown text when clipboard access is denied. Surface retrieval errors through workspace feedback. **Export prompt with attachments** is the separate AI-input delivery action described in [Investigation Context Builder](INVESTIGATION_CONTEXT_BUILDER.md).

## Import revision

From an existing report, select the refinement JSON file (not a new report). Confirm replacement of the current revision, then send the file and current revision to the resolver. Compare the returned base revision token, validate the full v3 report and preserve the original issue and strategy ID. Keep the saved display name, archive the prior snapshot, discard assessments on changed targets and update the selected investigation in place. Stale, malformed or oversized responses do not replace the report. Regular v2 imports are migrated to v3; new investigation prompts generate only v3.
