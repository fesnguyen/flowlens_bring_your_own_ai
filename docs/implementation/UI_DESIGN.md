# UI Design

**Authority:** Level 5 — Implementation Specification  
**Parents:** [Investigation Visualization](../features/INVESTIGATION_VISUALIZATION.md), [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md)  
**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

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

### Investigation diagram

In `FlowDiagram.tsx`, keep `FlowDiagram`, the React Flow provider and canvas, measured node sizes, and the existing zoom, pan, fit and selection controls. The current `layoutNodes` ranks execution steps left to right, `graphEdges` styles execution branches, and `ExecutionNode` renders step cards. Adapt those responsibilities for the new report as follows.

| Area | Required change |
|---|---|
| Cards | Use the report-local ID as the React Flow node ID. Distinguish primary, influencing and knowledge cards with a category label and visual treatment within the existing style. Each card summarizes its output, component responsibility or technical principle. Drop execution step numbering for the new map and keep long evidence in the inspector. |
| Placement | Anchor each neighborhood around its primary node. Place connected influencing and knowledge nodes nearby using their measured card sizes. Place a shared node once and retain links to all of its primary targets. Derive positions in the UI. Preserve the current v1/v2 graphs and their execution semantics. |
| Edges | Show implementation influence and knowledge relevance by default. Show implementation links where they explain the selected node or target and disclose secondary links progressively. Reveal relevant soft links on selection or in the inspector. Style them distinctly with no execution arrow. The visibility of secondary links should leave primary links readable. |
| Selection and impact | Keep `App.tsx` as the owner of the selected ID. Card selection opens details. Preserve AI-assessed impact highlighting through the existing `impactTargets` responsibility in `inspection/flow_collection.ts`, using report-local IDs and the declared assessments. Keep impact independent of visible edge adjacency. |

**Layout decision for review.** Evaluate whether the existing Dagre placement can express measured neighborhoods with multiple primary anchors and shared nodes, or derive anchor-based positions locally while retaining the same React Flow canvas. Compare readability on a multiple-target report with shared nodes and a dense set of secondary links. The current Dagre execution layout remains available for legacy data.

### Node details

In `NodeDetails.tsx`, use the selected node category and its validated report context to choose applicable sections. Reuse the existing inspector shell, collapsible `BlockDetails`, source references via `SourceDetails`, and the code evidence formatting in `CodeViewer.tsx`. Render code and imported text safely and keep numbered lines and omission markers where supplied. Knowledge references should retain their source title or link and any available applicability caveats.

| Content | Primary | Influencing | Knowledge |
|---|---|---|---|
| Title and description | Yes | Yes | Yes |
| Expected and observed behavior | Yes | — | — |
| Source files and functions | Yes, allow multiple references | Yes | — |
| Responsibility and execution scenarios | — | Yes | — |
| Influence on target output | — | Yes, show the relevant targets | — |
| Technical knowledge and specifications | — | — | Yes |
| Supporting evidence or references | Yes | Yes | Yes |
| Warnings and preliminary findings | Optional | Optional | Optional |
| Potential change impacts | Optional | Optional | — |
| Related knowledge navigation | — | Yes | — |

The table describes applicable content. [Investigation Schema](../features/INVESTIGATION_SCHEMA.md) governs required fields. Show optional sections when data is available. Keep warnings, uncertainty, and preliminary findings distinguishable from observations and evidence. Related-knowledge references on an influencing node and affected-node references should use the existing selection state to open the referenced node. Retain close and Escape behavior and focus restoration in the inspector and narrow drawer.

### Workspace text and summary

| Existing location | Required change |
|---|---|
| `App.tsx`, `FlowSelector` | Use **Saved investigations** in the sidebar and its accessible label, and **Saved investigation** for the narrow selector. Keep the list and dropdown behavior. |
| `App.tsx`, removal controls, and `useWorkspace.ts` feedback | Use **Remove investigation** and matching confirmation, loading, success and error language. Keep the existing confirmation and confirmed removal behavior. |
| `App.tsx`, `FlowConclusion` | Reuse the section below the diagram for **Investigation summary**. Present acquired knowledge from the report summary even without diagnostics. Include preliminary findings, evidence and verification questions when present. Preserve meaningful legacy conclusion content for v1/v2 records. |
| `App.tsx`, record badge and selector status | Omit the **Original** badge and original-flow status for new reports, where the distinction is inapplicable. Preserve legacy suggested-flow context and the existing link to a related original. |

Keep the header actions, workspace layout, visual style, selection after confirmed import and private settings panel. The [Import Pipeline](IMPORT_PIPELINE.md) describes how validated records reach the UI.

### Acceptance checks

- A multiple-target report displays every shared node once. Its primary links remain visible when a selected node reveals implementation or related-knowledge links. Node cards have category labels and no execution step numbers.
- Node details follow the applicability table, show all provided primary source locations, and let users navigate to related knowledge and affected nodes. Missing optional fields and reports without a diagnosis render cleanly.
- Saved investigations can be selected and removed on wide and narrow panels. Pan, zoom, fit, selection, and closing the inspector work as before. Existing v1/v2 records retain their readable execution relationships, evidence, and proposal context.
