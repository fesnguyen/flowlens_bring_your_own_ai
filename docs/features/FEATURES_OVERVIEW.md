# FlowLens — Features Overview

**Authority:** Level 2 — Feature Overview  
**Parent:** [Project Overview](../PROJECT_OVERVIEW.md)

## 1. How It Works

FlowLens connects Jira issues, external AI research, and developer investigation through a structured workflow.

### 1.1. Prepare Investigation Context

The developer opens a Jira issue and chooses a research method. One Context Builder combines shared rules, method instructions, private custom instructions, authorized Jira context, and the version 2 schema for Copy Prompt and Export Package.

The developer provides these materials to their preferred AI with access to the source repository.

### 1.2. Perform Investigation

The default method, **Quick understanding research**, asks the AI to act as a Technical Investigation Researcher to:

- **Understand the issue:** Identify the reported behavior, expected outcomes, and investigation targets.
- **Research domain knowledge:** Learn relevant technologies, specifications, mechanisms, and limitations.
- **Investigate source code:** Locate where target outputs are produced and identify the files, classes, functions, and conditions that influence them.
- **Analyze findings:** Identify suspicious behavior, potential problems, change impacts, and areas requiring further verification.

The objective is to acquire relevant investigation knowledge, regardless of whether the root cause is identified.

### 1.3. Deliver Investigation Report

The AI delivers a structured JSON report containing three categories of investigation nodes:

| Node | Content |
|---|---|
| Primary | Target output or behavior and its responsible implementation. |
| Influencing | Relevant source code, responsibilities, execution scenarios, and influence on the target output. |
| Knowledge | Relevant technical knowledge, specifications, mechanisms, and considerations. |

The report also captures relationships, supporting evidence, preliminary diagnostics, and potential change impacts.

### 1.4. Explore and edit

FlowLens validates and saves each import independently with its method and import time. Developers select saved reports from a sidebar and read each in a separate Explorer section. Expand primary targets to see related influencing and knowledge groups. Use self-contained cards to read evidence, follow related nodes, and edit Markdown text. A successful save updates the single validated report in Forge.

## 2. Core Features

| Feature | Responsibility | Specification |
|---|---|---|
| Investigation Context | Prepare method-specific materials for external AI. | [Investigation Context](INVESTIGATION_CONTEXT.md) |
| Investigation Schema | Define the structured investigation report and its data contract. | [Investigation Schema](INVESTIGATION_SCHEMA.md) |
| Investigation Explorer | Present findings as expandable, editable cards grouped by target. | [Investigation Explorer](INVESTIGATION_VISUALIZATION.md) |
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
