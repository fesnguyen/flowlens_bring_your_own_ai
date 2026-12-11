# FlowLens — Investigation Explorer

**Authority:** Level 3 — Feature Specification  
**Parent:** [Features Overview](FEATURES_OVERVIEW.md)

The Investigation Explorer helps developers understand what determines each Jira outcome, verify the evidence, and refine the findings directly in the workspace.

## Hierarchy and navigation

- Show each selected investigation as a separate section with its name, summary, and any supplied diagnostics and remaining questions.
- Show every primary target as a blue card in its own section. Under it, group directly influencing nodes in orange and directly relevant technical knowledge nodes in purple. Use readable contrast and category labels alongside color.
- Derive groups from the report's `influence` and `knowledge` relationships. A shared node can appear under several targets in one investigation, with one identity and content record. Findings from separate investigations stay independently grouped.
- Allow developers to expand and collapse investigations, primary sections, and both kinds of group. Show node counts on collapsed groups. Allow individual card content to be minimized and maximized. Provide **Expand All** and **Collapse All** for the selected investigations.
- Use `implementation` and `relatedKnowledge` relationships for related-node navigation and technical references. Preserve descriptions and direction where relevant. Related knowledge communicates technical relevance. Relative-impact navigation follows the explicit impact references, including targets without a direct relationship. Keep any scenario-specific execution sequence inside the relevant card.

## Self-contained cards

Cards display applicable, available content inline. Common content includes title, description, evidence, warnings, uncertainties, and related references. Primary cards explain expected and observed behavior and where it is produced. Influencing cards explain responsibilities, execution scenarios, and effects on targets. Knowledge cards explain technical concepts, applicability, and supporting sources. Show relative impacts and their assessment status where supplied.

Keep exact evidence excerpts, source ranges, and omission markers readable. Distinguish evidence, hypotheses, and preliminary findings with clear labels. Read and follow references within the Explorer using its cards and sections.

## Edit a card

Each card provides **Edit**, **Save**, and **Cancel**. Developers can add, revise, or remove textual content within the existing report contract. Provide formatting controls for bold, italic, lists, inline code, and code blocks. Render supported Markdown safely. Saved findings and developer contributions share the same report content. Developers can manually emphasize important passages.

**Save** validates and persists the updated investigation. Every visible occurrence of a shared node reflects a confirmed save. **Cancel** discards the draft. Preserve the draft and explain the failure when a save is rejected.

See [Investigation Schema](INVESTIGATION_SCHEMA.md) for relationship semantics, [Investigation Management](INVESTIGATION_MANAGEMENT.md) for saved reports and edit ownership, and [UI Design](../implementation/UI_DESIGN.md) for layout and interactions.
