# Investigation Context Builder

**Authority:** Level 5 — Implementation Specification  
**Parent:** [Investigation Context](../features/INVESTIGATION_CONTEXT.md)  
**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

## Current implementation

### Shared assembly

Both delivery actions use one assembly of the versioned foundation, account preference, authorized Jira issue content and v2 JSON Schema. The package also fetches permitted attachments.

Copy and Package share one assembled instruction with the private preference loaded from Forge. The builder quotes custom text under the immutable foundation. Copy nests its headings for the clipboard document. Package preserves the assembled Markdown as a separate file. Issue fields and schema are separate inputs.

### Source assets and ownership

| Asset | Source | Rule |
|---|---|---|
| General instruction | Nine versioned TypeScript sections in `static/app/src/inspection/context/` | Assembled in a fixed order by `context_builder.ts`, followed by optional custom preferences |
| Jira issue content | Forge resolver fetches permitted Jira issue fields | Normalize to a separate Markdown document |
| JSON Schema | Versioned `flowlens.schema.json` | Both outputs deliver v2. The importer validates against the schema for the version in the file. |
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

## Target implementation

### Instruction sections

Keep the ordered section list in `static/app/src/inspection/context_builder.ts`. `buildGeneralContext` assembles the foundation and appends the quoted saved preference. Apply the following changes in `static/app/src/inspection/context/`.

| Current module | Required change |
|---|---|
| `role.ts` | Assign the Technical Investigation Researcher role and make useful, verifiable investigation knowledge the goal. Keep repository access limits, evidence integrity, and the read-only investigation boundary. |
| `issue_analysis.ts` | Separate observed and expected behavior, identify one or more target outputs, and turn gaps into explicit questions. |
| `repository_investigation.ts` | Research relevant platform, framework, library, and API behavior with authoritative references and version caveats. Then locate the source responsible for each output and explain what influences it. Use calls, branches, retries, or asynchronous steps as evidence for particular scenarios. |
| `execution_flows.ts` | Replace the execution-flow section in the assembly with guidance on composing primary, influencing, and knowledge nodes and linking them to the outputs. Keep relevant execution tracing in `repository_investigation.ts`. Retire the current section's entry-point, execution graph, and suggestion-flow requirements for new reports. |
| `problem_detection.ts` | Compare implementation and domain findings with expected behavior. Capture warnings, counterevidence, uncertainties, and verification steps. A root-cause assessment is optional. |
| `recommendations.ts` | Describe optional change impacts with report-local node references and evidence. Keep recommendations optional and remove the suggestion-flow instruction for new reports. |
| `ui_guidance.ts` | Explain concise titles and category-specific details for the investigation map. Drop universal step numbering and execution-edge formatting rules from the report guidance. |
| `output_rules.ts` | Require a downloadable JSON report using the supplied schema. Replace the v2-specific version, entry-node, and conclusion instructions with self-checks for node categories, source references, and relationship endpoints. |
| `evidence_rules.ts` | Retain the existing rules for exact excerpts, source locations, and uncertainty. Direct domain-source citation guidance from the research section. |

### Copy and package wiring

In `useInspectionActions.ts`, keep `run` and its shared preparation path. Change the bundled schema supplied to `buildInspectionMaterials` when the importer accepts the successor contract. Deliver the new instruction sections and schema together. `buildCopyContext` still embeds the complete schema and `copyPrompt` still handles clipboard access and fallback. Package continues through `collectAttachments` and `buildInspectionPackage`. Update the package manifest's instruction version to identify the delivered foundation and continue reading the schema ID from the supplied asset.

Reuse `renderIssueContext`, the Jira issue and attachment resolvers, `InstructionSettings`, and the existing ZIP entries, limits, and download behavior. Keep the preference below the foundation and keep issue text and attachments identified as investigation data. See [Schema and Validation](JSON_SCHEMA_VALIDATION.md) for the output contract.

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

- `static/app/src/inspection/context/*.ts` — nine reusable, issue-independent investigation sections.
- `static/app/src/inspection/context_builder.ts` — ordered union, materials and clipboard assembly.
- `static/app/src/inspection/issue_context.ts` — normalized Jira fields and safe rendering.
- `static/app/src/inspection/package_builder.ts` — browser ZIP assembler with attachment manifest and size bounds.
- `src/jira_inspection.ts` and `src/jira_rich_text.ts` — authorized Jira retrieval and rich-text conversion.
- `static/app/src/useInspectionActions.ts` — shared button flow, feedback, and browser delivery.
- `shared/flowlens.schema.json` — bundled machine-readable v2 contract.

The ZIP `instruction.md` is generated from the assembled sections; it is **not** a separate maintained source file. Import validation is tracked in [JSON Schema and Validation](JSON_SCHEMA_VALIDATION.md).
