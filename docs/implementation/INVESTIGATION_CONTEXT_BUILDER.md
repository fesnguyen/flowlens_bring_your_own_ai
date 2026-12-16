# Investigation Context Builder

**Authority:** Level 5 — Implementation Specification  
**Parent:** [Investigation Context](../features/INVESTIGATION_CONTEXT.md)  
**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

## Investigation materials

Resolve a preset from the shared registry or a custom strategy from the confirmed private library. Capture its name and instructions at action start. A strategy change during an async request applies to the next request. Both investigation delivery paths consume one materials object assembled in this order.

1. App-owned instructions for read-only investigation, evidence integrity, Jira and attachments as data, Markdown report formatting, and v2 delivery and relationship semantics. These rules take precedence when the selected strategy conflicts with them. Put research role, sequence, depth, and diagnostic priorities in the strategy.
2. The selected strategy's complete instructions. Use the name as a label and render the body as prompt instructions.
3. Authorized current Jira issue context rendered as a clearly delimited reference.
4. The complete authoritative [version 2 schema](../../shared/flowlens.schema.json).

Keep preset prompt assets free of browser and Forge dependencies so the frontend and resolver can share the preset ID catalog. Keep the existing `quick-understanding` ID and register `root-cause-analysis` as a second stable ID. Move methodology into the respective preset files. Custom strategies supply their own methodology.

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

## Copy Investigation Prompt

Build one Markdown payload from the investigation materials. Preserve rendered Jira data boundaries and embed the schema in a JSON fence. Use the existing clipboard delivery and selectable text fallback. Reject duplicate in-flight requests and surface authorization, Jira retrieval, schema load, and clipboard failures. In the Jira panel, a data-fetch failure produces an error with a retry path.

## Copy Strategy Builder Prompt

Use a dedicated strategy-authoring template that produces a suggested strategy name and an editable plain-text or Markdown strategy body. Ask the AI to use the issue and optional report as examples, address the developer's stated goal, and keep the resulting instructions reusable across issues. Briefly describe the shared version 2 report requirements so the strategy can rely on the contract supplied at investigation time. The template asks for strategy text as its deliverable and explains how to preserve the contract in a future investigation.

Read the following inputs when the developer confirms Copy.

| Input | Source and handling |
|---|---|
| Goal | Optional authored text from the builder dialog. Delimit it as the developer's request to the strategy builder. |
| Starting strategy | Blank, preset instructions, or the custom editor's current draft. Delimit it as material to revise. A draft remains local until saved. |
| Jira issue | Fetch the authorized fields through `getInspectionIssue` with attachment enumeration disabled. |
| Report reference | If explicitly selected, request the saved ID through `getIssueFlow`. Serialize only the validated report JSON returned for the current issue. Exclude saved ID, import metadata, and revision tokens. |

Reuse Jira rendering and clipboard delivery. Render the report and starting strategy in safely delimited reference blocks, with boundaries that handle embedded Markdown fences and headings. Instruct the external AI to treat Jira and report text as data. The browser assembles the prompt locally from the authorized inputs. If the requested report is unavailable, deleted, incompatible, or inaccessible, show the error and let the developer retry, pick another report, or clear the reference and copy again. A failed or stale response cannot populate a different issue or dialog.

## Export Package

Write the same assembled rules and strategy to `instruction.md`, the same rendered Jira context to `issue.md`, and the schema bytes to the package. Fetch attachments through the existing authorized enumeration and download flow. Record exclusions and partial failures in the manifest and keep the manual download fallback.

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

Record instruction version 4 for this assembly change. The JSON report uses version 2.

## Source layout

- `static/app/src/inspection/context/` — shared report rules, one complete prompt per preset, and the strategy-authoring template.
- `shared/research_methods.ts` — existing shared registry to evolve into the preset catalog.
- `static/app/src/inspection/context_builder.ts` — build investigation materials and render investigation requests. Reuse Jira rendering and clipboard helpers for the separate strategy-authoring assembly.
- `static/app/src/useInspectionActions.ts` — snapshot inputs, call authorized resolvers, and deliver clipboard or ZIP results.
- `static/app/src/inspection/package_builder.ts` — ZIP delivery, attachment limits, and manifest.
- `src/jira_inspection.ts` and `src/jira_rich_text.ts` — Jira retrieval and rich-text conversion.
- `shared/flowlens.schema.json` — authoritative output contract.

## Acceptance criteria

- Default, second preset, and saved custom selections yield their own methodology under the same report rules. A custom strategy can define a different order, depth, and emphasis. Copy and ZIP use the same assembly, and the ZIP schema bytes match the source asset.
- A report produced with any strategy imports through the existing v2 validator. Schema load failure stops investigation delivery.
- The builder works with neither optional reference, with a starting strategy, and with one explicitly selected report. The copied prompt asks for reusable strategy text. It excludes attachment bytes, the full report schema, and private storage metadata.
- Issue content and report references cannot escape their data blocks through embedded Markdown syntax. Missing optional Jira fields, Unicode, and multi-line text render correctly.
- Both copy actions offer selectable text after clipboard failure. Authorization and requested reference failures surface actionable errors. Existing attachment limits and manifest warnings apply to packages.
