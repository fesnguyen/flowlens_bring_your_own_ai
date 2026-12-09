# JSON Schema and Validation — Implementation Specification

**Authority:** Level 5 — Implementation Specification  
**Parent:** [Investigation Schema](../features/INVESTIGATION_SCHEMA.md)  
**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

## Current implementation

New inspection requests ship `shared/flowlens.schema.json` (v2). `shared/flowlens.v1.schema.json` preserves the original v1 contract. Each version has its own schema ID. The import validator supports the subset of Draft 2020-12 keywords used by the bundled schemas. The same v2 asset is bundled for validation and shipped verbatim in Copy and Package.

The panel bounds the file and serialized request at 450,000 bytes. The resolver checks the serialized import size again before parsing. `parseInspection` parses JSON, dispatches on its explicit version, validates the selected schema, and checks the Jira issue key obtained by the resolver from an authorized Jira read. It then verifies flow and node ID uniqueness, entry nodes, execution endpoints, conclusion evidence references, original-flow links, and v2 impact targets. When a v2 reference has an ending line, it needs a starting line at or before it.

An omitted optional field is accepted. Malformed optional content returns a focused error, such as `$.flows[0].nodes[2].content[0].text is required`. The complete analysis is rejected on an error and existing flows remain available. All content is rendered as inert text. Imported evidence still requires developer verification.

`toInspection` adapts validated files to the viewer. It wraps v2 content in its display model and converts v1 descriptions to subheaders while preserving numbered code, omission summaries, findings, source information, and existing graph identifiers. This is an in-memory adapter. It does not rewrite the original analysis file.

The resolver validates before opening any write transaction. See [Data Storage](DATA_STORAGE.md) for additional persistence limits.

## Target contract and validation

| Existing component | Required change |
|---|---|
| `shared/flowlens.schema.json` and `shared/flowlens.v1.schema.json` | Keep the shipped v2 and v1 contracts available to version dispatch. Give the successor format an explicit version and schema ID. The importer and [context builder](INVESTIGATION_CONTEXT_BUILDER.md) must use the same successor schema asset. |
| `shared/inspection.ts` | Define shared types for the new report metadata, category-specific nodes, evidence and relationships. Keep `toInspection` and its existing normalization for v1/v2. Preserve report-local IDs, source ranges and evidence when preparing accepted reports for storage and display. |
| `shared/import_inspection.ts` | Extend `parseInspection` to dispatch by version before validating its shape and relationships. Reuse `validate` for structure and `checkSource` for line ranges wherever the same reference shape applies. Keep the existing path-specific errors and distinct unsupported-version failure. |

### Successor report checks

| Scope | Structure and semantic checks |
|---|---|
| Report | Validate Jira issue association, name and summary, and optional provenance. Compare the supplied issue key to the authorized Jira key passed into `parseInspection`. Require at least one primary node. |
| Nodes | Check unique report-local IDs, titles, and category-specific content according to [Investigation Schema](../features/INVESTIGATION_SCHEMA.md). Support one or more primary targets and multiple source references on a primary node. Validate provided references and optional content. Omitted optional observations or diagnostics are accepted. |
| Primary links | Resolve both endpoints against the report's node IDs. Implementation influence connects an influencing node to a primary node. Knowledge relevance connects a knowledge node to a primary node. Each influencing or knowledge node needs a direct primary link of the appropriate type. One shared node can link to several targets independently. |
| Secondary links | Validate implementation relationships between influencing nodes and optional related-knowledge links between influencing and knowledge nodes. Preserve direction where established and keep soft links distinct from dependency or execution relationships. |
| Evidence and analysis | Validate supplied source ranges, permitted statuses and referenced IDs. Retain evidence, warnings, uncertainty, preliminary findings and potential change impacts. Optional traces are scoped to their scenarios. The contract does not require universal step numbers, graph entry nodes, or a root-cause conclusion for a successor report. |

Perform shape checks with the bundled schema and cross-reference checks in the shared validation path. Confirm that the validator implements any schema keywords used by the successor asset before shipping it. Errors should identify the field or relationship and reject the complete import before a write.

### Decision for review

The successor version number, schema ID and asset naming are open. Options are to keep the existing v2 asset path and bundle a separately named successor asset, or promote the successor to the default asset path and retain a version-specific copy of v2 for import. Both require matching the delivered schema, version dispatch and package manifest. Neither option changes support for v1/v2 inputs.

### Acceptance checks

- Accept a report with multiple targets, multiple primary source references, shared influencing and knowledge nodes, and independently typed links. Also accept a minimal report that meets the feature contract without diagnostics.
- Reject duplicate node IDs, missing nodes, incompatible relationship endpoints, missing direct primary links, invalid ranges or impact references, wrong issue keys, and unsupported versions with actionable errors.
- Preserve existing v1/v2 graph relationships, identifiers, evidence, findings, impact targets, and proposal references. A v1/v2 execution graph does not supply sufficient evidence to infer the new node categories.
