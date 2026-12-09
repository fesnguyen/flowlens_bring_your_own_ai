# JSON Schema and Validation — Implementation Specification

**Authority:** Level 4 — Implementation Specification  
**Parent:** [Investigation Schema](../features/INVESTIGATION_SCHEMA.md)

## Current implementation

New inspection requests ship `shared/flowlens.schema.json` (v2). `shared/flowlens.v1.schema.json` preserves the original v1 contract. Each version has its own schema ID. The import validator supports the subset of Draft 2020-12 keywords used by the bundled schemas. The same v2 asset is bundled for validation and shipped verbatim in Copy and Package.

The panel bounds the file and serialized request at 450,000 bytes. The resolver checks the serialized import size again before parsing. `parseInspection` parses JSON, dispatches on its explicit version, validates the selected schema, and checks the Jira issue key obtained by the resolver from an authorized Jira read. It then verifies flow and node ID uniqueness, entry nodes, execution endpoints, conclusion evidence references, original-flow links, and v2 impact targets. When a v2 reference has an ending line, it needs a starting line at or before it.

An omitted optional field is accepted. Malformed optional content returns a focused error, such as `$.flows[0].nodes[2].content[0].text is required`. The complete analysis is rejected on an error and existing flows remain available. All content is rendered as inert text. Imported evidence still requires developer verification.

`toInspection` adapts validated files to the viewer. It wraps v2 content in its display model and converts v1 descriptions to subheaders while preserving numbered code, omission summaries, findings, source information, and existing graph identifiers. This is an in-memory adapter. It does not rewrite the original analysis file.

The resolver validates before opening any write transaction. See [Data Storage](DATA_STORAGE.md) for additional persistence limits.

## Target contract and validation

Define a new explicit contract version and schema ID. Keep the two existing schemas and existing version dispatch behavior. Define shared wire and normalized types alongside the schema and keep its field spelling and version identifier together in the eventual implementation.

| Data | Representation and validation |
|---|---|
| Report metadata | Validate issue reference, name, summary and optional provenance. Match the supplied issue key to the current authorized Jira issue on import. |
| Nodes | Use one list discriminated by primary, influencing or knowledge category. Validate unique IDs, at least one primary, category-specific details and optional evidence. Primary evidence can refer to multiple implementation locations. |
| Relationships | Resolve every endpoint by report-local ID. Validate the category pair allowed by each relationship type. Require at least one direct primary link for each influencing or knowledge node. Keep one instance of a shared node and reject duplicate relationships of the same type and endpoints. |
| Findings, impacts and traces | Validate referenced IDs, source ranges and permitted status values. Allow optional diagnostics, recommendations and scenario traces. Preserve evidence and caveats across normalization. |
| Size and errors | Reuse the request and record budgets in [Data Storage](DATA_STORAGE.md). Provide field or relationship paths on validation errors and reject the complete import before writing. |

Use the packaged schema for structural checks and the shared validator for issue association, references and graph semantics. Confirm validator support for any new schema keywords before publishing the contract. Use one normalized report model for persistence, visualization and export.

Keep v1/v2 imports and saved graphs on the current execution model with an explicit legacy discriminator at the read boundary. Preserve their identifiers, evidence, conclusions, impact targets and proposal links. Keep execution relationships as supplied. Existing data provides insufficient information for automatic classification into primary, influencing and knowledge nodes.

Verify shared nodes across multiple targets, reports without diagnoses, bad endpoint types, orphaned influencing or knowledge nodes, invalid impact references, unsupported versions and backward compatibility. Structural checks establish contract compliance. Developers verify the imported claims.
