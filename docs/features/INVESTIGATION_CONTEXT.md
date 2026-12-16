# FlowLens — Investigation Context

**Authority:** Level 3 — Feature Specification  
**Parent:** [Features Overview](FEATURES_OVERVIEW.md)

## Strategy library

A prompting strategy has a name and reusable plain-text or Markdown instructions. It controls the AI's role, investigation steps, analytical priorities, and depth. FlowLens adds the common report requirements, evidence conventions, and rules for handling source and reference material to every investigation request. The authoritative [version 2 schema](../../shared/flowlens.schema.json) applies to every investigation.

| Preset | Investigation approach |
|---|---|
| **Quick understanding research** | Default. Identify the issue's outputs, trace how the implementation produces them, and capture the evidence and domain knowledge a developer needs to understand the behavior. |
| **Root cause analysis** | For an observed mismatch. Compare expected and observed behavior, examine the relevant conditions, weigh plausible causes against evidence, and identify what would confirm any unresolved cause. |

Developers can view and copy a preset into a new custom strategy. They can create, edit, remove, and reuse their own strategies on any issue they can access on the same Jira site. Presets are read-only. Custom strategy names and instructions are private to the user's account and site.

The selector starts with **Quick understanding research** when an issue panel opens. Saving a new strategy selects it in the current panel. Removing the selected strategy returns the selector to the default preset. A saved strategy is the input for investigation actions. Edits stay in a draft until saved. The previous private custom instruction appears as an editable **Previous custom instructions** strategy that combines the default preset with the original text.

## Prompt actions

| Action | Inputs | Result requested from the AI |
|---|---|---|
| **Copy Investigation Prompt** | Selected saved strategy or preset, shared report rules, authorized Jira issue content, and full v2 schema. | A downloadable investigation report conforming to v2. |
| **Copy Strategy Builder Prompt** | Builder instructions, authorized Jira issue content, optional developer goal, optional starting strategy or current draft, and optionally one explicitly chosen saved investigation from the current issue. | A suggested name and reusable strategy instructions the developer can review, edit, and save. |
| **Export Package** | Same investigation materials as **Copy Investigation Prompt**, plus permitted Jira attachments and an attachment manifest. | The same v2 investigation report. |

The Strategy Builder supports starting from a blank strategy, adapting a preset, or improving a custom strategy. When a developer includes a saved report, the AI uses the issue and report as examples to identify where a reusable strategy could elicit better evidence, improve coverage, or better address the developer's goal. It returns strategy text suitable for the editor. Developers copy the result back and save it themselves.

The report reference starts empty even when the Explorer displays selected reports. Only the developer's explicit choice includes a report. Both clipboard actions show success or actionable failure and offer selectable text when the clipboard is unavailable. Jira attachments are delivered through **Export Package**.

See [Investigation Context Builder](../implementation/INVESTIGATION_CONTEXT_BUILDER.md) for prompt assembly, [UI Design](../implementation/UI_DESIGN.md) for editor behavior, and [Investigation Management](INVESTIGATION_MANAGEMENT.md) for report attribution.
