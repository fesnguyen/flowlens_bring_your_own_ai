# Investigation Context Builder

**Authority:** Level 5 — Implementation Specification  
**Parent:** [Investigation Context](../features/INVESTIGATION_CONTEXT.md)  
**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

## Shared assembly

Both delivery actions use one assembly of the versioned foundation, account preference, authorized Jira issue content and the version 2 JSON Schema. The package also fetches permitted attachments.

Copy and Package share one assembled instruction with the private preference loaded from Forge. The builder quotes custom text under the immutable foundation. Copy nests its headings for the clipboard document. Package preserves the assembled Markdown as a separate file. Issue fields and schema are separate inputs.

### Source assets and ownership

| Asset | Source | Rule |
|---|---|---|
| General instruction | Nine versioned TypeScript sections in `static/app/src/inspection/context/` | Assembled in a fixed order by `context_builder.ts`, followed by optional custom preferences |
| Jira issue content | Forge resolver fetches permitted Jira issue fields | Normalize to a separate Markdown document |
| JSON Schema | [flowlens.schema.json](../../shared/flowlens.schema.json) | Both outputs deliver the same authoritative version 2 contract used by the importer. |
| Attachments | Authorized Jira attachment metadata and bytes | Package only; never clipboard |
| Manifest | Generated package metadata | Track attachments included/excluded/failed and reasons |

The feature document specifies **what** the AI must do. This implementation document specifies **how** to assemble the instruction and inputs; do not maintain a second hand-written instruction inside React or resolver source.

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

The assembly functions use the same instruction and schema for both actions.

```ts
buildGeneralContext(customInstruction?: string): string
renderIssueContext(context: InspectionIssueContext): string
buildInspectionMaterials(issue: InspectionIssueContext, schemaText: string, customInstruction?: string): InspectionMaterials
buildCopyContext(materials: InspectionMaterials): string
buildInspectionPackage(materials, attachments, attachmentListingError?): { archive: Blob; skipped: number }
```

Do not independently reconstruct instruction text in these functions. Prefer a shared module that can run in the chosen browser/Forge environment; avoid importing Node-only libraries into the Custom UI. Load or bundle schema text without changing its content.

**Clipboard payload order:**

```text
# FlowLens Inspection Request

## General Inspection Instruction
<foundation and custom preferences with nested headings>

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
  → load shared instruction + schema
  → buildCopyContext(...)
  → clipboard write during the user gesture, with writeText as a retry
  → show success or actionable failure
```

The UI must not silently fall back to sample issue content. If clipboard permission is denied or unsupported, provide a selectable/copyable text fallback. Never include attachment bytes. Include loading, success, and failure feedback in both wide and compact headers.

### Export Package

```text
Header: Export Inspection Package
  → request same authorized issue context
  → load identical instruction + schema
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

## Researcher foundation

`buildGeneralContext` assembles the sections defined in `static/app/src/inspection/context/` and appends the quoted saved preference.

| Module | Responsibility |
|---|---|
| `role.ts` and `issue_analysis.ts` | Establish the Technical Investigation Researcher role and identify observed behavior, expected behavior, and target outputs. |
| `repository_investigation.ts` | Research domain knowledge, locate implementation, and trace execution within relevant scenarios. |
| `investigation_map.ts` and `ui_guidance.ts` | Organize research as primary, influencing, and knowledge nodes, with clear relationships and content blocks. |
| `evidence_rules.ts`, `problem_detection.ts`, and `recommendations.ts` | Preserve evidence and uncertainty, and describe preliminary diagnostics and change impacts where justified. |
| `output_rules.ts` | Deliver the report under the supplied schema and check node IDs, relationships, and references. |

`useInspectionActions` loads the authoritative schema once for both delivery paths. `buildCopyContext` embeds it and `buildInspectionPackage` writes it verbatim. The package manifest reads the schema ID from that asset. Keep clipboard fallback, attachment collection, ZIP structure, and Jira permissions intact.

## Verification

- The assembled request identifies outputs, requires relevant domain research, and asks for evidence without requiring a root cause, a proposed solution, or a universal execution sequence.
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

- `static/app/src/inspection/context/*.ts` — reusable, issue-independent investigation sections.
- `static/app/src/inspection/context_builder.ts` — instruction ordering, materials and clipboard assembly.
- `static/app/src/inspection/issue_context.ts` — normalized Jira fields and safe rendering.
- `static/app/src/inspection/package_builder.ts` — browser ZIP assembler with attachment manifest and size bounds.
- `src/jira_inspection.ts` and `src/jira_rich_text.ts` — authorized Jira retrieval and rich-text conversion.
- `static/app/src/useInspectionActions.ts` — shared button flow, feedback, and browser delivery.
- `shared/flowlens.schema.json` — authoritative version 2 contract.

The ZIP `instruction.md` is generated from the assembled sections; it is **not** a separate maintained source file. Import validation is tracked in [JSON Schema and Validation](JSON_SCHEMA_VALIDATION.md).
