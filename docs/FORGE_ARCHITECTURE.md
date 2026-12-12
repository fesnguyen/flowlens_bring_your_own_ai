# FlowLens — Forge Architecture

**Authority:** Level 5 — Implementation Specification

**Parent:** [Implementation Overview](implementation/IMPLEMENTATION_OVERVIEW.md)

FlowLens is one Forge app with a Jira Cloud issue panel, React Custom UI, a typed Bridge connection, and a Forge resolver. Vite builds the UI into `static/app/dist`. The resolver runs on Node.js 24 and uses Forge Custom Entity Store. See the [Development Guide](DEVELOPMENT.md) for setup and tool versions.

## Current implementation

| Boundary | Responsibility |
|---|---|
| Jira and Forge | `manifest.yml` declares the issue panel, UI resource, resolver, runtime, `read:jira-work` and `storage:app`. The resolver derives the current issue from trusted Forge context and reads Jira REST as the current user. |
| React Custom UI | `static/app/src/` assembles and delivers the version 2 investigation request, manages the account preference, imports reports, retrieves saved investigations and displays expandable investigation cards and evidence. |
| Resolver and shared contracts | `src/index.ts` exposes the resolver. `src/definitions.ts` types the Bridge contract. The resolver owns authorization, report validation and storage operations. Shared types and validators live in `shared/`. |
| Forge storage | Issue directory and report records use trusted site and stable issue identities. The account preference is scoped to the user and site. Writes use revision checks. |

## Target implementation

Keep the same Forge boundaries. The Custom UI assembles materials for the selected research method and displays independent investigations as expandable, editable cards. The resolver validates imports and edits and manages their persistence under the authorized Jira issue. External AI research and source access remain in the developer's chosen environment. Treat Jira text, attachments and imported claims as data, and render imported content safely.

| Design area | Implementation specification |
|---|---|
| Researcher instruction, Jira context, clipboard and package | [Investigation Context Builder](implementation/INVESTIGATION_CONTEXT_BUILDER.md) |
| Investigation model and schema validation | [Schema and Validation](implementation/JSON_SCHEMA_VALIDATION.md) |
| Investigation Explorer and card editing | [UI Design](implementation/UI_DESIGN.md) |
| Import, report export and lifecycle | [Import and Export Pipeline](implementation/IMPORT_PIPELINE.md) and [Data Storage](implementation/DATA_STORAGE.md) |
| Resolver and UI contracts | [Forge API Contracts](implementation/FORGE_API_CONTRACTS.md) |
