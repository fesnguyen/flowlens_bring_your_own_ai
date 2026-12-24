# FlowLens — Investigation Context

**Authority:** Level 3 — Feature Specification  
**Parent:** [Features Overview](FEATURES_OVERVIEW.md)

## Prompting strategy management

A prompting strategy is a reusable name and instruction body. A grouped, styled strategy selector beside the Copy Investigation Prompt and Export prompt with attachments actions offers FlowLens presets and strategies imported from JSON into the current user's private library for the Jira site. Manage Strategies lists only imported custom strategies and provides adjacent Strategy Builder and Import Strategy actions. Built-in presets remain available from the main strategy selector and as optional starting strategies in the Builder, not in the management list. Users can read, download, and remove their imported strategies. Removal hides the strategy from new selections and retains its original contents for report references. Importing the same JSON makes it selectable again. To use revised instructions, import a new JSON file. A colleague can ask for the strategy JSON and import their own copy.

Each released developer preset revision has its own immutable ID, name, and instructions. The selector shows the current revision. Earlier revisions remain available for reports that reference their IDs.

## Copy Investigation Prompt

Prepare a request for the user's AI to conduct an investigation. Combine the fixed FlowLens requirements, selected strategy, authorized Jira issue context, and the full [version 3 schema](../../shared/flowlens.schema.json).

FlowLens defines the report structure, node and relationship semantics, evidence integrity, and platform constraints. Shared output instructions require concise self-contained statements, strategy-defined content categories, optional evidence, and separate pending action suggestions. They apply to all strategies without changing historical strategy instructions. The selected strategy defines the methodology, including research sequence, techniques, and priorities. **Export prompt with attachments** supplies the same investigation materials and includes permitted Jira attachments and an attachment manifest. Both delivery paths supply the selected strategy ID and ask the AI to copy it into the report's `strategyId` field.

## Copy Strategy Builder Prompt

Open Strategy Builder from Manage Strategies in a spacious top-right modal dialog (approximately 70% of the app width, widening on narrow panels), without inserting a section above reports. Prepare a request for the user's AI to help author a reusable strategy. In both scenarios, include FlowLens's purpose and capabilities, the complete v3 schema, report semantics, and instructions for collaborating with the user. Ask the AI to help the user articulate their investigation goals, preferences, rules, and methodology. The result is a strategy JSON file with `name` and `instructions` that the user can review and import.

| Scenario | Context | What the user and AI work on |
|---|---|---|
| Create a strategy | Core builder materials and any starting strategy or goal the user provides. | Define a reusable strategy that fits the user's investigation needs. |
| Improve a strategy using a saved report | Core builder materials, the selected report, relevant authorized Jira issue content, and the original strategy when available. | Understand the earlier methodology and its results, discuss what the user expected, and refine the reusable instructions. |

Report referencing is optional and uses one explicitly chosen investigation from the current issue. The Explorer's selection does not choose a reference for the user. Resolve the report's ID against all preset revisions and the current user's private library, including removed strategies. If the original strategy is unavailable, tell the user and let them continue with the report and available Jira context. They can supply a starting strategy if they have one. Label it as user-provided context.

The two clipboard actions provide feedback and selectable text when clipboard access fails. FlowLens prepares the materials and the user controls what they send to their AI. Strategy refinement happens through that conversation and the user’s next JSON import.

See [Investigation Context Builder](../implementation/INVESTIGATION_CONTEXT_BUILDER.md) for composition and [Investigation Management](INVESTIGATION_MANAGEMENT.md#strategy-attribution) for report association.

## Refine an investigation

Copy Refinement Prompt from the selected saved report. It includes the original strategy (including removed strategies if available to the current account), authorized current Jira context, the saved original report, all review decisions/comments, and the v3 contract. The AI resolves feedback against evidence and returns a complete revised report in the refinement envelope. If the original strategy is recorded but unavailable, require the original strategy file rather than silently substituting another. Strategy Builder remains a separate workflow for improving reusable methodology.
