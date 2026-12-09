# FlowLens — Investigation Schema

**Authority:** Level 3 — Feature Specification  
**Parent:** [Features Overview](FEATURES_OVERVIEW.md)

This is the conceptual contract for the target versioned JSON report. An investigation includes Jira issue association, a descriptive name and summary, optional repository and revision provenance, nodes and their relationships. Each node has a unique report-local ID, a meaningful title and a category. A report has at least one primary node.

## Nodes

| Category | Meaning and content |
|---|---|
| **Primary** | A target output or behavior the developer needs to understand. Capture the expected and observed behavior where known, the responsible implementation across one or more files or components, and relevant findings or gaps. |
| **Influencing** | An implementation component that directly or indirectly affects one or more targets. Describe its responsibility, implementation location where known, execution scenarios or conditions, and the effect on each connected target. Components may include code, configuration, state, data and external interactions. |
| **Knowledge** | Technical knowledge that helps explain or evaluate one or more targets. Describe the relevant specification, mechanism, limitation or consideration and cite authoritative sources where available. Record version or applicability caveats when material. |

Allow readable detail blocks and structured references so authors can provide evidence appropriate to each node. Code evidence can include exact excerpts, paths, symbols and original line ranges. Knowledge evidence can include links, document titles and relevant version or section information. Mark omitted code and keep excerpts distinguishable from summaries.

## Relationships

| Relationship | Endpoints | Meaning |
|---|---|---|
| Implementation influence | Influencing → Primary | Explains how a component affects the target output. |
| Knowledge relevance | Knowledge → Primary | Explains how the knowledge helps understand or evaluate the target. |
| Implementation relationship | Influencing → Influencing | Records a meaningful interaction or dependency such as a call, a shared state access or a data handoff. Describe direction when the evidence establishes it. |
| Related knowledge | Influencing ↔ Knowledge | Optional soft link to applicable knowledge. It carries no execution or dependency semantics. |

Every influencing and knowledge node connects directly to at least one relevant primary node through its own relationship type. A shared node may connect to multiple targets under the same ID. Include a short explanation wherever the relationship would otherwise be ambiguous. An optional trace may describe execution order within a scenario. A universal sequence and diagram coordinates are unnecessary.

## Findings and impact

Attach findings and uncertainties to the relevant nodes where possible. Preserve evidence, its provenance and what still needs verification. Distinguish evidence-supported observations from interpretations and hypotheses. A confirmed code mismatch establishes the mismatch itself. Production causality requires separate evidence.

Optional change-impact entries may identify affected nodes, relationships, potential consequences, supporting reasons and checks. Include preliminary diagnostics or suggested changes when useful. The report remains valid without a diagnosis or recommendation.

[Schema and Validation](../implementation/JSON_SCHEMA_VALIDATION.md) covers legacy v1/v2 support and the technical design for a successor contract.
