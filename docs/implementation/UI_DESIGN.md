# UI Design

**Authority:** Level 5 — Implementation Specification  
**Parents:** [Investigation Visualization](../features/INVESTIGATION_VISUALIZATION.md), [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md)  
**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

## Workspace

`App.tsx` and `useWorkspace.ts` retain the Jira header actions, private instruction settings, saved investigation selector, removal confirmation, canvas, and inspector. The wide panel uses the existing sidebar and inspector. The narrow panel keeps the dropdown and drawer. Removal and import feedback follow the confirmed resolver result.

The **Investigation summary** shows the report summary plus any supplied preliminary diagnostics, evidence and remaining questions. Saved investigation records are selected by their stable IDs. The standalone preview keeps a fictional multi-target report and edits in memory. Saved report JSON export remains planned.

## Investigation diagram

`FlowDiagram.tsx` projects the validated report directly into React Flow. Use one card per report-local node ID. Distinguish primary, influencing, and knowledge cards with labels and visual cues. Preserve pan, zoom, fit and selection.

Reuse the existing Dagre layout with measured cards. Rank influence links toward their primary targets and use reversed knowledge links only for placement so knowledge cards sit on the other side of the target neighborhood. Display links in their report direction. Omit secondary relationships from placement so revealing them does not move the graph. Show implementation links and dashed related-knowledge links when incident to the selected node. Keep related-knowledge links free of execution arrows. Shared nodes retain a single position and links to each applicable target.

`impactTargets` uses the selected node's declared impacts independently of edge adjacency. Keep the existing potential-impact styling and allow the developer to inspect the affected nodes.

## Node details

`NodeDetails.tsx` uses the selected node and report. Retain collapsible content blocks, safe rendering of imported text, original source references, and close and Escape interactions.

| Content | Primary | Influencing | Knowledge |
|---|---|---|---|
| Title, subheader, evidence and findings when supplied | Yes | Yes | Yes |
| Expected and observed behavior | Yes | — | — |
| Implementation locations and optional impacts | Yes | Yes | — |
| Responsibilities, execution scenarios and effect on primary targets | — | Yes | — |
| Technical explanation and external references | — | — | Yes |
| Navigate to related knowledge | — | Yes | — |

Use the [report schema](../../shared/flowlens.schema.json) to determine required fields. Verify placement on single- and multiple-target reports, one card per shared node, selectable related knowledge, and readable evidence in wide and narrow Jira panels. Evaluate denser graphs with the existing Dagre layout before considering another algorithm.
