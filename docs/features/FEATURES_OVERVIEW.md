# FlowLens — Features Overview

**Authority:** Level 2 — Feature Overview  
**Parent:** `../PROJECT_OVERVIEW.md`

## 1. How It Works

FlowLens connects Jira issues, external AI research, and developer investigation through a structured workflow.

### 1.1. Prepare Investigation Context

The developer opens a Jira issue and obtains the investigation materials prepared by FlowLens, including researcher instructions, custom preferences, Jira issue context, and the required output schema.

The developer provides these materials to their preferred AI with access to the source repository.

### 1.2. Perform Investigation

The AI acts as a Technical Investigation Researcher to:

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

### 1.4. Visualize and Explore

The developer imports the report into FlowLens, where it is validated, visualized, and preserved within the Jira issue.

The investigation map centers around one or multiple primary nodes, surrounded by relevant influencing and knowledge nodes.

Optional soft links connect influencing nodes to applicable knowledge nodes without implying execution dependencies.

Developers explore the map, acquire domain knowledge, locate relevant code, verify AI findings, and make informed engineering decisions.

## 2. Core Features

| Feature | Responsibility | Specification |
|---|---|---|
| Investigation Context | Prepare and deliver investigation materials for external AI. | `INVESTIGATION_CONTEXT.md` |
| Investigation Schema | Define the structured investigation report and its data contract. | `INVESTIGATION_SCHEMA.md` |
| Investigation Visualization | Present investigation knowledge as an interactive, output-centered map. | `INVESTIGATION_VISUALIZATION.md` |
| Investigation Management | Manage report import, validation, persistence, retrieval, and export. | `INVESTIGATION_MANAGEMENT.md` |

## 3. Documentation Hierarchy

| Level | Document | Authority |
|---|---|---|
| 1 | Project Overview | Product vision and principles |
| 2 | Features Overview | Feature boundaries and relationships |
| 3 | Feature Specifications | Detailed functional requirements |
| 4 | Implementation Specifications | Technical design and implementation |

Higher-level documents take precedence. Each document owns its responsibilities without duplicating requirements defined elsewhere.