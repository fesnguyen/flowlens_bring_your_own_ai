# FlowLens — Investigation Explorer

**Authority:** Level 3 — Feature Specification  
**Parent:** [Features Overview](FEATURES_OVERVIEW.md)

The Investigation Explorer helps developers understand what determines each Jira outcome, verify the evidence, and refine the findings directly in the workspace.

## Hierarchy and navigation

- Show each selected investigation as a separate section with its name, summary, and any supplied diagnostics and remaining questions.
- Show every primary target as a blue card in its own section. Under it, group directly influencing nodes in orange and directly relevant technical knowledge nodes in purple. Use readable contrast and category labels alongside color.
- Derive groups from the report's `influence` and `knowledge` relationships. A shared node can appear under several targets in one investigation, with one identity and content record. Findings from separate investigations stay independently grouped.
- Allow developers to expand and collapse investigations, primary sections, and both kinds of group. Show node counts on collapsed groups. Allow individual card content to be minimized and maximized. Provide **Expand All** and **Collapse All** for the selected investigations.
- Let the saved-investigation sidebar and report workspace grow to their natural content height; use Jira’s issue-page scrolling rather than nested FlowLens scrollbars. Provide **Show diagrams / Hide diagrams** at the top right of the Explorer toolbar, sticky within the document when its viewport scrolls. Diagrams start hidden and appear together in a nonmodal, translucent, independently scrollable reference dialog at the top right of the Explorer (about 70% of its width, widening on narrow panels). The dialog overlays the report list without shifting its layout. Show one primary-centered diagram per target and its directly related influencing and knowledge nodes for each selected report. Show names only. Clicking a node closes the dialog, opens and focuses its corresponding card. Card expansion and diagram visibility are independent.
- Use `implementation` and `relatedKnowledge` relationships for related-node navigation and technical references. Preserve descriptions and direction where relevant. Related knowledge communicates technical relevance. Relative-impact navigation follows the explicit impact references, including targets without a direct relationship. Keep any scenario-specific execution sequence inside the relevant card.

## Compact workspace mode

Provide a top-header control to minimize and restore FlowLens. In minimized mode retain the complete top toolbar (logo, strategy selector, copy/export prompt, report import, strategy management, appearance and restore) above a compact read-only saved report list. Clicking a report restores the workspace and opens/focuses that report. Preserve selected reports, card expansion and any unsaved drafts while minimized. Hide the detailed Explorer and diagrams, not toolbar actions or their feedback and dialogs. The app grows naturally to fit every saved report without an internal report-list scrollbar; no report data or preferences are changed.

## Self-contained cards

Cards display a short what-and-why description below the title even when collapsed. Older reports without a description remain readable and can be edited to add one. Cards display applicable, available content inline. Common content includes title, description, evidence, warnings, uncertainties, and related references. Primary cards explain expected and observed behavior and where it is produced. Influencing cards explain responsibilities, execution scenarios, and effects on targets. Knowledge cards explain technical concepts, applicability, and supporting sources. Show relative impacts and their assessment status where supplied.

Each content block is a concise, readable statement with a copy control that copies its original text, including Markdown. Provide a selectable fallback if clipboard access fails. Render literal code in expandable evidence blocks. Keep exact evidence excerpts, source ranges, and omission markers readable. Distinguish evidence, hypotheses, and preliminary findings with clear labels. Read and follow references within the Explorer using its cards and sections.

## Action checklist

Show a grouped, color-coded review progress bar and compact markers for each unique review unit. Hover/focus reveals the target summary, status and comment; clicking navigates to the target. Put a split review button in each reviewable card header: unreviewed findings offer one-click Accept in a neutral color; reviewed findings display their current decision with a bold, high-contrast green, amber or red treatment. The down arrow opens an anchored comment dialog. Accept, Question and Reject follow the comment and immediately apply the decision and close the dialog; Reset to unreviewed clears the assessment and Discard closes without changing it. Update the status and progress instantly; sync review decisions in bounded background batches. Show a temporary updating icon beside the affected card’s decision only while it is pending, with no idle space inside the button. Keep the header action column stable to avoid title reflow; never move focus or scroll on quick acceptance. Surface failures in the same slot and via report-level recovery controls with Retry and Discard pending, and protect against conflicting writes. Count reviewed targets, not accepted targets or completed tasks.

## Edit a card

Report overviews, node cards and nested information cards share adjacent Copy and Edit icon buttons. Copy produces a readable Markdown excerpt; Edit turns that card’s title, description and content fields into inline editable fields in the existing layout, with **Save** / **Discard** actions. Nested cards can be edited independently. Only one card per report is edited at a time. A small warning dialog confirms discarding dirty edits or destructive actions. Developers can add, revise, or remove statements, with a strategy-defined category for each new statement. Existing block types and evidence metadata remain attached to retained blocks. Provide formatting controls for bold, italic, lists, inline code, and code blocks. Render supported Markdown safely. Saved findings and developer contributions share the same report content. Developers can manually emphasize important passages.

**Save** validates and persists the updated investigation. Every visible occurrence of a shared node reflects a confirmed save. **Discard** discards the draft. Preserve the draft and explain the failure when a save is rejected.

See [Investigation Schema](INVESTIGATION_SCHEMA.md) for relationship semantics, [Investigation Management](INVESTIGATION_MANAGEMENT.md) for saved reports and edit ownership, and [UI Design](../implementation/UI_DESIGN.md) for layout and interactions.

Removable content cards expose Delete beside Edit in read mode. Confirm deletion using the themed warning dialog. Saving an empty removable card invokes the same deletion, including a statement whose content is cleared even if its title remains. Required report and node identities remain nonblank; deleting a relationship description does not delete its link.
