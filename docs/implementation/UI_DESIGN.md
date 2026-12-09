# UI Design

**Authority:** Level 4 — Implementation Specification  
**Parents:** [Investigation Visualization](../features/INVESTIGATION_VISUALIZATION.md), [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md)

## Current implementation

| Area | Behavior |
|---|---|
| Header | Compact FlowLens identity, issue key, Copy Inspection Prompt, Export Inspection Package, Import JSON and instruction settings |
| Settings | Collapsible header panel with one private multiline preference and Save, Cancel, and Reset to Default |
| Loading and empty states | Show progress while loading saved flows. Once an empty list is confirmed, offer Copy prompt and Import JSON with a short explanation. |
| Saved flows | Select a flow from the sidebar or the narrower layout's dropdown. Confirm before removing an individual flow. |
| Diagram | Prioritize the graph canvas and retain pan, zoom, fit, labeled branches, and distinct impact outlines |
| Details | Inspect ordered blocks, optional source evidence, warnings, findings, and AI-assessed relative impact in a distinctly marked section |
| Feedback | Announce operation status, show actionable validation and storage errors, and retain unsaved instruction edits after a failed write |

The UI uses shared color, surface, spacing and control styles. Wide issue panels show a sidebar, graph and inspector. Narrow panels put the flow selector above the graph and use a bottom drawer for details. The settings panel overlays the workspace and leaves the diagram in place. Escape or the close button dismisses settings or node details and restores focus.

Opening a Jira issue automatically retrieves its saved flows. The standalone preview displays fictional v1 flows for layout and compatibility checks and keeps preview edits in memory. Direct source navigation and saved-flow JSON export are deferred.

| Source | Responsibility |
|---|---|
| `App.tsx`, `styles.css` | Panel layout, actions, navigation and feedback |
| `useWorkspace.ts` | Resolver requests, asynchronous flow selection and confirmed write state |
| `InstructionSettings.tsx` | Private preference editor and draft handling |
| `FlowDiagram.tsx`, `NodeDetails.tsx`, `CodeViewer.tsx` | Execution graph, impact marks and node evidence |

## Target implementation

Reuse the responsive panel, saved-item navigation, settings, evidence inspector and operation feedback. Use the loaded record kind to choose the output-centered map or the legacy execution renderer. Open the first record returned by a successful import, and expose saved report export as a report action. Keep the request package action in the header.

For the new map, adapt the normalized nodes and relationships to React Flow. Start layout with primary nodes as anchors, then place influencing and knowledge nodes around their connected targets. Use one map node per report-local ID, including shared nodes. Derive positions from the graph and card sizes. Keep the current Dagre execution layout for legacy records, and evaluate whether its layout constraints can support the target map.

Render primary links by default. Reveal secondary implementation links when they help explain the selected target or node, and expose related-knowledge links in the inspector or on selection. Give each visible relationship type a distinct meaning and keep traces scoped to the relevant scenario. Preserve node selection and access through pan, zoom and fit. Reuse the code viewer for evidence where applicable.

Render category-specific summaries and details while reusing shared evidence, findings, uncertainty and impact sections. Provide navigable references to related nodes and affected nodes. Keep source links and imported text safe to render, and keep long code snippets out of the default cards.

Verify a report with multiple targets, shared nodes, a soft link and an optional execution trace. Check independent node access, evidence and impact labels, narrow-panel focus and layout, and the legacy saved-flow viewer.
