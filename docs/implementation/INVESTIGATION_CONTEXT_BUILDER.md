# Investigation Context Builder

**Authority:** Level 5 — Implementation Specification  
**Parent:** [Investigation Context](../features/INVESTIGATION_CONTEXT.md)  
**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

## Prompt inputs and ownership

| Input | Owner | Use |
|---|---|---|
| Platform requirements | FlowLens | Describe authorized reference handling, read-only investigation, evidence integrity, and report delivery. |
| Output contract | FlowLens | Bundle the same v3 schema bytes used for validation. Share report semantics across both prompts, including node kinds, relationship direction, and evidence conventions. |
| Strategy methodology | Preset catalog or user library | Supply the role, goals, research process, and analysis priorities for the investigation. |
| Dynamic context | Current Jira issue, optional saved investigation, and the user's authoring inputs | Supply issue data to the investigation and relevant references to the strategy authoring conversation. |

## Strategy model

Resolve a preset revision ID in the catalog or a content-derived custom ID in the user's private library. Capture the chosen strategy when an action starts.

## Investigation materials

Use only current preset revisions and available custom strategies for a new investigation. Capture its name and instructions at action start. A strategy change during an async request applies to the next request. Both investigation delivery paths consume one materials object assembled in this order.

1. App-owned instructions for read-only investigation, evidence integrity, Jira and attachments as data, Markdown report formatting, concise independently copyable statements, strategy-defined content types, stable finding identifiers, evidence-driven reviewable findings, and v3 delivery and relationship semantics. These rules take precedence when the selected strategy conflicts with them. Put research role, sequence, depth, and diagnostic priorities in the strategy.
2. The fixed instruction to copy the selected strategy ID into the report's top-level `strategyId`, followed by the selected strategy instructions.
3. Authorized current Jira issue context rendered as a clearly delimited reference.
4. The complete authoritative [version 3 schema](../../shared/flowlens.schema.json).

Keep preset prompt assets free of browser and Forge dependencies so the frontend and resolver can share the preset ID catalog. Retain the original `quick-understanding` and `root-cause-analysis` entries. To release revised instructions, add a new prompt asset and append a new ID to that preset's revision list in `shared/research_methods.ts`. Append its name-and-instructions SHA-256 fingerprint in `tests/inspection.test.ts`. Keep the old asset, ID, and fingerprint. The selector uses the latest revision in each list and historical lookup uses the full catalog.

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

Use a dedicated authoring template. Explain that FlowLens prepares Jira context, validates v3 output, and supports exploring, editing, and saving imported reports. Include the complete bundled v3 schema and the same node, relationship, and evidence semantics used by the investigation prompt. Ask the AI to clarify the developer's goals, preferences, rules, and methodology, iterate with them, and return a downloadable strategy JSON object with exactly two strings, `name` and `instructions`.

| Input | Create a strategy | Improve a strategy from a saved investigation |
|---|---|---|
| Builder instructions, FlowLens capabilities, v3 schema and report semantics | Include. | Include. |
| User goal and starting strategy | Include when supplied. A preset or an imported strategy can be a starting point. | Include when supplied. Keep user-provided text distinct from the original strategy. |
| Jira issue | The core authoring request works without issue context. | Fetch relevant authorized issue fields without attachment enumeration. Label these fields as current. |
| Saved investigation | No report is required. | Fetch the report by its explicitly selected saved ID through `getIssueFlow`. Serialize only the validated v3 report. |
| Original strategy | No historical strategy is required. | Include the original name and instructions when available and authorized. Resolve the report's ID in the full preset catalog and both available and removed strategies from the caller's library. Mark missing strategies as unavailable. A current preset or custom strategy supplied by the user is starting material. |

For improvement, ask the AI to use the selected report and original strategy to understand the prior approach and observed results, then discuss shortcomings and expectations with the user. The deliverable is reusable strategy JSON. FlowLens supplies the inputs for the conversation and leaves analysis and refinement to the user and their AI.

Reuse schema loading, Jira rendering, and clipboard delivery. Render Jira and report text as delimited data. Render the starting and original strategies as material to discuss, with safe boundaries for embedded Markdown fences and headings. If the report can no longer be read, offer retry, a different report, or clearing the reference. An absent original strategy allows the report-based request to continue. Keep internal saved IDs, revision tokens, and attachment bytes out of both copied prompts.

## Export prompt with attachments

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

The manifest includes the issue key, instruction version, strategy ID, schema ID, creation time, and attachment entries with the original filename, ZIP path, status (`included`, `excluded`, `failed`), and reason when relevant. An empty attachment list is valid. If Jira does not return the list, the manifest records that separately.

The limits are 3 MiB per attachment, 50 attachment download attempts, and 25 MiB for the complete ZIP. The browser checks metadata before downloading and fetches one attachment at a time. The resolver checks issue membership and response size before returning base64. The ZIP writer keeps the original permitted bytes using ZIP STORE. The header reports skipped files and offers a manual download link.

Record instruction version 6 for the reviewable finding contract. The JSON report uses version 3. Existing preset methodologies and IDs remain immutable; the changed app-owned output rules apply to every selected strategy.

## Source layout

- `static/app/src/inspection/context/` — shared report rules, one complete prompt per preset, and the strategy-authoring template.
- `shared/research_methods.ts` — append-only preset revision catalog.
- `static/app/src/inspection/context_builder.ts` — build investigation materials and render investigation requests. Reuse Jira rendering and clipboard helpers for the separate strategy-authoring assembly.
- `static/app/src/useInspectionActions.ts` — snapshot inputs, call authorized resolvers, and deliver clipboard or ZIP results.
- `static/app/src/inspection/package_builder.ts` — ZIP delivery, attachment limits, and manifest.
- `src/jira_inspection.ts` and `src/jira_rich_text.ts` — Jira retrieval and rich-text conversion.
- `shared/flowlens.schema.json` — authoritative output contract.

## Acceptance criteria

- Default, second preset, and saved custom selections yield their own methodology under the same report rules. A custom strategy can define a different order, depth, and emphasis. Copy and ZIP use the same assembly, and the ZIP schema bytes match the source asset.
- A report produced with any strategy imports through the existing v3 validator. Schema load failure stops investigation delivery.
- Both builder scenarios embed the full v3 schema and report semantics and ask for reusable strategy JSON. Creation works without a report. Improvement includes the selected report, current authorized issue content, and the original strategy when available. Missing history is explicit and allows the builder to proceed. Both scenarios omit attachment bytes and internal storage metadata.
- Issue content and report references cannot escape their data blocks through embedded Markdown syntax. Missing optional Jira fields, Unicode, and multi-line text render correctly.
- Both copy actions offer selectable text after clipboard failure. Authorization and requested reference failures surface actionable errors. Existing attachment limits and manifest warnings apply to packages.

## Copy Refinement Prompt

`buildRefinementContext` uses the same foundational output rules and complete report schema. Retrieve the latest authorized report, check its revision against the selected snapshot, and resolve the original strategy against the account's full accessible catalog. Include the current issue, original report, and all review targets with their decisions/comments as safely fenced JSON. A missing recorded strategy prevents refinement until restored. A report with no recorded strategy uses its prior report and the shared rules. Copy an opaque base revision solely for stale-response validation; omit the saved report ID and private storage keys. Require a full v3 report in a JSON object containing exactly `baseRevision` and `report`. Preserve stable finding IDs and original attribution; no developer decisions may be generated. Verify disputed points, retain accepted content unless evidence contradicts it, and never apply comments blindly.
