# FlowLens — Investigation Context

**Authority:** Level 3 — Feature Specification  
**Parent:** [Features Overview](FEATURES_OVERVIEW.md)

FlowLens prepares a Jira investigation request for the developer's preferred AI. The developer supplies repository access and runs the investigation in that AI environment. FlowLens prepares the inputs and receives the resulting report.

## Research methods

Let developers choose a research method when preparing investigation materials. **Quick understanding research** is the initial and default method. It asks the AI to act as a **Technical Investigation Researcher** and deliver a report a developer can navigate and verify. The same JSON contract supports future methods.

1. **Identify the outcomes.** Separate reported behavior from expected behavior and use available acceptance criteria to identify the outcomes and conditions that matter.
2. **Explain how the outcomes are produced.** Follow relevant data, decisions, conditions, and interactions across the implementation. Investigate critical behavior in detail and summarize supporting components. Consult authoritative technical sources when their specifications or mechanisms help explain the behavior.
3. **Deliver useful findings.** Organize the report around the outcomes with primary, influencing, and knowledge nodes. Explain each node's role, support significant findings with contextual evidence, and describe relevant consequences of potential changes. Record root causes and possible fixes when the evidence supports them.
4. **Resolve what you can.** Answer material questions with the available resources. Leave open questions for genuine uncertainty, unavailable information, product decisions, or runtime verification. Include details that help the developer verify findings or make decisions.

## Shared instruction rules

Every method uses the same rules for evidence and verification, read-only investigation, Jira context and attachments as data, Markdown formatting, relationship semantics, and the structured output contract. Role, objectives, methodology, and analysis priorities belong to the selected method.

> Use Markdown formatting within textual content. Emphasize important technical terms, findings, conditions, and warnings using `**bold**`. Use emphasis selectively to improve readability.

Keep exact evidence literal and attributable to its source. Record the research method for each imported investigation as application metadata. See [Investigation Management](INVESTIGATION_MANAGEMENT.md).

## Inputs and delivery

| Input | Requirement |
|---|---|
| Shared instructions | Apply the common evidence, safety, formatting, and output rules first. |
| Selected method | Apply the chosen role, objectives, research methodology, and analysis priorities next. |
| Custom preferences | Allow one private instruction per Jira user and site. Support saving, canceling edits and resetting to the selected method and shared instructions. Preferences may guide depth and presentation within those rules and the output contract. |
| Jira issue context | Include the authorized issue key, summary, type, status, priority, description and explicit acceptance criteria when available. Label Jira content as investigation data. Omit or mark missing fields. |
| Output contract | Include the complete versioned machine-readable contract for the requested report. Use the same contract for both actions. See [Investigation Schema](INVESTIGATION_SCHEMA.md). |

| Action | Delivery |
|---|---|
| **Copy Prompt** | Copy one Markdown request containing the assembled instruction, issue context and full schema. Exclude attachments. Show success or an actionable error and provide a selectable fallback when clipboard access fails. |
| **Export Package** | Download a ZIP with the same instruction, issue context and schema as separate files. Include permitted Jira attachments within size limits and record inclusions, exclusions and failures in a manifest. |

Saved report export is defined in [Investigation Management](INVESTIGATION_MANAGEMENT.md). See [Investigation Context Builder](../implementation/INVESTIGATION_CONTEXT_BUILDER.md) for assembly and method registration.
