# FlowLens — Implementation Overview

**Authority:** Level 4 — Implementation Authority  
**Parent:** [Project Overview](../PROJECT_OVERVIEW.md), [Features Overview](../features/FEATURES_OVERVIEW.md)

## 1. Purpose

Define the overall technical architecture, component responsibilities, and implementation workflow of FlowLens.

All individual implementation specifications must conform to this document and the feature specifications.

## 2. Technical Architecture

FlowLens is a Jira Cloud application built on Atlassian Forge.

| Component | Responsibility |
|---|---|
| Jira Integration | Retrieve Jira issue context and supporting materials. |
| Investigation Context Builder | Assemble researcher instructions, custom preferences, issue context, and the output schema. |
| Schema and Validation | Define and validate structured investigation data. |
| Investigation Import Pipeline | Process and prepare imported reports for visualization and persistence. |
| Investigation UI | Present investigation maps, node details, and user interactions. |
| Forge Resolver | Handle communication between the frontend and Forge services. |
| Forge Storage | Persist investigation reports and user preferences. |

The external AI remains outside the FlowLens application architecture.

## 3. How It Works

### 3.1. Investigation Preparation

The frontend retrieves Jira issue context through the Forge resolver.

The Investigation Context Builder combines this context with researcher instructions, saved custom preferences, and the output schema.

The resulting materials are delivered through Copy Prompt or Export Package.

### 3.2. External Investigation

The developer provides the materials to their preferred AI.

The AI researches relevant domain knowledge, investigates source code, and produces a structured JSON report following the investigation schema.

FlowLens does not execute or manage this external process.

### 3.3. Report Import

The developer imports the investigation report.

The import pipeline validates its structure, content, and relationships before preparing it for visualization and persistence.

Invalid reports must not replace valid saved investigations.

### 3.4. Visualization

The frontend transforms validated investigation data into an interactive, output-centered map.

Primary, influencing, and knowledge nodes retain their distinct responsibilities and relationships.

The UI presents investigation knowledge without inventing unsupported findings or relationships.

### 3.5. Persistence and Retrieval

Investigation reports and user preferences are persisted through Forge services.

Saved investigations remain associated with their Jira issues and are available when developers return to the workspace.

## 4. Implementation Specifications

| Document | Responsibility |
|---|---|
| `INVESTIGATION_CONTEXT_BUILDER.md` | Researcher instructions and context assembly. |
| `JSON_SCHEMA_VALIDATION.md` | JSON contract and validation rules. |
| `IMPORT_PIPELINE.md` | Investigation report processing. |
| `UI_DESIGN.md` | Visualization, presentation, and user interactions. |
| `DATA_STORAGE.md` | Persistence and retrieval. |
| `FORGE_API_CONTRACTS.md` | Frontend and backend communication contracts. |

Existing Forge architecture and development documentation remain applicable unless explicitly superseded by updated requirements.

## 5. Implementation Principles

- Preserve existing architecture and behavior wherever compatible with the feature requirements.
- Reuse and evolve existing components before introducing new ones.
- Modify only components affected by the required changes.
- Maintain clear separation of responsibilities.
- Use a consistent investigation data contract across components.
- Avoid unnecessary abstractions, dependencies, and architectural changes.
- Keep technical requirements in their respective implementation specifications.
- Clearly distinguish target implementation from existing implementation.

## 6. Documentation Authority

The authority order is:

1. Project Overview.
2. Feature Overview.
3. Individual Feature Specifications.
4. Implementation Overview.
5. Individual Implementation Specifications.

Higher-level requirements take precedence. Implementation documents must not redefine product or feature behavior.