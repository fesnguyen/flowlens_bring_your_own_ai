# UI Design

**Authority:** Level 5 — Implementation Specification  

**Parents:** [Investigation Explorer](../features/INVESTIGATION_VISUALIZATION.md), [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md)

**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

## Existing components and changes

| Component | Current responsibility | Explorer change |
|---|---|---|
| `App.tsx`, `styles.css` | Jira header, single-select sidebar/dropdown, report summary, canvas and inspector/drawer | Retain header actions, feedback, import and confirmation. Add the method control and checkbox sidebar. Make reports independent sections in the center. Replace canvas and inspector styles with responsive sections and cards. |
| `useWorkspace.ts` | Directory, single report fetch, mutations, mock API and preference state | Keep a set of selected saved IDs and details keyed by saved ID. Add per-report loading/error states and the confirmed card-save path. Keep standalone preview in memory. |
| `FlowDiagram.tsx` | Project report nodes and relationships into a React Flow canvas and position them with Dagre | Replace the graph with relationship-derived sections. Retire pan, zoom, fit, edge rendering, and layout state. |
| `NodeDetails.tsx` | Render source metadata, evidence blocks, category fields, references and impacts in a separate inspector | Reuse applicable rendering in each card. Retire inspector/drawer state and its dedicated panel. |
| `inspection/flow_collection.ts` | Get impacted node IDs independently of graph adjacency | Reuse this behavior for relative-impact cues and navigation within the report. |

React Flow (`@xyflow/react`) and Dagre (`@dagrejs/dagre`) serve the current graph. Both are candidates for removal with `FlowDiagram.tsx` once the Explorer replaces it. Check the React Flow stylesheet import in `main.tsx`, graph and inspector styles, and consumers of reusable helpers before removing anything.

## Selection and grouping

Load the directory once per issue workspace and fetch each selected record on demand. Key state by saved ID and guard responses so a deselected or removed report cannot reappear because of a late fetch. A failed fetch affects only its section. After an import succeeds, add the returned report to the current selection. On confirmed removal, remove that ID from the selection and loaded state. Keep the checkbox workflow usable on narrow Jira panels. Provide the full accessible method label if the sidebar truncates it.

For each selected report, resolve nodes by report-local ID. Render primary sections in report order. The `influence` and `knowledge` relationships link group members to each primary target. Count distinct members within each group. A repeated card occurrence resolves to the same node by saved investigation ID and node ID. Give each occurrence a unique UI anchor within its primary section.

Render summary, diagnostics, and remaining questions when supplied. Apply distinct blue, orange, and purple treatments to primary, influencing, and knowledge categories. Use `implementation` and `relatedKnowledge` for inline references with relevant relationship descriptions. Use declared impacts for affected-node cues and navigation. Following a reference reveals the target card in the same report and moves focus to it.

## Expansion and card editing

Support independent expansion at investigation, primary section, group, and card-content levels. Show counts on collapsed groups. **Expand All** and **Collapse All** apply to selected investigations. Use keyboard-operable controls with accessible expanded state.

Render available category fields directly in cards. Reuse source location display and content block ordering. Preserve code excerpts and source lines. Render prose using safe Markdown limited to supported formatting. Disable raw HTML and executable content. Keep source identifiers and verbatim code literal and only allow safe link destinations.

The editor binds to text fields allowed by the node's existing schema variant. Controls support adding or removing optional text and formatting bold, italic, lists, inline code, and code blocks. Keep IDs, category, and relationship structure outside the editor. Save using the report's loaded concurrency token and apply the confirmed result to the shared in-memory record. Cancel discards the draft. Validation errors, stale writes, and uncertain outcomes retain the draft with actionable feedback. Refresh the saved state before retrying an uncertain result.

## Acceptance criteria

- Selecting multiple imports displays separate reports even when their local node IDs or names match. Import, removal, late responses, and individual load failures affect the relevant report only.
- Reports with several primary targets show correct group counts and shared references. An edit to a shared node appears in every occurrence after confirmation.
- All expansion controls work in wide and narrow panels. Related and impacted cards are reachable by keyboard, including impact targets without a direct link.
- Cards show only applicable fields. Code evidence stays readable. Bold, italic, lists, inline code, and code blocks render safely. Cancel restores the saved view and a failed save preserves the draft.
- The preview exercises multi-selection and a shared node without requiring Forge. Jira is the acceptance environment for reload, permission, and persistence checks.

## Open implementation decisions

Confirm narrow-panel sidebar presentation, initial selection and expansion, and how reference navigation chooses among multiple visible occurrences of a target. Select the Markdown renderer and editor controls after checking safe rendering and keyboard support. Confirm the draft behavior when a user deselects or removes a report with unsaved changes.
