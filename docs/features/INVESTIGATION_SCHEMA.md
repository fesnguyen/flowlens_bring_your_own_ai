# FlowLens — Investigation Schema

**Authority:** Level 3 — Feature Specification  
**Parent:** [Features Overview](FEATURES_OVERVIEW.md)

The version 2 [JSON Schema](../../shared/flowlens.schema.json) is the authoritative field contract. Each file describes one investigation and all its targets. Supported Markdown is ordinary string data in the existing textual fields. A report may include a top-level `strategyId` copied from the investigation prompt. The import timestamp, saved ID, and storage revision belong to the application record.

## Report fields

| Field | Requirement |
|---|---|
| `version` | Required, integer value `2`. |
| `issue` | Required object with Jira issue `key`. |
| `investigation` | Required object with `name` and `summary`. `repository` and `revision` are optional. |
| `nodes` | Required array with at least one primary target. Each node requires a unique report-local `id`, `title`, and `kind`. |
| `relationships` | Required array. It may be empty for a report with only primary nodes. |
| `diagnostics` | Optional array of preliminary findings. Each item requires `summary` and may provide `status`, `nodeIds`, and `evidence`. |
| `remainingQuestions` | Optional array of questions or verification gaps. |

## Node fields

Every newly generated primary, influencing, and knowledge node includes a concise `subheader` explaining what it is and why it matters to the investigated outcome. It remains optional in validation so stored and older version 2 reports remain readable. Each category can include ordered `content` blocks. The required report and node identity, node kinds, references and relationship semantics form the strict foundation. The strategy chooses the content categories and ordering rather than a fixed template of specialized sections. A block requires a free-form `type` string and `text`, with optional `title`, AI-assessment `status`, and `source`. Use one concise, independently useful statement per block; retain exact code excerpts and evidence when necessary. Unknown statement categories render as readable prose, not arbitrary JSON fields.

Reserved types:

| Type | Meaning |
|---|---|
| `action` | A concrete suggested developer action. Nonblank text is required. Optional `actionStatus` is `pending`, `done`, or `rejected`; omitted means pending. Newly generated suggestions must be pending. Developer progress is separate from the AI-assessment `status` field. |
| `code` | A verbatim excerpt, displayed literally rather than rendered as Markdown prose. |
| Any other type | A strategy-defined information statement (e.g. finding, warning, verification question). Cannot contain `actionStatus`. |

Example:

```json
[
  {"type":"finding","text":"Both request modes use the same validation service."},
  {"type":"action","text":"Verify both modes reject empty input.","actionStatus":"pending"}
]
```

Category-specific text fields below remain optional and valid for existing reports. Prefer flexible blocks for new report prose and avoid duplicating text between fields and blocks.

| `kind` | Responsibility | Additional optional fields |
|---|---|---|
| `primary` | Target outcome or behavior and its responsible implementation. | `expectedBehavior`, `observedBehavior`, `sources`, `impacts` |
| `influencing` | Implementation component and its effect on a target. | `responsibility`, `executionScenarios`, `sources`, `impacts` |
| `knowledge` | Relevant specification, mechanism, constraint, or consideration. | `references` |

`sources` contains implementation locations. A source requires `file` and may provide `symbol`, `startLine`, and `endLine`. A knowledge reference requires `title` and an HTTP(S) `url`, with optional `context` for version or applicability. An impact requires `nodeId`, `relationship`, `consequence`, and `reason`, with optional `verification`, `status`, and `evidence`. Diagnostic and impact status values are `hypothesis`, `supported`, and `uncertain`.

## Relationships

Each relationship requires `kind`, `source`, and `target` and may include a `description`. Explain the effect or relevance when the connection would otherwise be ambiguous.

| `kind` | `source` → `target` |
|---|---|
| `influence` | Influencing → Primary |
| `knowledge` | Knowledge → Primary |
| `implementation` | Influencing → Influencing |
| `relatedKnowledge` | Influencing → Knowledge, stored in this order for consistency. It describes technical relevance and has no execution semantics. |

Each influencing or knowledge node links directly to at least one primary node through its corresponding relationship type. Shared nodes use one ID across all their links. The investigation is complete when its findings are useful and verifiable, even with open questions and no root-cause assessment. See [Schema and Validation](../implementation/JSON_SCHEMA_VALIDATION.md).
