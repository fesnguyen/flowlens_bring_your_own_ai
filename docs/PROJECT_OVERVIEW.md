# FlowLens — Project Overview

**Bring Your Own AI — Understand before you change.**

## 1. Product Vision

FlowLens is an AI-assisted technical investigation workspace integrated into Jira that helps developers understand, investigate, and confidently resolve software issues.

Rather than relying on AI to identify the correct solution, FlowLens leverages AI's ability to research, learn, inspect, and analyze information to accelerate human understanding and engineering decisions.

**The AI is the researcher. The developer is the decision-maker.**

## 2. Problem Statement

When developers receive a Jira issue, much of their time is spent preparing to solve it:

- Understanding the reported behavior and expected outcomes.
- Researching relevant technologies, specifications, and domain knowledge.
- Locating the source code responsible for the behavior.
- Identifying components and conditions that influence the outcome.
- Investigating potential problems and the consequences of changes.

AI can accelerate these activities, but its findings are often presented as lengthy, fragmented explanations or overly solution-oriented recommendations.

Furthermore, AI cannot always correctly identify the root cause of an issue.

FlowLens addresses this gap by making the investigation itself a valuable, structured, and reusable deliverable.

## 3. Technical Investigation Researcher

FlowLens guides the developer's preferred AI to act as a Technical Investigation Researcher assigned to a Jira issue.

The researcher is responsible for acquiring and organizing the knowledge a developer would otherwise need to investigate manually.

### 3.1. Issue Understanding

- Understand the reported problem, requirements, and expected behavior.
- Identify one or multiple target outputs relevant to the issue.
- Identify missing information, assumptions, and uncertainties.

### 3.2. Domain Knowledge Research

- Research relevant technologies, frameworks, libraries, and platform behavior.
- Identify technical specifications, constraints, mechanisms, and important considerations.
- Prefer authoritative documentation and reliable technical sources.
- Collect knowledge that helps developers understand and verify the implementation.

Domain research must remain relevant to the target outcomes rather than becoming a general technical tutorial.

### 3.3. Source Code Investigation

- Locate the source code responsible for producing the target outputs.
- Identify relevant files, classes, functions, configurations, and conditions.
- Understand their responsibilities, execution scenarios, and relationships.
- Explain how each relevant component influences the target outputs.

The investigation scope is determined by relevance to the issue, not by repository size or an arbitrary number of files.

### 3.4. Technical Analysis

- Compare actual implementation with expected behavior and relevant domain knowledge.
- Identify suspicious behavior, inconsistencies, and potential problems.
- Explain possible consequences of changing relevant components.
- Distinguish verified findings from assumptions and preliminary hypotheses.

### 3.5. Knowledge Delivery

Organize the acquired knowledge, source code findings, relationships, and preliminary diagnostics into a structured investigation report that developers can easily navigate and verify.

Identifying the root cause is desirable but is not a requirement for a successful investigation.

## 4. Output-Centered Investigation Map

FlowLens visualizes the researcher's findings as an interactive investigation map centered around the outputs or behaviors relevant to the Jira issue.

Unlike a conventional execution flow diagram, the investigation map emphasizes **what determines the outcome**, rather than simply what executes next.

### 4.1. Primary Nodes

Primary nodes represent the target outputs or behaviors that the developer needs to understand, investigate, or change.

An investigation may contain one or multiple primary nodes, depending on the issue.

A primary node may represent behavior produced by one or multiple source files or components.

Its content may include:

- Target output or behavior.
- Expected and observed behavior.
- Responsible implementation.
- Relevant files, classes, and functions.
- Supporting evidence.
- Preliminary findings and uncertainties.

Primary nodes serve as the central investigation targets.

### 4.2. Influencing Nodes

Influencing nodes represent implementation components that directly or indirectly affect a primary node's outcome.

These may include:

- Source files.
- Classes and functions.
- Configuration and settings.
- State and data.
- Execution conditions.
- External service interactions.

Each influencing node should explain:

- Its responsibility.
- Where its implementation is located.
- When and under what conditions it executes.
- How it influences the target output.
- Relevant code and supporting evidence.
- Potential warnings or suspicious behavior, when identified.
- Possible impact if its behavior changes.

An influencing node does not need to contain a defect to be relevant to the investigation.

### 4.3. Knowledge Nodes

Knowledge nodes represent relevant technical knowledge that helps developers understand and evaluate the target behavior.

These may include:

- Platform specifications.
- Framework and library behavior.
- Technical mechanisms.
- API contracts.
- Platform restrictions and limitations.
- Domain-specific concepts.
- Important implementation considerations.

For example, an Android audio investigation may include knowledge about audio attributes, volume streams, audio focus, and platform restrictions.

Knowledge nodes should provide concise, relevant explanations and source references when available.

They are independent investigation resources, not executable components or steps in an execution flow.

### 4.4. Node Relationships

Relationships explain why a node is relevant to another node or target outcome.

The investigation map supports the following conceptual relationships:

| Relationship | Meaning |
|---|---|
| Implementation influence | An implementation component affects a target output. |
| Knowledge relevance | Technical knowledge helps explain or evaluate a target output. |
| Implementation relationship | Relevant implementation components interact with or depend on each other. |
| Related knowledge | Technical knowledge helps explain or evaluate a specific influencing node. |

Influencing nodes and knowledge nodes can independently connect to primary nodes.

A node may be relevant to multiple primary nodes without requiring duplicate content.

Related knowledge relationships are optional soft links between influencing nodes and knowledge nodes.

These soft links provide additional context without implying execution order or implementation dependency.

### 4.5. Visualization Principles

- Primary nodes are visually distinguishable as investigation targets.
- Influencing nodes and knowledge nodes have distinct visual identities.
- Relationships communicate relevance and influence rather than imposing a universal execution sequence.
- Developers can explore each node independently.
- Secondary relationships should not unnecessarily clutter the primary investigation map.
- Optional related knowledge links can be exposed through node selection and node details.
- Execution sequences may be included when useful but are not the organizing principle of the investigation.

The visualization should help developers quickly understand the overall situation before examining individual implementation details.

## 5. Preliminary Diagnostics

FlowLens encourages AI to identify potential problems discovered during research and source code investigation.

Preliminary diagnostics may include:

- Confirmed implementation mismatches.
- Suspicious code behavior.
- Potential root causes.
- Conflicting assumptions.
- Technical limitations.
- Missing safeguards.
- Areas requiring further verification.

Diagnostics should be attached to the relevant investigation nodes whenever possible.

They must clearly distinguish evidence-supported findings from hypotheses.

Recommendations and proposed solutions are optional and must not overshadow the primary purpose of delivering investigation knowledge.

## 6. User Workflow

1. A developer opens a Jira issue.
2. FlowLens prepares investigation instructions, Jira context, and the structured output contract.
3. The developer provides these materials to their preferred AI.
4. The AI identifies target outcomes and researches relevant domain knowledge.
5. The AI investigates the source code and identifies influencing components.
6. The AI analyzes relationships, evidence, and potential problems.
7. The AI delivers a structured investigation report.
8. The developer imports the report into FlowLens.
9. FlowLens validates, visualizes, and preserves the investigation within Jira.
10. The developer explores the findings, verifies the information, and makes informed engineering decisions.

FlowLens does not directly perform AI research or modify the source code.

## 7. Core Product Principles

| Principle | Meaning |
|---|---|
| Research First | Prioritize acquiring relevant knowledge and understanding before proposing solutions. |
| Output-Centered | Organize investigations around the outcomes that matter to the issue. |
| Knowledge-Enriched | Include relevant technical knowledge beyond the source repository. |
| Evidence-Driven | Distinguish verified facts, interpretations, and hypotheses. |
| Relevance-Driven | Include information because it contributes to understanding the issue. |
| Human-Controlled | Developers retain responsibility for verification and engineering decisions. |
| Bring Your Own AI | Developers choose their preferred AI and source code access environment. |
| Jira-Native | Investigation knowledge remains connected to the original Jira issue. |

## 8. Definition of Success

FlowLens succeeds when it reduces the time and effort developers need to understand an issue and make informed engineering decisions.

A successful investigation should help developers answer:

- What output or behavior am I investigating?
- Where is that output produced?
- What components and conditions influence it?
- What technical knowledge do I need to understand it?
- What evidence supports the investigation?
- What looks suspicious or requires further verification?
- What could be affected if I make a change?

Even when the AI cannot identify the root cause, the investigation should remain valuable by reducing the developer's research and exploration workload.

The ultimate measure of success is **developer investigation efficiency**, not AI problem-solving accuracy alone.

## 9. Product Positioning

FlowLens is not primarily:

- An automated bug detector.
- An automated code fixer.
- An AI coding agent.
- A conventional execution flow visualizer.
- A general-purpose technical knowledge base.

FlowLens is a technical investigation workspace that transforms AI research into structured, navigable, and actionable engineering knowledge.

**FlowLens turns AI-powered technical research into interactive investigation maps inside Jira, helping developers understand complex issues faster and make confident engineering decisions.**