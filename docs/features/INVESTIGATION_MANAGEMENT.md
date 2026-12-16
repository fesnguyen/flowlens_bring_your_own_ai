# FlowLens — Investigation Management

**Authority:** Level 3 — Feature Specification  
**Parent:** [Features Overview](FEATURES_OVERVIEW.md)

Each imported JSON report becomes an independent saved investigation associated with the current Jira issue.

## Saved investigation sidebar

List saved investigations by their stable saved IDs. Each row shows the strategy attribution label, import date and time, a selection checkbox, and applicable management actions. For example, two imports can appear as **Quick understanding research — Dec 10, 09:30** and **Quick understanding research — Dec 10, 14:20**. Long attribution labels may be shortened visually with the full label still accessible. Preserve the report name in the investigation header.

Multiple rows can be selected or deselected independently. The center shows the selected reports as separate [Investigation Explorer](INVESTIGATION_VISUALIZATION.md) sections. A newly confirmed import opens for reading while other selected investigations stay available.

## Strategy attribution

Store strategy association as application metadata outside the v2 report. An import can identify the strategy used or proceed with unknown attribution. Attribution is a user-supplied record of the strategy used, since the investigation runs in an external AI. Existing and independently produced reports remain available to the Explorer and Strategy Builder when the strategy is unknown.

The Strategy Builder can use the original strategy when FlowLens has retained it and the requesting user is authorized to access it. Changes to a strategy leave saved reports intact. See the [proposed design for historical strategy context](../implementation/DATA_STORAGE.md#proposed-historical-strategy-context).

## Report lifecycle

| Operation | Requirement |
|---|---|
| **Import** | Add one independent record per developer-selected JSON report. Keep existing records and issue-local report naming, including the first free suffix starting at `(0)` when names repeat. Assign a saved ID, import date and time, and strategy attribution as application-managed data. |
| **Validate** | Check the supported version, shape, issue association on import, references, and size limits. Give actionable errors and leave saved data intact on rejection. |
| **Persist and retrieve** | Store reports in Forge under the stable Jira issue identity. Load the directory on open and fetch selected reports on demand. Check Jira visibility for every operation and preserve site and issue isolation. Existing records remain accessible when new metadata is absent. |
| **Remove** | Confirm removal of one investigation. Apply the change after storage confirmation. Keep other reports and their selections. |
| **Edit** | Apply validated card text changes to the one authoritative saved report. Preserve the saved ID, node IDs, node categories, and relationship integrity. A canceled edit discards its draft. A stale or failed save leaves the saved report available and preserves the draft for recovery. |
| **Export** | Planned. Download an authorized saved report as importable JSON with issue context, provenance, evidence, uncertainty, relationships, and report-local IDs. |

Card drafts are transient. The persistence model holds one report per saved investigation, plus application metadata and an internal concurrency token. Manual Markdown emphasis is part of ordinary report text.

See the [report contract](../../shared/flowlens.schema.json), [Import Pipeline](../implementation/IMPORT_PIPELINE.md), [Data Storage](../implementation/DATA_STORAGE.md), and [Forge API Contracts](../implementation/FORGE_API_CONTRACTS.md).
