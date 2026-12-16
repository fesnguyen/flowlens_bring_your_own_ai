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
| Investigation UI | Manage multi-selection and show expandable, editable cards grouped by primary target. |
| Forge Resolver | Handle communication between the frontend and Forge services. |
| Forge Storage | Persist one validated report per investigation, its app metadata, and a private strategy library per user and site. |

The external AI remains outside the FlowLens application architecture.

## 3. How It Works

### 3.1. Investigation Preparation

The frontend retrieves Jira issue context through the Forge resolver.

The Investigation Context Builder combines shared report rules, the selected strategy, authorized issue context, and the v2 schema for **Copy Investigation Prompt** and **Export Package**. A dedicated builder template powers **Copy Strategy Builder Prompt** with the issue and optional authoring inputs. The Strategy Builder fetches a saved report through the existing authorized report resolver when the developer requests that reference.

### 3.2. External Investigation

The developer provides the materials to their preferred AI.

The AI researches relevant domain knowledge, investigates source code, and produces a structured JSON report following the investigation schema.

FlowLens does not execute or manage this external process.

### 3.3. Report Import

The developer imports the investigation report.

The import pipeline validates the report and saves it under an independent ID with its strategy attribution and import timestamp. The app owns this metadata.

Invalid reports must not replace valid saved investigations.

### 3.4. Investigation Explorer

The frontend fetches selected reports and renders each as its own section. It groups influencing and knowledge nodes under primary targets using existing relationships. Shared nodes resolve to one content record within the report. The Explorer uses that record for each rendered occurrence.

### 3.5. Edit and retrieve

The resolver authorizes and validates card edits before persisting changes to the same saved report. Revision checks protect changes across tabs and users. Forge persists investigations under the stable Jira issue ID and keeps custom strategies private to the user and site.

## 4. Implementation Specifications

| Document | Responsibility |
|---|---|
| [Investigation Context Builder](INVESTIGATION_CONTEXT_BUILDER.md) | Investigation and strategy builder prompt assembly. |
| [JSON Schema and Validation](JSON_SCHEMA_VALIDATION.md) | JSON contract and validation rules. |
| [Import Pipeline](IMPORT_PIPELINE.md) | Investigation report processing. |
| [UI Design](UI_DESIGN.md) | Explorer layout, cards, and interactions. |
| [Data Storage](DATA_STORAGE.md) | Persistence, concurrency, and retrieval. |
| [Forge API Contracts](FORGE_API_CONTRACTS.md) | Frontend and backend communication contracts. |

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
