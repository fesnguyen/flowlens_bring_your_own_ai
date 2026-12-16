# FlowLens — Investigation Context

**Authority:** Level 3 — Feature Specification  
**Parent:** [Features Overview](FEATURES_OVERVIEW.md)

## Prompting strategy management

A prompting strategy has a name and reusable instructions. It defines the AI's role, goals, investigation steps, priorities, and depth. The library offers several developer-maintained presets. Users can create, edit, remove, select, and reuse custom strategies across investigations. They can write strategies manually or draft them with their preferred AI.

Keep preset and custom strategies available in one selector. Investigation actions use the selected saved strategy. Editor drafts remain separate until the user saves them. The [implementation overview](../implementation/IMPLEMENTATION_OVERVIEW.md#4-proposed-decisions-for-review) records the proposed preset catalog, editing behavior, default selection, and storage scope.

## Copy Investigation Prompt

Prepare a request for the user's AI to conduct an investigation. Combine the fixed FlowLens requirements, selected strategy, authorized Jira issue context, and full [version 2 schema](../../shared/flowlens.schema.json).

FlowLens defines the report structure, node and relationship semantics, evidence integrity, and platform constraints. The selected strategy defines the methodology, including research sequence, techniques, and priorities. **Export Package** supplies the same investigation materials and includes permitted Jira attachments and an attachment manifest.

## Copy Strategy Builder Prompt

Prepare a request for the user's AI to help author a reusable strategy. In both scenarios, include FlowLens's purpose and capabilities, the complete v2 schema, report semantics, and instructions for collaborating with the user. Ask the AI to help the user articulate their investigation goals, preferences, rules, and methodology. The result is strategy text that the user can review, revise, and save manually.

| Scenario | Context | What the user and AI work on |
|---|---|---|
| Create a strategy | Core builder materials and any starting strategy or goal the user provides. | Define a reusable strategy that fits the user's investigation needs. |
| Improve a strategy using a saved report | Core builder materials, the selected report, relevant authorized Jira issue content, and the original strategy when available. | Understand the earlier methodology and its results, discuss what the user expected, and refine the reusable instructions. |

Report referencing is optional and uses one explicitly chosen investigation from the current issue. The Explorer's selection does not choose a reference for the user. If the original strategy is unavailable, tell the user and let them continue with the report and available Jira context. They can supply a starting strategy if they have one. Label it as user-provided context.

The two clipboard actions provide feedback and selectable text when clipboard access fails. FlowLens prepares the materials and the user controls what they send to their AI. Strategy refinement happens through that conversation and the user's edits and saves.

See [Investigation Context Builder](../implementation/INVESTIGATION_CONTEXT_BUILDER.md) for composition and [Investigation Management](INVESTIGATION_MANAGEMENT.md#strategy-attribution) for report association.
