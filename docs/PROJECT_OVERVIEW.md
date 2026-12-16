# FlowLens — Project Overview

**Bring Your Own AI. Bring Your Own Strategy.**

## 1. Product Vision

FlowLens is an AI-assisted technical investigation workspace integrated into Jira that helps developers understand, investigate, and confidently resolve software issues.

Rather than relying on AI to identify the correct solution, FlowLens leverages AI's ability to research, learn, inspect, and analyze information to accelerate human understanding and engineering decisions.

**The AI is the researcher. The developer is the decision-maker.**

FlowLens standardizes the investigation output through one version 2 report contract. Developers choose how to investigate. They can use a developer-maintained preset or write and reuse their own prompting strategies. Each strategy can define its own role, process, and priorities.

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

## 3. Prompting Strategies

The **Quick understanding research** preset helps developers understand a Jira issue and the implementation behind it. Other presets provide different approaches, such as evaluating possible causes of an observed mismatch. Presets are starting points for writing custom strategies.

A custom strategy is a named, reusable set of instructions. Developers can write it directly or use **Copy Strategy Builder Prompt** to collaborate with their own AI. Jira issue content and an optional saved report give that conversation a concrete example. The developer reviews and saves the resulting instructions in FlowLens.

## 4. Investigation Explorer

The Investigation Explorer organizes each saved report around the outputs or behaviors relevant to the Jira issue. Expand a primary target to see the implementation that influences it and the technical knowledge that helps explain it.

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

The Explorer uses four kinds of relationship.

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

### 4.5. Reading and editing

The sidebar lets developers select several saved investigations at once. Each report has its own expandable section with self-contained cards. Relationships connect readers to relevant implementation, knowledge, and potential impact. Developers can revise card text, add Markdown emphasis, and save the validated changes to the same investigation.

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

1. A developer opens a Jira issue and selects a preset or a saved custom strategy.
2. To write or improve a strategy, the developer can edit it directly or copy a Strategy Builder Prompt into their preferred AI. They can include one saved investigation to illustrate what they want to improve, then review and save the revised strategy.
3. The developer uses **Copy Investigation Prompt** or **Export Package** to provide the selected strategy, Jira context, and version 2 output contract to their preferred AI.
4. The AI follows the strategy and returns a structured investigation report.
5. The developer imports the report. FlowLens validates and saves it as an independent investigation on the Jira issue.
6. The developer uses the Explorer to review evidence, verify findings, and update cards as their understanding improves.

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
| Bring Your Own Strategy | Developers choose and author reusable investigation methods for one shared report format. |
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

**FlowLens turns AI research into editable investigations inside Jira so developers can verify evidence and make informed engineering decisions.**
