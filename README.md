# FlowLens — Bring Your Own AI. Bring Your Own Strategy.

FlowLens is an output-centered technical investigation workspace for Jira. It helps developers bring their own AI to research domain knowledge, inspect source code and organize evidence around the outputs that matter to an issue. Jira Cloud is the initial integration, built with Atlassian Forge for Codegeist 2026.

Start with the [Project Overview](docs/PROJECT_OVERVIEW.md) and [Features Overview](docs/features/FEATURES_OVERVIEW.md). The [Forge Architecture](docs/FORGE_ARCHITECTURE.md) links to implementation specifications, and the [Development Guide](docs/DEVELOPMENT.md) covers setup and smoke testing.

## How it works

FlowLens prepares the investigation materials and validates the result. You choose the AI and give it access to the relevant source code; FlowLens does not call an AI service or execute suggested code changes.

1. Select a built-in preset or use **Manage Strategies** → **Import Strategy** to add your own reusable strategy JSON. Open **Strategy Builder** and use **Copy Strategy Builder Prompt** to create or refine a strategy with your AI, optionally referencing a saved report.
2. Use **Copy Prompt** (Copy Investigation Prompt) to copy the selected strategy, authorized Jira issue context, and the [version 3 report contract](shared/flowlens.schema.json). **Export prompt with attachments** packages the same materials and permitted Jira attachments into a ZIP file.
3. Run the investigation with your preferred AI, then use **Import Report** to validate the returned JSON and choose a report name. Each confirmed import is saved independently to the current Jira issue.
4. Select one or more saved reports in the Investigation Explorer. Expand primary nodes (target behaviors), influencing nodes (relevant implementation), and knowledge nodes (technical context). Use **Show diagrams** for optional primary-centered reference diagrams with clickable node navigation.
5. Copy individual statements, edit card titles, descriptions and content in place, or delete optional content using the card actions. Saving an empty removable card also deletes it after confirmation. Review findings as Accepted, Questioned, or Rejected; add a comment when useful.
6. Use **Copy Markdown report** to copy the latest saved report, including confirmed edits and review decisions, for human or AI review. JSON remains the import format. Use **Copy Refinement Prompt** and **Import Revision** to iterate on the same report; unchanged assessments remain and changed findings return to review.

The Explorer supports light and dark themes, expandable cards, and a compact mode that retains the main toolbar and saved report list. See the [Investigation Explorer specification](docs/features/INVESTIGATION_VISUALIZATION.md) for details.

Reports are persisted in Forge and scoped to the Jira issue, with Jira access checked for report operations. Custom strategies are read-only, private to the user and site, and can be shared by downloading and importing the strategy JSON. Removed strategies and earlier preset revisions remain available to historical report lookup. Reports retain the original strategy ID when supplied. See [Investigation Context](docs/features/INVESTIGATION_CONTEXT.md) and [Investigation Management](docs/features/INVESTIGATION_MANAGEMENT.md).

## Environment

| Component | Version |
| --- | --- |
| Node.js | **24.22.3** (`.node-version`: `v24.22.3`) |
| pnpm | **12.21.0** |
| Forge CLI | **15.1.0** |
| Forge runtime | `nodejs24.x` |
| React / React DOM | 18.3.1 |
| TypeScript | 5.9.3 |
| Vite | 7.3.8 |
| Forge Bridge / Resolver | 7.3.0 / 2.0.2 |

Direct dependencies are pinned; `pnpm-lock.yaml` pins the dependency graph. One root
package manages the frontend and resolver. `pnpm-workspace.yaml` records pnpm 12
settings and dependency build-script decisions; there are no workspace subpackages.
React 18 satisfies the peer requirements of Forge Bridge's Atlaskit dependencies.
Vite's built-in TSX transform keeps the build minimal; the React refresh plugin is
omitted to avoid its prerelease transitive dependencies. Refresh the panel after edits.
The manifest declares `read:jira-work` for authorized Jira reads and `storage:app`
for the Custom Entity Store.

## Install and check

Select Node.js 24.22.3 with your Node version manager. Install/activate pnpm 12.21.0
(for example, `corepack enable` followed by `corepack install --global pnpm@12.21.0`
if Corepack is available), then install the CLI:

```sh
npm install --global @forge/cli@15.1.0
node --version
pnpm --version
forge --version
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm build
```

Use pnpm for all project dependencies. npm above is only for the global Forge CLI.
The project enforces the required Node/pnpm engines and strict peer dependencies.
Build output is `static/app/dist`, matching the manifest resource path. Generated
assets, `node_modules`, and local secrets are ignored by Git.

## Register, deploy, and install

FlowLens is already registered. Use the app ID in `manifest.yml` and an Atlassian account with access to that registration.

```sh
forge login
pnpm build
pnpm lint
pnpm deploy
forge install --environment development --product jira --site YOUR-SITE.atlassian.net
```

Replace `YOUR-SITE.atlassian.net` with your Jira Cloud development site. Use `forge install --upgrade --environment development --product jira --site YOUR-SITE.atlassian.net` for an existing installation when scopes or installation permissions change.

Open a Jira issue and select **FlowLens** in its Apps menu. Verify the issue key, try **Copy Prompt**, import and reload an investigation report, and verify card edits and **Copy Markdown report**. See the [development smoke test](docs/DEVELOPMENT.md#end-to-end-smoke-test) for the full check.

## Local development

After the initial registration, deployment, and Jira installation, use two terminals
from the repository root:

```sh
# Terminal 1: Vite on localhost:5173 (fixed to match manifest.yml)
pnpm dev
```

```sh
# Terminal 2: proxy the installed Jira panel and resolver to local code
pnpm tunnel
```

Refresh the panel **inside Jira** to test Bridge and resolver calls. Opening
`http://localhost:5173` directly runs an interactive preview with fictional reports
and in-memory changes; it cannot provide real Jira context or Forge persistence.
Tunnel requires Forge authentication and network access. If Vite hot reload is unavailable through the tunnel, refresh the Jira panel.
Manifest changes require redeployment and sometimes an installation upgrade.

## Commands and structure

| Command | Purpose |
| --- | --- |
| `pnpm install --frozen-lockfile` | Install reproducibly |
| `pnpm dev` | Start Vite |
| `pnpm typecheck` | Check backend, frontend, and Vite configuration |
| `pnpm test` | Run the automated tests |
| `pnpm build` | Type-check and build the frontend |
| `pnpm lint` | Run Forge lint (requires real app registration) |
| `pnpm deploy` | Build and deploy to Forge development |
| `pnpm tunnel` | Start the development tunnel |

- `src/index.ts`: resolver definitions and the exported Forge handler.
- `src/definitions.ts`: shared type contract for the Bridge/resolver connection.
- `shared/`: version 3 JSON schema, validation, report editing, strategy contracts, and workspace types.
- `static/app/`: React/TypeScript UI, HTML entry, Vite configuration, and frontend TypeScript configuration.
- `tests/`: automated investigation, prompt, validation and persistence tests.
- `manifest.yml`: Jira issue panel, resolver handler, static resource, tunnel port, and Node.js runtime.
- `package.json`, `pnpm-lock.yaml`: shared dependencies and development commands.
- `tsconfig.json`: backend TypeScript checks; Forge bundles the handler during deployment.

## License

MIT. See [LICENSE](LICENSE).
