# JSON Schema and Validation

**Authority:** Level 5 — Implementation Specification  
**Parent:** [Investigation Schema](../features/INVESTIGATION_SCHEMA.md)  
**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

[flowlens.schema.json](../../shared/flowlens.schema.json) defines the output contract consumed by Copy Investigation Prompt, Export prompt with attachments, and Import Report. Its only accepted version is `2`. [Investigation Schema](../features/INVESTIGATION_SCHEMA.md) indexes the exact fields and their meanings. The JSON asset governs required fields, variant-specific fields, and allowed properties.

- `shared/inspection.ts` defines `Investigation`, its node variants, relationship types, and evidence shapes. Use the validated report directly for persistence and rendering.
- `shared/import_inspection.ts` parses JSON in `parseInspection` and applies `validateInspection` to imports and stored reports. The Explorer also applies it to the full report after server-side application of permitted card edits. The existing structural validator implements the Draft 2020-12 keywords used by the bundled asset. The conditional `allOf` / `if` / `then` rules restrict action progress to action blocks and reject blank action text; the validator implements those keywords. Check keyword support whenever the schema changes.
- The import passes the authorized current Jira key into validation. A stored report is retrieved under the stable Jira issue ID, so reading and editing remain possible after the Jira key changes. On edit, preserve the stored report identity and use the authorized issue scope to locate the record.

## Semantic validation

| Check | Rule |
|---|---|
| Identity | Require at least one primary node and unique report-local node IDs. |
| Strategy ID | Optional top-level `strategyId`. The validator checks the identifier format. Library availability does not affect report validity. |
| Relationships | Both endpoints must resolve to distinct nodes and match the category pair in the feature spec. Reject duplicate kind/source/target triples. Every influencing and knowledge node needs at least one direct `influence` or `knowledge` link respectively. |
| Statement and action shape | Every block has type and text; the type is strategy-defined. An action may specify pending/done/rejected progress, otherwise it defaults to pending. Reject progress fields on other block types. |
| Source references | Line numbers start at 1. An `endLine` requires a `startLine` and cannot precede it. Apply the check to node source lists and individual blocks. |
| Cross-references | Every impact `nodeId` and diagnostic `nodeIds` entry must resolve within the same report. An impact can reference any existing report-local node, including one without a direct relationship. |

Keep field paths in shape and reference errors. A validation error rejects the complete import or edit before persistence. Treat supported Markdown as string content. Restrict edits to permitted card fields separately from schema validation. For an action transition, require one valid block index in the expected revision, type action, and an allowed status; do not permit simultaneous unrelated edits. Existing reports without progress remain valid. Apply safe rendering in the UI. Validation checks the contract and relationships. Developers verify the findings against source and runtime evidence. See [Data Storage](DATA_STORAGE.md) for byte limits and incompatible stored records.
