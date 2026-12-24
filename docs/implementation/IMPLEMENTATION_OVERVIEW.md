# FlowLens — Implementation Overview

**Authority:** Level 4 — Implementation Authority  
**Parent:** [Project Overview](../PROJECT_OVERVIEW.md), [Features Overview](../features/FEATURES_OVERVIEW.md)

## 1. Purpose

Define the overall technical architecture, component responsibilities, and implementation workflow of FlowLens.

All individual implementation specifications must conform to this document and the feature specifications.

## 2. Target architecture

FlowLens is a Jira Cloud application built on Atlassian Forge.

| Component | Responsibility |
|---|---|
| Jira Integration | Retrieve Jira issue context and supporting materials. |
| Investigation Context Builder | Assemble investigation materials from a selected strategy and prepare strategy-authoring requests. |
| Schema and Validation | Define and validate structured investigation data. |
| Investigation Import Pipeline | Validate report imports, associate their application metadata, and persist them independently. |
| Investigation UI | Manage prompting strategies, prepare prompt actions, and show expandable, editable reports, copyable statements, reference diagrams and action checklists. |
| Forge Resolver | Handle communication between the frontend and Forge services. |
| Forge Storage | Persist one validated report per investigation, its app metadata, and reusable custom strategies. |

The external AI remains outside the FlowLens application architecture.

## 3. How It Works

### 3.1. Investigation Preparation

The frontend retrieves Jira issue context through the Forge resolver.

The Investigation Context Builder combines shared report rules, the selected strategy, authorized issue context, and the v2 schema for **Copy Investigation Prompt** and **Export prompt with attachments**. A separate template for **Copy Strategy Builder Prompt** uses the same schema and report semantics. It adds authoring guidance and, when a saved report is selected, authorized issue and report context and available historical strategy information.

### 3.2. External Investigation

The developer provides the materials to their preferred AI, which follows the selected methodology and produces a v2 report. Strategy authoring takes place in a separate conversation with the developer's AI.

### 3.3. Report Import

The developer imports the investigation report.

The import pipeline validates the report and saves it under an independent ID with its strategy attribution and import timestamp. The report supplies the strategy ID when available. The app assigns the saved ID and import timestamp.

Invalid imports leave saved investigations intact.

### 3.4. Investigation Explorer

The frontend preloads all saved reports when the issue opens, prioritizes selected reports, and renders only selected reports as separate sections. Selection does not invalidate cached content. It groups influencing and knowledge nodes under primary targets using existing relationships. Shared nodes resolve to one content record within the report. The Explorer uses that record for each rendered occurrence. Render strategy-defined statement types using a common prose component, with dedicated literal-code and action renderers.

### 3.5. Edit and retrieve

The resolver authorizes and validates card edits and action progress changes before persisting them to the same saved report. Revision checks protect changes across tabs and users. Forge persists investigations under the stable Jira issue ID and stores reusable custom strategies separately from shared issue reports.

## 4. Strategy decisions

| Decision | Behavior |
|---|---|
| Scope | Store imported strategies per Atlassian account and Jira site. Share strategy JSON directly with colleagues who request it. |
| Selection | Start with **Quick understanding research**. Select a newly imported strategy and return to the default when the active strategy is removed. |
| Presets | **Quick understanding research** traces outcomes. **Root cause analysis** weighs explanations of an observed mismatch against evidence. A new preset revision has a new ID. Keep earlier revisions for lookup. |
| Strategy identity | Import an immutable JSON strategy. The same normalized name and instructions produce the same ID across accounts. Removal changes availability and retains the strategy. Re-import restores its availability. |
| Report attribution | Copy the selected strategy ID into the report JSON. Resolve it against all preset revisions and both available and removed strategies in the viewer’s private library. |
| Builder reference | Include one explicitly selected report and current authorized Jira fields. Include its strategy when the recorded ID resolves. |

## 5. Implementation Specifications

| Document | Responsibility |
|---|---|
| [Investigation Context Builder](INVESTIGATION_CONTEXT_BUILDER.md) | Investigation and strategy builder prompt assembly. |
| [JSON Schema and Validation](JSON_SCHEMA_VALIDATION.md) | JSON contract and validation rules. |
| [Import Pipeline](IMPORT_PIPELINE.md) | Investigation report processing. |
| [UI Design](UI_DESIGN.md) | Strategy management, prompt actions, and Explorer interactions. |
| [Data Storage](DATA_STORAGE.md) | Persistence, concurrency, and retrieval. |
| [Forge API Contracts](FORGE_API_CONTRACTS.md) | Frontend and backend communication contracts. |

Existing Forge architecture and development documentation remain applicable unless explicitly superseded by updated requirements.

## 6. Implementation Principles

- Preserve existing architecture and behavior wherever compatible with the feature requirements.
- Reuse and evolve existing components before introducing new ones.
- Modify only components affected by the required changes.
- Maintain clear separation of responsibilities.
- Use a consistent investigation data contract across components.
- Avoid unnecessary abstractions, dependencies, and architectural changes.
- Keep technical requirements in their respective implementation specifications.
- Clearly distinguish target implementation from existing implementation.

## 7. Documentation Authority

The authority order is:

1. Project Overview.
2. Feature Overview.
3. Individual Feature Specifications.
4. Implementation Overview.
5. Individual Implementation Specifications.

Higher-level requirements take precedence. Implementation documents must not redefine product or feature behavior.
