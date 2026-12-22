# FlowLens — Bring Your Own AI. Bring Your Own Strategy.

FlowLens is an output-centered technical investigation workspace for Jira. It helps developers bring their own AI to research domain knowledge, inspect source code and organize evidence around the outputs that matter to an issue. Jira Cloud is the initial integration, built with Atlassian Forge for Codegeist 2026.

Start with the [Project Overview](docs/PROJECT_OVERVIEW.md) and [Features Overview](docs/features/FEATURES_OVERVIEW.md). The [Forge Architecture](docs/FORGE_ARCHITECTURE.md) links to implementation specifications, and the [Development Guide](docs/DEVELOPMENT.md) covers setup and smoke testing.

Choose a preset or import JSON for your own [prompting strategy](docs/features/INVESTIGATION_CONTEXT.md). Use **Copy Strategy Builder Prompt** to collaborate with your AI on a strategy. **Copy Investigation Prompt** and **Export prompt with attachments** supply the version 2 investigation contract. It saves each imported report to its Jira issue. The [Investigation Explorer specification](docs/features/INVESTIGATION_VISUALIZATION.md) describes the multi-investigation view, optional reference diagrams, concise copyable statements, editable cards and developer-controlled action checklists. Custom strategies are read-only and private to the user and site. Removed strategies and earlier preset revisions remain available to historical report lookup. Reports carry a strategy ID so a colleague can resolve it after importing the same strategy JSON. Export any saved investigation as a human-readable Markdown report, including confirmed edits and developer action progress; JSON remains the import format.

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

Open a Jira issue and select **FlowLens** in its Apps menu. Verify the issue key, try **Copy Investigation Prompt**, and import and reload an investigation report. See the [development smoke test](docs/DEVELOPMENT.md#end-to-end-smoke-test) for the full check.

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
`http://localhost:5173` directly only previews the layout; it cannot provide Forge
context or backend communication. Tunnel requires Forge authentication and network
access. If Vite hot reload is unavailable through the tunnel, refresh the Jira panel.
Manifest changes require redeployment and sometimes an installation upgrade.

## Commands and structure

| Command | Purpose |
| --- | --- |
| `pnpm install --frozen-lockfile` | Install reproducibly |
| `pnpm dev` | Start Vite |
| `pnpm typecheck` | Check backend, frontend, and Vite configuration |
| `pnpm build` | Type-check and build the frontend |
| `pnpm lint` | Run Forge lint (requires real app registration) |
| `pnpm deploy` | Build and deploy to Forge development |
| `pnpm tunnel` | Start the development tunnel |

- `src/index.ts`: resolver definitions and the exported Forge handler.
- `src/definitions.ts`: shared type contract for the Bridge/resolver connection.
- `static/app/`: React/TypeScript UI, HTML entry, Vite configuration, and frontend TypeScript configuration.
- `manifest.yml`: Jira issue panel, resolver handler, static resource, tunnel port, and Node.js runtime.
- `package.json`, `pnpm-lock.yaml`: shared dependencies and development commands.
- `tsconfig.json`: backend TypeScript checks; Forge bundles the handler during deployment.

## License

MIT. See [LICENSE](LICENSE).
