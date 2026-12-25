# FlowLens — Investigation Management

**Authority:** Level 3 — Feature Specification  
**Parent:** [Features Overview](FEATURES_OVERVIEW.md)

Each imported JSON report becomes an independent saved investigation associated with the current Jira issue.

## Saved investigation sidebar

List investigations by saved ID. Show each report name, strategy label, import time, selection checkbox, and applicable management actions. An available strategy and its attributed reports use the same color in the current workspace; unavailable strategies use a neutral label.

Multiple rows can be selected or deselected independently. The center shows the selected reports as separate [Investigation Explorer](INVESTIGATION_VISUALIZATION.md) sections. A newly confirmed import opens for reading while other selected investigations stay available.

## Strategy attribution

Read the optional `strategyId` from the version 3 report on import. Import proceeds without an attribution choice. Reports display the available strategy name, saved attribution name, or a matching historical strategy name when available. If none is available, show **Unknown strategy**. Missing strategies use an unavailable indicator. Earlier reports can show the saved preset label or **Unknown strategy**.

The Strategy Builder resolves the recorded ID against all released preset revisions and the requesting user's private library, including removed strategies. The original strategy ID and name stay consistent; a missing strategy has a neutral label. The selected report and current authorized Jira context are available when the strategy is missing. Strategy removal leaves the saved report and its ID intact, and the report remains editable. See [Data Storage](../implementation/DATA_STORAGE.md).

## Report lifecycle

| Operation | Requirement |
|---|---|
| **Import** | Use **Import Report** to select a JSON file, validate it, and confirm an editable report name prefilled from the file. Require a nonblank name and save one independent record per confirmed import. Keep existing records and issue-local report naming, including the first free suffix starting at `(0)` when names repeat. Assign a saved ID and import time, and index any strategy ID supplied in the report. |
| **Validate** | Check the supported version, shape, issue association on import, references, and size limits. Give actionable errors and leave saved data intact on rejection. |
| **Persist and retrieve** | Store reports in Forge under the stable Jira issue identity. Load the directory on open and fetch selected reports on demand. Check Jira visibility for every operation and preserve site and issue isolation. Existing records remain accessible when new metadata is absent. |
| **Remove** | Confirm removal of one investigation. Apply the change after storage confirmation. Keep other reports and their selections. |
| **Edit** | Apply validated report overview, node or nested card text changes or a bounded batch of distinct review decisions to the one authoritative saved report. Preserve the saved ID, node IDs, node categories, and relationship integrity. Renaming a report updates its saved directory entry and keeps names unique. Deleting an optional card, or saving it empty, removes the content after confirmation using the same revision-checked save. Discarding an edit discards its draft. A stale or failed save leaves the saved report available and preserves the draft for recovery. Reviews update locally immediately and synchronize in the background; pending decisions must be synchronized or explicitly discarded before exporting, editing, refining or deleting that report. |
| **Copy Markdown report** | Copy to clipboard the latest authorized saved report as readable Markdown, preserving descriptions, confirmed edits, developer review decisions, source locations, references, evidence, relationships, uncertainties, and report-local IDs. Unsaved drafts are excluded. Markdown is for people and AI, not JSON re-import. |

Card drafts are transient. The persistence model holds one report per saved investigation, plus application metadata and an internal concurrency token. Manual Markdown emphasis is part of ordinary report text. Action progress is part of the saved report, not a private preference or a separate record. The same authorized save and conflict rules apply.

See the [report contract](../../shared/flowlens.schema.json), [Import Pipeline](../implementation/IMPORT_PIPELINE.md), [Data Storage](../implementation/DATA_STORAGE.md), and [Forge API Contracts](../implementation/FORGE_API_CONTRACTS.md).
