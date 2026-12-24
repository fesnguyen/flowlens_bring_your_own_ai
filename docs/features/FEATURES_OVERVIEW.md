# FlowLens — Features Overview

**Authority:** Level 2 — Feature Overview  
**Parent:** [Project Overview](../PROJECT_OVERVIEW.md)

## 1. How It Works

FlowLens connects Jira issues, external AI research, and developer investigation through a structured workflow.

### 1.1. Choose or author a prompting strategy

The developer selects a preset or custom strategy. They can import a strategy JSON into their private library or use **Copy Strategy Builder Prompt** with the v3 contract to create the file with their AI. To refine a strategy after an investigation, they can include the saved report, relevant Jira context, and the original strategy when available.

### 1.2. Prepare and perform an investigation

**Copy Investigation Prompt** and **Export prompt with attachments** use the same selected strategy, shared report rules, authorized Jira context, and version 3 schema. The developer provides the materials to their preferred AI with appropriate repository access. The selected strategy guides how the AI investigates.

### 1.3. Deliver Investigation Report

The AI delivers a structured JSON report containing three categories of investigation nodes:

| Node | Content |
|---|---|
| Primary | Target output or behavior and its responsible implementation. |
| Influencing | Relevant source code, responsibilities, execution scenarios, and influence on the target output. |
| Knowledge | Relevant technical knowledge, specifications, mechanisms, and considerations. |

The report also captures relationships, supporting evidence, preliminary diagnostics, and potential change impacts. Strategies choose concise, ordered statement types; the strict foundation preserves identity, node categories and relationships. Suggested actions are distinct from factual statements.

### 1.4. Explore and edit

FlowLens validates and saves each import independently with its strategy attribution and import time. Developers select saved reports from a sidebar and read each in a separate Explorer section. Expand primary targets to see related influencing and knowledge groups. Use self-contained cards to read evidence, follow related nodes, and edit Markdown text. A successful save updates the single validated report in Forge. Copy individual statements for further AI discussion; toggle optional reference diagrams and click a node to navigate to its card. Review the overview, node details and individual findings with Accepted, Questioned or Rejected decisions and optional comments, reflected across shared node occurrences. Copy a saved report as Markdown for human or AI review, including saved edits and review decisions.

## 2. Core Features

| Feature | Responsibility | Specification |
|---|---|---|
| Investigation Context | Manage strategies and prepare investigation and strategy-builder prompts for external AI. | [Investigation Context](INVESTIGATION_CONTEXT.md) |
| Investigation Schema | Define the structured investigation report and its data contract. | [Investigation Schema](INVESTIGATION_SCHEMA.md) |
| Investigation Explorer | Present concise findings, copyable statements and review controls as expandable, editable cards grouped by target. | [Investigation Explorer](INVESTIGATION_VISUALIZATION.md) |
| Investigation Management | Manage saved reports, selection, validation, and persistence. | [Investigation Management](INVESTIGATION_MANAGEMENT.md) |

## 3. Documentation Hierarchy

| Level | Document | Authority |
|---|---|---|
| 1 | Project Overview | Product vision and principles |
| 2 | Features Overview | Feature boundaries and relationships |
| 3 | Feature Specifications | Detailed functional requirements |
| 4 | Implementation Overview | Technical architecture and implementation authority |
| 5 | Implementation Specifications | Detailed technical design and acceptance criteria |

Higher-level documents take precedence. Each document owns its responsibilities without duplicating requirements defined elsewhere.
