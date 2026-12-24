# FlowLens — Project Overview

**Bring Your Own AI. Bring Your Own Strategy.**

## 1. Product Vision

FlowLens is an AI-assisted technical investigation workspace integrated into Jira that helps developers understand, investigate, and confidently resolve software issues.

Rather than relying on AI to identify the correct solution, FlowLens leverages AI's ability to research, learn, inspect, and analyze information to accelerate human understanding and engineering decisions.

**The AI is the researcher. The developer is the decision-maker.**

FlowLens provides Jira context, defines and validates the version 3 report contract, and helps developers explore, edit, and save investigations and assess AI-generated findings. It also manages reusable prompting strategies. Developers choose the methodology by selecting a preset or authoring their own, with help from their preferred AI if they choose.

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

Developer-maintained presets provide ready-to-use methodologies. Custom strategies let developers control the investigation goals, rules, and priorities. Developers import strategy JSON into a private library or use **Copy Strategy Builder Prompt** to author that JSON with their preferred AI. A saved report can give that conversation a concrete example to improve.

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

The sidebar lets developers select several saved investigations at once. Each report has its own expandable section with self-contained cards. Relationships connect readers to relevant implementation, knowledge, and potential impact. Developers can revise card text, add Markdown emphasis, and save the validated changes to the same investigation. The report prioritizes short, independently useful statements over lengthy explanations; a developer can copy a statement into their own AI for deeper discussion. Optional primary-centered reference diagrams help navigate those cards.

## 5. Preliminary Diagnostics

Strategies can ask the AI to surface preliminary diagnostics. Reports can record these findings when they help explain the issue.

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

Recommendations and proposed solutions are optional and must not overshadow the primary purpose of delivering investigation knowledge. Recommendations and verification questions are useful information, not task checklists. Developers assess findings and may attach comments for the next investigation. AI evidence assessments and human review decisions are separate. Jira owns task tracking.

## 6. User Workflow

1. Select a preset or import and select a strategy in FlowLens.
2. Use **Copy Investigation Prompt** to prepare the strategy, Jira context, and version 3 output contract. Use **Export prompt with attachments** when Jira attachments are needed.
3. Run the investigation with the developer's preferred AI.
4. Import the report, explore its statements, copy individual findings for deeper understanding, and assess findings in FlowLens.
5. Review findings, copy the refinement prompt, and import a revised report; repeat as needed. Identify what the strategy could do better.
6. Use **Copy Strategy Builder Prompt** with the saved investigation as a reference.
7. Discuss the results and refine the strategy with the developer's AI.
8. Import and reuse the improved strategy JSON.

The developer decides when and how to refine a strategy.

## 7. Core Product Principles

| Principle | Meaning |
|---|---|
| Output-Centered | Organize investigations around the outcomes that matter to the issue. |
| Knowledge-Enriched | Give relevant technical knowledge a place in the report. |
| Evidence-Driven | Distinguish verified facts, interpretations, and hypotheses. |
| Relevance-Driven | Include information because it contributes to understanding the issue. |
| Human-Controlled | Developers retain responsibility for verification, engineering decisions, and review decisions. |
| Flexible Content | Strategies define relevant statement categories and ordering within a strict, shared report foundation. |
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
