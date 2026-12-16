# UI Design

**Authority:** Level 5 — Implementation Specification  

**Parents:** [Investigation Context](../features/INVESTIGATION_CONTEXT.md), [Investigation Explorer](../features/INVESTIGATION_VISUALIZATION.md), [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md)

**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

## Components

| Component | Responsibility |
|---|---|
| `App.tsx` | Jira actions, prompting strategy selection, import confirmation, saved investigations and workspace-wide expansion controls. |
| Strategy management | Preset browsing, private strategy CRUD, the draft editor, and strategy-builder input selection. Replace the single-instruction settings surface. |
| `useWorkspace.ts` | Forge Bridge and preview APIs, ordered directory, selected saved IDs, per-report loading and errors, and confirmed mutations. |
| `InvestigationExplorer.tsx` | Per-report hierarchy, expansion, shared card occurrences, and focus navigation. |
| `CardContent.tsx` | Inline evidence and source rendering, category-specific fields, related references and relative impacts. |
| `CardEditor.tsx` and `Markdown.tsx` | Textarea draft and formatting controls, literal code fields, and safe Markdown rendering. |
| `inspection/flow_collection.ts` | Relationship-derived sections and impacted IDs independent of adjacency. |

## Prompt and strategy controls

The controls below use the [proposed defaults and ownership model](IMPLEMENTATION_OVERVIEW.md#4-proposed-decisions-for-review).

Place the strategy selector beside **Copy Investigation Prompt** in the header and group preset and custom options. Keep both copy actions and **Export Package** reachable in wide and narrow layouts. Provide **Manage Strategies** to open the library and editor. Show the preset name and instructions in a read-only view with an action to copy them into a new custom draft. The custom editor has **Name**, **Instructions**, **Save**, **Cancel**, and a confirmed removal for a saved custom strategy.

Use confirmed library state for investigation actions. Keep unsaved edits local and ask before discarding dirty drafts. Preserve the last confirmed library and the draft when save fails. A stale library revision triggers refresh with the draft available for review. A library load failure shows a retry and leaves presets usable. After successful creation, select the new strategy. After deleting the active custom strategy or reloading a list that no longer contains it, select the default preset.

**Copy Strategy Builder Prompt** opens a dialog with an optional goal, an optional starting strategy, and a single optional reference report from the current issue directory. Open it from the header with a blank starting strategy or from the editor with the current draft prefilled. The developer can clear either reference. The report starts empty and is independent of Explorer selection. Identify reports by saved ID and show the report name and import time in the chooser. When a saved report is selected, indicate whether the original strategy is available. Allow the user to continue when it is unavailable. Preserve the editor draft when returning from the builder. Show copy status and make the assembled fallback text selectable. The editor accepts pasted name and instructions for manual review and saving.

In the import confirmation, show a preset, **Custom strategy**, or **Unknown** as the attribution choices. If snapshots are approved, offer explicit confirmation of the delivered strategy when a session candidate is available. Explain that the private copy stays with the investigation if the developer later removes the strategy from their library. Keep the import available without that confirmation. Private strategy names appear in their owner's selector and editor.

## Selection and grouping

Load the directory once per issue workspace and fetch each selected record on demand. Key state by saved ID and guard responses so a deselected or removed report cannot reappear because of a late fetch. A failed fetch affects only its section. After an import succeeds, add the returned report to the current selection. On confirmed removal, remove that ID from the selection and loaded state. Select the first report on initial load when available. Use a collapsible sidebar on narrow panels. Provide the full accessible strategy attribution label if the sidebar truncates it.

For each selected report, resolve nodes by report-local ID. Render primary sections in report order. The `influence` and `knowledge` relationships link group members to each primary target. Count distinct members within each group. A repeated card occurrence resolves to the same node by saved investigation ID and node ID. Give each occurrence a unique UI anchor within its primary section.

Render summary, diagnostics, and remaining questions when supplied. Apply distinct blue, orange, and purple treatments to primary, influencing, and knowledge categories. Use `implementation` and `relatedKnowledge` for inline references with relevant relationship descriptions. Use declared impacts for affected-node cues and navigation. Following a reference opens its target card and focuses it. Prefer an occurrence in the current primary section and fall back to the first matching section in report order.

## Expansion and card editing

Expand investigations, primary sections and groups initially. Detailed card bodies start collapsed. Track expansion independently at all four levels. Show counts on collapsed groups. **Expand All** and **Collapse All** apply to selected investigations. Use keyboard-operable controls with accessible expanded state.

Render available category fields directly in cards. Reuse source location display and content block ordering. Preserve code excerpts and source lines. Render prose with MarkdownIt with raw HTML and images disabled and link destinations limited to HTTP(S) or mailto. Inline labels omit links. Keep source identifiers and verbatim evidence code literal.

Each investigation can have a single open card editor. The draft supports the title, subheader, expected and observed behavior, responsibility, execution scenarios, and content block titles/text as applicable. New blocks are notes. Existing block type, status, and source metadata stay attached to retained blocks. Formatting controls act on textarea selections.

Ask before discarding dirty drafts through Cancel, another edit in the same report, deselection, removal, or a workspace reload. Expanding and collapsing preserves mounted drafts. Validation failures preserve the draft. After a stale or uncertain save, reload the record and compare the saved node with the draft's starting node. If it matches, the edit can be retried with the latest revision. If it has changed, retain the draft for copying and require reopening from the latest card before saving.

## Acceptance criteria

- The strategy selector, editor, and both copy actions are keyboard-accessible in narrow and wide Jira panels. An editor draft affects strategy authoring while investigations continue to use the confirmed strategy.
- Create, edit, and remove a custom strategy and verify the result after reload and on another issue on the same site. A different account has its own library. Failed mutations preserve the confirmed state and draft.
- Choosing multiple Explorer reports does not prefill the Strategy Builder reference. Selecting one in the builder includes that report only.

- Selecting multiple imports displays separate reports even when their local node IDs or names match. Import, removal, late responses, and individual load failures affect the relevant report only.
- Reports with several primary targets show correct group counts and shared references. An edit to a shared node appears in every occurrence after confirmation.
- All expansion controls work in wide and narrow panels. Related and impacted cards are reachable by keyboard, including impact targets without a direct link.
- Cards show only applicable fields. Code evidence stays readable. Bold, italic, lists, inline code, and code blocks render safely. Cancel restores the saved view and a failed save preserves the draft.
- The preview exercises multi-selection and a shared node without requiring Forge. Jira is the acceptance environment for reload, permission, and persistence checks.
