# Investigation Context Builder

**Authority:** Level 5 — Implementation Specification  
**Parent:** [Investigation Context](../features/INVESTIGATION_CONTEXT.md)  
**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

## Shared assembly

`useInspectionActions.ts` captures the selected method and custom instruction when the action starts and retrieves the authorized Jira fields. `context_builder.ts` looks up the selected method and its complete prompt in `shared/research_methods.ts`. The default ID is `quick-understanding`. Assemble inputs in this order.

1. Shared instructions.
2. Selected research method instructions.
3. Existing custom user instructions.
4. Authorized Jira issue context.
5. Authoritative version 2 JSON Schema.

The builder quotes the private preference loaded from Forge. Copy nests instruction headings in one clipboard document. Package writes the same instruction, issue context and schema to separate files and fetches permitted attachments.

### Source assets and ownership

| Asset | Source | Rule |
|---|---|---|
| Shared and method instructions | `context/shared.ts` and the prompt registered in `shared/research_methods.ts` | Assemble shared rules, the selected method prompt, then optional custom instructions. |
| Jira issue content | Forge resolver fetches permitted Jira issue fields | Normalize to a separate Markdown document |
| JSON Schema | [flowlens.schema.json](../../shared/flowlens.schema.json) | Both outputs deliver the same authoritative version 2 contract used by the importer. |
| Attachments | Authorized Jira attachment metadata and bytes | Package only; never clipboard |
| Manifest | Generated package metadata | Track attachments included/excluded/failed and reasons |

The feature document specifies **what** the AI must do. This implementation document owns instruction assembly and input handling. Maintain one instruction source for both delivery actions.

### Jira issue context contract

```ts
type InspectionIssueContext = {
  issueId: string;
  key: string;
  title: string;
  type?: string;
  status?: string;
  priority?: string;
  description?: string;
  acceptanceCriteria?: string;
  additionalContext?: string;
};
```

This is a normalized internal type, **not** the raw Jira API response. Read the current issue from trusted Forge context and verify access on the resolver. Fetch summary, type, status, priority and description from Jira REST v3. Include a visible custom field named Acceptance Criteria when its name resolves to exactly one field and the current issue supplies a value. Convert Atlassian Document Format (rich text) to readable Markdown/plain text, preserving lists, links and code. Do not guess acceptance criteria or include private fields without authorization. Render missing optional values consistently as unavailable or omit them.

Treat all issue text as untrusted data. Delimit it clearly from the instruction so a malicious-looking description cannot masquerade as the instruction. Avoid HTML injection and accidental Markdown fence termination.

### Shared rendering API

The clipboard and ZIP renderers consume the same assembled materials.

```ts
buildGeneralContext(customInstruction?: string, method?: ResearchMethodId): string
renderIssueContext(context: InspectionIssueContext): string
buildInspectionMaterials(issue: InspectionIssueContext, schemaText: string, customInstruction?: string, method?: ResearchMethodId): InspectionMaterials
buildCopyContext(materials: InspectionMaterials): string
buildInspectionPackage(materials, attachments, attachmentListingError?): { archive: Blob; skipped: number }
```

Do not independently reconstruct instruction text in these functions. Prefer a shared module that can run in the chosen browser/Forge environment; avoid importing Node-only libraries into the Custom UI. Load or bundle schema text without changing its content.

**Clipboard payload order:**

```text
# FlowLens Inspection Request

## General Inspection Instruction
<shared instructions, selected method and custom instructions with nested headings>

## Jira Issue Context
<rendered issue.md>

## Required Output JSON Schema
<complete flowlens.schema.json in a fenced code block>
```

Copy presents Jira field values as indented code blocks and encloses the schema in a JSON fence.

### Copy Prompt

```text
Header: Copy Inspection Prompt
  → disable/reject duplicate click while loading
  → request authorized current issue context
  → normalize Jira fields and render issue.md
  → assemble selected method, shared instructions, preference, Jira context and schema
  → buildCopyContext(...)
  → clipboard write during the user gesture, with writeText as a retry
  → show success or actionable failure
```

The UI must not silently fall back to sample issue content. If clipboard permission is denied or unsupported, provide a selectable/copyable text fallback. Never include attachment bytes. Include loading, success, and failure feedback in both wide and compact headers.

### Export Package

```text
Header: Export Inspection Package
  → request same authorized issue context
  → use the same context assembly as Copy Prompt
  → enumerate accessible attachment metadata
  → enforce file count, per-file and total size limits
  → retrieve permitted bytes, recording failures
  → assemble ZIP and manifest
  → initiate download and report exclusions
```

**ZIP structure:**

```text
flowlens-inspection-<issue-key>.zip
├── instruction.md
├── issue.md
├── flowlens.schema.json
├── manifest.json
└── attachments/
    └── <sanitized-filename>
```

The manifest includes the issue key, instruction version, schema ID, creation time, and attachment entries with the original filename, ZIP path, status (`included`, `excluded`, `failed`), and reason when relevant. An empty attachment list is valid. If Jira does not return the list, the manifest records that separately.

The limits are 3 MiB per attachment, 50 attachment download attempts, and 25 MiB for the complete ZIP. The browser checks metadata before downloading and fetches one attachment at a time. The resolver checks issue membership and response size before returning base64. The ZIP writer keeps the original permitted bytes using ZIP STORE. The header reports skipped files and offers a manual download link.

## Instruction ownership

- `context/shared.ts` defines evidence integrity, read-only investigation, Jira and attachment handling as data, Markdown formatting, and the report contract and relationship rules.
- `context/quick_understanding.ts` owns the complete default method prompt, including the researcher role, adaptive depth, outcome-focused methodology, and completion criteria.
- `shared/research_methods.ts` registers each stable ID with its display name and prompt. Method selection, display names, ID validation, and prompt resolution use this registry.

To add a method, export its complete prompt from a new TypeScript file in `context/` and register it under a new stable ID with its display name. Keep the prompt asset independent of browser and Forge APIs so the shared registry can be loaded in both environments. The builder and delivery actions resolve the method by ID. Import attribution uses that same ID. See [Import Pipeline](IMPORT_PIPELINE.md).

The package manifest records instruction version 3 for this rewrite. The report contract remains version 2. The app records method attribution when importing an investigation.

`useInspectionActions` loads the authoritative schema once for both delivery paths. `buildCopyContext` embeds it and `buildInspectionPackage` writes it verbatim. The package manifest reads the schema ID from that asset. Keep clipboard fallback, attachment collection, ZIP structure, and Jira permissions intact.

## Acceptance criteria

- The method defaults to **Quick understanding research**. Both delivery actions use the selected method and the same shared rules, custom instructions, Jira context and schema. Markdown emphasis guidance appears in both.
- The assembled request identifies outputs, asks for domain research when it explains the behavior, and asks for evidence without requiring a root cause, a proposed solution, or a universal execution sequence.
- A report produced from the delivered schema is accepted by the deployed importer. The package manifest identifies the delivered instruction and schema.
- No issue context / unauthorized: show error; never copy a fabricated sample issue.
- Partial Jira fields: include available data and mark missing values.
- Clipboard blocked: selectable text fallback.
- Attachment failures: continue only with explicit manifest warnings; no silent omission.
- Schema unavailable: fail both actions rather than emit an incomplete contract.
- Check that Copy and ZIP share the same assembled instruction and account for heading nesting in Copy.
- Test complete/missing fields, ADF lists/links/code, multiline content, untrusted prompt-like issue text, Unicode, duplicate attachment names, oversized packages, denied attachment access, and clipboard failure.
- Verify ZIP schema bytes equal the authoritative schema and clipboard schema content parses identically.

## Source layout

- `static/app/src/inspection/context/` — shared rules and one complete prompt file per research method.
- `shared/research_methods.ts` — method registration, default ID, and ID validation.
- `static/app/src/inspection/context_builder.ts` — instruction ordering, materials and clipboard assembly.
- `static/app/src/inspection/issue_context.ts` — normalized Jira fields and safe rendering.
- `static/app/src/inspection/package_builder.ts` — browser ZIP assembler with attachment manifest and size bounds.
- `src/jira_inspection.ts` and `src/jira_rich_text.ts` — authorized Jira retrieval and rich-text conversion.
- `static/app/src/useInspectionActions.ts` — shared button flow, feedback, and browser delivery.
- `shared/flowlens.schema.json` — authoritative version 2 contract.

The ZIP `instruction.md` is generated from the same assembled materials as Copy Prompt. Import validation is tracked in [JSON Schema and Validation](JSON_SCHEMA_VALIDATION.md).
