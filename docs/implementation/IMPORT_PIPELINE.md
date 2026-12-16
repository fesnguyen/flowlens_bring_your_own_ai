# Investigation Import and Export Pipeline

**Authority:** Level 5 — Implementation Specification  
**Parent:** [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md)  
**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

## Explorer import

1. Open an import confirmation after file selection. Suggest the current preset or the generic custom label and allow the developer to select a different preset, **Custom strategy**, or **Unknown**. Omit private strategy IDs and names. Attribution is application metadata.
2. Include that attribution value in the serialized request preflight alongside the report text. Retain raw-file preflight, mutation lock, trusted Jira scope, and full version 2 validation.
3. Assign the saved ID and import timestamp in the storage path. Preserve the existing unique-name suffix rule and report-local IDs and links. Write report and sidebar metadata together under the existing directory guard.
4. Return the updated list and saved detail after commit. Add the new ID to the Explorer selection. Reload the directory on later visits and fetch selected records on demand.
5. Keep the existing compatibility handling, error feedback, and reload-before-retry flow for unconfirmed writes. An import retry after an uncertain result begins by checking the saved list.

The preview uses the same parser and name allocation. Extend it to exercise metadata and multi-selection in memory.

## Proposed snapshot linking

Capture the selected strategy name and exact instructions when preparing investigation materials. Keep the most recent delivered investigation strategy for that issue in the current panel session. Offer it in import confirmation so the developer can explicitly confirm that the selected JSON was produced using those instructions. Capture the delivered text by value so edits made before import do not change it. Use the same candidate for clipboard and ZIP delivery. A selectable clipboard fallback can provide a candidate because the developer can copy those same materials manually.

Only send the snapshot after confirmation. The association records the developer's confirmation of what they used in their external AI. If the panel has no matching candidate or the developer declines, allow normal import with attribution and no snapshot. Current selection alone is insufficient evidence of the strategy used. The candidate expires when the panel closes. If the snapshot causes the request to exceed its existing size limit, let the developer clear the optional snapshot and import the same report. Use the proposed [storage and authorization rules](DATA_STORAGE.md#proposed-historical-strategy-context).

## Acceptance criteria

- Two valid imports create two saved IDs with their own attribution and timestamp, even if their contents match.
- An invalid report, issue mismatch, invalid attribution, or oversized request creates no partial directory entry or report. Existing data and selection remain available.
- Confirmed imports open alongside the other selected reports. An unconfirmed result prompts a reload before retry.
- If snapshots are approved, confirming a candidate stores the exact delivered strategy even after a library edit. An import can still succeed with missing history, and a failed import creates no snapshot.
- The parser continues to accept the same version 2 JSON. See [Schema and Validation](JSON_SCHEMA_VALIDATION.md), [Data Storage](DATA_STORAGE.md), and [Forge API Contracts](FORGE_API_CONTRACTS.md).

## Planned saved report export

Fetch the authorized saved investigation by ID and serialize only its validated report using the [version 2 contract](../../shared/flowlens.schema.json). Supply the current authorized issue key so the download can be re-imported after an issue rename. The download omits application metadata, including any strategy snapshot. Surface failures through workspace feedback. **Export Package** is the separate AI-input delivery action described in [Investigation Context Builder](INVESTIGATION_CONTEXT_BUILDER.md).
