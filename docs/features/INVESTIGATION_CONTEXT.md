# FlowLens — Investigation Context

**Authority:** Level 3 — Feature Specification  
**Parent:** [Features Overview](FEATURES_OVERVIEW.md)

FlowLens prepares a Jira investigation request for the developer's preferred AI. The developer supplies repository access and runs the investigation in that AI environment. FlowLens prepares the inputs and receives the resulting report.

## Research methods

Let developers choose a research method when preparing investigation materials. **Quick understanding research** is the initial and default method. It asks the AI to act as a **Technical Investigation Researcher** and deliver a report a developer can navigate and verify. The same JSON contract supports future methods.

1. **Understand the issue.** Identify the reported behavior, expected outcomes and one or more target outputs. Record assumptions, missing information and uncertainties.
2. **Research relevant domain knowledge.** Look up platform, framework, library and API behavior relevant to the targets. Prefer authoritative specifications and documentation. Relate each finding to an outcome and cite its source when available. Record material research gaps and version assumptions.
3. **Investigate the source.** Locate the components that produce each output and those that influence it. Explain responsibilities, execution scenarios, conditions and effects. Trace calls, branches, retries or async work when they help explain the result. Use relevance to the issue to decide scope.
4. **Analyze the evidence.** Compare reported and expected behavior with the implementation and domain knowledge. Record evidence, suspicious behavior, uncertainties and potential change impacts. Distinguish verified observations from hypotheses. Add root-cause assessments or recommendations when justified.
5. **Deliver the report.** Return a downloadable JSON report that follows the supplied contract and captures findings and verification gaps. A report can be complete while the root cause is still unknown. Source access is for investigation and evidence collection.

## Shared instruction rules

Every method uses the same evidence and verification rules, read-only source investigation restrictions, content formatting rules, structured output requirements, and JSON contract. Role, objectives, methodology, and analysis priorities belong to the selected method.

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

Saved report export is defined in [Investigation Management](INVESTIGATION_MANAGEMENT.md). See [Investigation Context Builder](../implementation/INVESTIGATION_CONTEXT_BUILDER.md) for current and target assembly.
