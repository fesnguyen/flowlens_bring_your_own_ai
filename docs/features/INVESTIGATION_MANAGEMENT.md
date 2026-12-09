# FlowLens — Investigation Management

**Authority:** Level 3 — Feature Specification  
**Parent:** [Features Overview](FEATURES_OVERVIEW.md)

Manage investigation reports as durable, selectable records within the Jira issue from which the investigation began. A report contains all its targets, including any nodes shared between them.

| Operation | Requirement |
|---|---|
| **Import** | Accept developer-selected JSON. Add a new independent saved record per imported report while preserving existing records. Keep display names unique per issue by using the first available suffix, beginning with `(0)`. Stable saved IDs are separate from display names and report-local IDs. |
| **Validate** | Check the supported version, structure, issue association, references and limits before writing. Give actionable errors. A rejected import leaves prior records available and creates no partial records. A successful import confirms the new records and opens a new one. |
| **Persist and retrieve** | Store records in Forge under the stable Jira issue identity. Load the issue's saved list on open and retrieve a selected record on demand. Enforce Jira visibility for every report operation. Keep data and permissions isolated by site and issue. |
| **Remove** | Confirm removal of an individual record and retain the remaining reports. Reflect the change after storage confirms it. |
| **Export** | Download an authorized saved report as importable JSON. Preserve issue context, provenance, evidence, uncertainty and graph relationships, including shared nodes. Use portable report-local IDs. This report export is planned. |

Preserve access to existing saved v1/v2 flows and continue to accept supported legacy inputs. The compatibility design is documented in [Schema and Validation](../implementation/JSON_SCHEMA_VALIDATION.md). [Import Pipeline](../implementation/IMPORT_PIPELINE.md), [Data Storage](../implementation/DATA_STORAGE.md) and [Forge API Contracts](../implementation/FORGE_API_CONTRACTS.md) describe the technical lifecycle.
