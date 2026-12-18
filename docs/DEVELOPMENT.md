# FlowLens — Development Guide

[Project Overview](PROJECT_OVERVIEW.md) · [Forge Architecture](FORGE_ARCHITECTURE.md)

## 1. Purpose

Provide practical instructions for setting up, developing, testing, debugging, and deploying FlowLens.

This document describes how developers work with the existing Forge application.

It should be updated whenever development tools, configuration, or operational workflows change.

## 2. Required Environment

| Component | Version |
|---|---|
| Node.js | 24.22.3 |
| pnpm | 12.21.0 |
| Atlassian Forge CLI | 15.1.0 |
| TypeScript | 5.9.3 |
| React | 18.3.1 |
| Vite | 7.3.8 |
| Forge runtime | `nodejs24.x` |

The repository's `.node-version` defines the expected Node.js version.

Use pnpm for project dependencies.

## 3. Initial Setup

Clone the repository and install dependencies.

```powershell
git clone https://github.com/fesnguyen/flowlens_bring_your_own_ai.git
cd flowlens_bring_your_own_ai

pnpm install --frozen-lockfile
```

Verify the environment:

```powershell
node --version
pnpm --version
forge --version
```

Authenticate with Atlassian:

```powershell
forge login
```

The Forge app is already registered.

Developers with access to the existing app should reuse its registered app ID rather than creating another registration.

## 4. Important Configuration

### manifest.yml

Defines:

- Jira issue panel.
- Frontend resource.
- Forge resolver.
- Backend runtime.
- Tunnel port.
- Registered Forge application ID.

### tsconfig.json

Controls backend TypeScript settings.

The root configuration must allow Forge to emit JavaScript during bundling.

Do not configure root-level `noEmit: true`, because that previously caused Forge deployment to fail.

The type-check command can still use `tsc --noEmit`.

### static/app/tsconfig.json

Controls frontend TypeScript settings.

### static/app/vite.config.ts

Configures the frontend development server and build output.

The frontend build directory is:

```text
static/app/dist
```

This must match the resource path declared in `manifest.yml`.

The development server uses port 5173.

## 5. Local Development

The recommended development workflow uses two terminals.

### Terminal 1 — Frontend

```powershell
pnpm dev
```

Starts the Vite development server at:

```text
http://localhost:5173
```

This is useful for frontend-only development.

A standalone browser preview does not provide real Jira context or Forge resolver access.

### Terminal 2 — Forge Tunnel

```powershell
pnpm tunnel
```

The tunnel connects the installed Jira development application to the local code.

Open a Jira issue and activate FlowLens to test the application.

Refresh the Jira panel when necessary.

### Development Loop

1. Start Vite.
2. Start Forge Tunnel.
3. Open the FlowLens panel inside Jira.
4. Modify source code.
5. Refresh the panel.
6. Inspect browser and tunnel logs.
7. Run relevant checks before committing.

Manifest and permission changes may require deployment and installation upgrades rather than only a tunnel refresh.

## 6. Testing

### Static Checks

```powershell
pnpm typecheck
pnpm build
pnpm lint
```

These commands validate TypeScript, frontend build output, and Forge configuration.

### End-to-End Smoke Test

Use the installed Jira development site:

1. Open a Jira issue.
2. Activate FlowLens.
3. Verify the React interface loads.
4. Verify Forge Bridge obtains Jira context.
5. Verify the current issue key is available.
6. Verify the panel loads saved investigations for the issue.
7. Import a version 2 investigation report, reload Jira, and verify the saved investigation and its relative impacts.
8. Import and view a custom strategy. Open another issue on the same site as the same user and verify the strategy is available. Confirm a second account uses its own library.
9. Copy an investigation prompt with each preset and a custom strategy. Confirm the methodology varies and the v2 schema is identical. Compare the custom strategy prompt and ID with the ZIP instructions.
10. Copy a Strategy Builder Prompt without a report, then explicitly select one saved report and copy again. Verify both prompts include the full v2 schema and ask for reusable strategy JSON. The second also includes the report and authorized current Jira content.
11. Import a report with a custom strategy ID. Check the matching color and attribution. Remove the strategy and reload the report. Verify the badge and Strategy Builder still resolve the original under the importing account. Confirm that re-import restores availability without a duplicate. A second account can resolve that ID after importing the same file separately.
12. For a preset revision, check that new investigations carry the new ID and reports with the old ID still resolve the earlier instructions.
13. Remove the active custom strategy and verify the selector returns to the default preset. Remove one saved investigation and reload to verify the other investigations remain available.

The persistence feature adds the `storage:app` scope and the Custom Entity Store definition. After deploying to development for the first time with these changes, upgrade the existing development installation with `forge install --upgrade --environment development`.
Inspect logs for unexpected errors.

A successful local build does not replace testing inside Jira.

### Feature verification

For Explorer implementation acceptance, also check two separate imports selected together, metadata after reload, shared-node navigation and editing, Markdown rendering, and stale-save recovery. The linked specifications define the expected behavior.

Exercise authorized Jira context, both clipboard actions, package export, account and site isolation, legacy instruction migration, clipboard fallback, valid and invalid version 2 imports, additive saves, duplicate names, issue isolation, shared nodes, and evidence inspection. See [Investigation Context Builder](implementation/INVESTIGATION_CONTEXT_BUILDER.md), [Schema and Validation](implementation/JSON_SCHEMA_VALIDATION.md), [Import and Export Pipeline](implementation/IMPORT_PIPELINE.md), and [UI Design](implementation/UI_DESIGN.md).

## 7. Debugging

### Frontend

Use browser Developer Tools while the FlowLens panel is open inside Jira.

Inspect:

- Console messages.
- JavaScript errors.
- Network requests.
- React rendering behavior.
- Forge Bridge failures.

### Forge Resolver

During local development, inspect the Forge Tunnel terminal.

Use temporary logging or appropriate debugging tools to trace resolver execution.

For deployed backend logs:

```powershell
forge logs --environment development --tail 50
```

### Build and Deployment

Run:

```powershell
pnpm typecheck
pnpm build
forge lint
```

For additional deployment diagnostics:

```powershell
forge deploy --verbose
```

### Common Failure Categories

| Symptom | First area to inspect |
|---|---|
| React UI does not load | Vite build, browser console |
| Jira context unavailable | Forge Bridge, Jira panel environment |
| Resolver invocation fails | Resolver handler, tunnel, Forge logs |
| Forge bundling fails | Root TypeScript configuration |
| Panel missing in Jira | Installation, manifest module |
| Import fails | JSON validation and resolver logs |
| Saved investigations missing | Issue scoping and storage operations |

## 8. Deployment

Build and deploy to the Forge development environment:

```powershell
pnpm deploy
```

The existing project script builds the frontend before deploying.

The app must be installed on the target Jira Cloud site.

If the app is not yet installed on a site:

```powershell
forge install --environment development --product jira --site YOUR-SITE.atlassian.net
```

For changes requiring an installation upgrade:

```powershell
forge install --upgrade --environment development --product jira --site YOUR-SITE.atlassian.net
```

Use the appropriate site hostname and ensure the developer has the necessary permissions.

Deployment to staging or production should follow a separate, explicitly approved process.

## 9. Git Workflow

The repository's `main` branch is the baseline for new work.

Recommended process:

1. Synchronize with `main`.
2. Create a dedicated feature or fix branch.
3. Inspect the relevant source and documentation.
4. Implement the requested change.
5. Update affected lower-level documentation.
6. Run relevant checks.
7. Review the diff for unrelated modifications.
8. Commit and push the branch.
9. Do not merge into `main` without authorization.

Example:

```powershell
git switch main
git pull origin main
git switch -c feature/analysis-import
```

Changes should remain focused and maintainable.

## 10. Coding Guidelines

Prefer straightforward solutions.

- Reuse existing files and components where appropriate.
- Avoid unnecessary abstraction layers.
- Avoid duplicating business logic.
- Keep functions focused on clear responsibilities.
- Use TypeScript contracts for important data structures.
- Validate untrusted input at authoritative boundaries.
- Preserve existing behavior unless a change is explicitly required.
- Add meaningful comments explaining non-obvious logic and execution decisions.
- Avoid comments that merely restate obvious code.

Comments should help developers follow execution from entry point through important branches to the resulting outcome.

## 11. Documentation Maintenance

Use the [Project Overview](PROJECT_OVERVIEW.md) for product direction and the [Features Overview](features/FEATURES_OVERVIEW.md) for feature boundaries and document hierarchy. Look up functional requirements in the linked feature specifications, and technical decisions in the implementation specifications indexed by [Forge Architecture](FORGE_ARCHITECTURE.md). Keep development and deployment procedures in this guide.

When documentation and source code disagree, verify the current behavior in the source and identify the target behavior in the applicable specification.

## 12. Development Principles

FlowLens should remain easy to understand, develop, and maintain.

Prioritize:

- A working end-to-end user experience.
- Simple architecture.
- Clear technical contracts.
- Evidence-backed functionality.
- Reliable data management.
- Practical testing.
- Documentation that reflects actual behavior.

Avoid complexity that does not directly support the product.
