# FlowLens — Investigation Visualization

**Authority:** Level 3 — Feature Specification  
**Parent:** [Features Overview](FEATURES_OVERVIEW.md)

Show the findings for a selected report as a map centered on the outputs that matter to the Jira issue. The map should help developers see what determines an outcome and where to verify each finding.

## Map and relationships

- Place primary nodes at the visual centers of their relevant neighborhoods. Support multiple targets and show shared nodes once with links to each applicable target.
- Give primary, influencing and knowledge nodes distinct labels and visual treatments. Cards summarize the target behavior, component responsibility or technical principle, respectively.
- Show implementation influence and knowledge relevance on the main map. Make their meanings clear through labels or styling. Show meaningful implementation relationships where useful and progressively disclose dense secondary links.
- Expose optional related-knowledge links through selection or node details. A soft link communicates context and has no execution or dependency semantics.
- Derive positions in the viewer. Support pan, zoom and fit for large maps and narrow Jira panels. A scenario-specific trace may explain a sequence of events within the investigation.

## Explore and verify

Allow developers to select every node independently and move to related nodes. Show the full imported details in an inspector. Primary details explain the outcome and where it is produced. Influencing details show responsibilities, conditions, effects and source evidence. Knowledge details explain applicability and expose source references.

Keep long evidence excerpts in details and preserve original line numbers and omitted-line markers when available. Distinguish evidence, hypotheses and diagnostic findings with clear labels. Preserve relative-impact highlighting where the report supplies it, link to affected nodes and label the AI's verification status. Render excerpts and imported text safely. Source locations can be inspected without direct IDE navigation.

Use [Investigation Schema](INVESTIGATION_SCHEMA.md) for relationship semantics, [Investigation Management](INVESTIGATION_MANAGEMENT.md) for report selection and lifecycle, and [UI Design](../implementation/UI_DESIGN.md) for layout and interactions.
