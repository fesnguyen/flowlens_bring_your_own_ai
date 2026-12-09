# JSON Schema and Validation

**Authority:** Level 5 — Implementation Specification  
**Parent:** [Investigation Schema](../features/INVESTIGATION_SCHEMA.md)  
**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

[flowlens.schema.json](../../shared/flowlens.schema.json) defines the output contract consumed by Copy Inspection Prompt, Export Inspection Package, and Import JSON. Its only accepted version is `2`. [Investigation Schema](../features/INVESTIGATION_SCHEMA.md) indexes the exact fields and their meanings. The JSON asset governs required fields, variant-specific fields, and allowed properties.

- `shared/inspection.ts` defines `Investigation`, its node variants, relationship types, and evidence shapes. Use the validated report directly for persistence and rendering.
- `shared/import_inspection.ts` parses JSON in `parseInspection` and applies `validateInspection` to both imports and stored reports. The existing structural validator implements the Draft 2020-12 keywords used by the bundled asset. Check keyword support whenever the schema changes.
- The import passes the authorized current Jira key into validation. A stored report is retrieved under the stable Jira issue ID, so reading it remains possible after the Jira key changes.

## Semantic validation

| Check | Rule |
|---|---|
| Identity | Require at least one primary node and unique report-local node IDs. |
| Relationships | Both endpoints must resolve to distinct nodes and match the category pair in the feature spec. Reject duplicate kind/source/target triples. Every influencing and knowledge node needs at least one direct `influence` or `knowledge` link respectively. |
| Source references | Line numbers start at 1. An `endLine` requires a `startLine` and cannot precede it. Apply the check to node source lists and individual blocks. |
| Cross-references | Every impact `nodeId` and diagnostic `nodeIds` entry must resolve within the same report. An impact does not require a visible graph link. |

Keep field paths in shape and reference errors. A validation error rejects the complete import before persistence. Validation checks the contract and relationships. Developers verify the findings against source and runtime evidence. See [Data Storage](DATA_STORAGE.md) for byte limits and incompatible stored records.
