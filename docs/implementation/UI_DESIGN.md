# UI Design

**Authority:** Level 5 — Implementation Specification  

**Parents:** [Investigation Context](../features/INVESTIGATION_CONTEXT.md), [Investigation Explorer](../features/INVESTIGATION_VISUALIZATION.md), [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md)

**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

## Components

| Component | Responsibility |
|---|---|
| `App.tsx` | Jira actions, prompting strategy selection, import confirmation, saved investigations and workspace-wide expansion controls. |
| Strategy management | Preset browsing, private strategy import and removal, and strategy-builder input selection. Replace the single-instruction settings surface. |
| `useWorkspace.ts` | Forge Bridge and preview APIs, ordered directory, selected saved IDs, per-report loading and errors, and confirmed mutations. |
| `InvestigationExplorer.tsx` | Per-report hierarchy, expansion, shared card occurrences, and focus navigation. |
| `CardContent.tsx`, `Statement.tsx` | Compact strategy-defined statements, per-statement clipboard controls and fallback, review decisions, inline evidence, category-specific fields, related references and relative impacts. |
| `ReferenceDiagram.tsx` | Read-only, primary-centered diagram rendering and card navigation. |
| `EditableCard.tsx` and `Markdown.tsx` | Shared read/edit card modes, scoped drafts, Markdown formatting, literal code and safe rendering. |
| `Confirmation.tsx` | Small themed warning dialog for destructive actions and discarding drafts. |
| `inspection/flow_collection.ts` | Relationship-derived sections and impacted IDs independent of adjacency. |

## Prompt and strategy controls

Group current preset revisions and available custom strategies in a themed keyboard-accessible strategy dropdown next to Copy Investigation Prompt and Export prompt with attachments. Use a single-line strategy name and icon in the trigger, with a chevron and a themed, grouped menu showing color-matched strategy icons, full names, and a checked selected row. Export uses an attachment icon and still generates the same ZIP package. **Manage Strategies** provides a read-only instruction view, JSON import, and confirmed removal of a custom strategy. Custom strategy JSON can be downloaded and shared directly. A successful import selects the strategy. Removing the selected strategy selects the default preset. Removed strategies are hidden from Manage Strategies and selectors, but retained for historical lookup. The library shows only imported custom strategies with instructions revealed on demand. Keep preset choices in the main selector and optional Builder starting-strategy field. Place Strategy Builder next to Import Strategy in the management header; do not duplicate Builder in the main toolbar or overflow menu. Importing the same JSON restores availability. A library loading failure leaves presets usable.

**Strategy Builder** opens a top-right modal dialog from Manage Strategies, approximately 70% wide on desktop, with a larger goal area and two-column optional reference fields (one column on narrow panels), with an optional goal, starting strategy, and single saved report from the issue directory. Keep copy feedback and selectable clipboard fallback inside the modal; Esc and Close dismiss it when not busy and return to the library. The report starts empty regardless of Explorer selection. Show report names and import times. When the original strategy resolves, show its name with the available or unavailable badge, including historical presets and removed custom strategies. **Copy Strategy Builder Prompt** copies the assembled prompt or displays selectable fallback text.

**Import Report** prevalidates the selected JSON and shows an editable report name prefilled from the file before saving. Require a nonblank name, trim it and preview the existing collision suffix. Keep the name field at a readable maximum width of about 460px on desktop and align Cancel and Save report with the input, independent of the suffix hint. Stack responsively on narrow panels. Report import uses the strategy ID in the validation result. Matching report and strategy badges share a color. Badge colors distinguish available strategies by their selector order; unavailable strategies use a neutral badge and a missing-strategy indicator. Preserve the saved strategy name when available.

## Selection and grouping

Load the directory once per issue workspace and fetch each selected record on demand. Key state by saved ID and guard responses so a deselected or removed report cannot reappear because of a late fetch. A failed fetch affects only its section. After an import succeeds, add the returned report to the current selection. On confirmed removal, remove that ID from the selection and loaded state. Select the first report on initial load when available. Use a collapsible sidebar on narrow panels. Provide the full accessible strategy attribution label if the sidebar truncates it.

For each selected report, resolve nodes by report-local ID. Render primary sections in report order. The `influence` and `knowledge` relationships link group members to each primary target. Count distinct members within each group. A repeated card occurrence resolves to the same node by saved investigation ID and node ID. Give each occurrence a unique UI anchor within its primary section.

Render summary, diagnostics, and remaining questions when supplied. Apply distinct blue, orange, and purple treatments to primary, influencing, and knowledge categories. Use `implementation` and `relatedKnowledge` for inline references with relevant relationship descriptions. Use declared impacts for affected-node cues and navigation. Following a reference opens its target card and focuses it. Prefer an occurrence in the current primary section and fall back to the first matching section in report order.

## Minimized workspace

The header minimize/restore control toggles transient UI state. Hide only the full Explorer without unmounting report cards, so selection, expansion, and unsaved drafts are retained. Close the strategy library and reference dialog when minimizing. Disable minimization during a pending import or save/prompt operation. Display a compact list of saved report names and available attribution; selecting a row restores the full workspace, selects the report if needed and focuses its section when loaded. Keep the same responsive toolbar in both modes, and render import confirmation, action feedback and Strategy Builder outside the hidden Explorer. Let the compact list determine the natural panel height, without any viewport-relative maximum or internal scrollbar. Reserve temporary space for open toolbar overlays in a short panel.

## Expansion and card editing

Expand investigations, primary sections and groups initially. Detailed card bodies start collapsed. Track expansion independently at all four levels. Show counts on collapsed groups. **Expand All** and **Collapse All** apply to selected investigations. Use keyboard-operable controls with accessible expanded state. Keep the Explorer heading outside the report scroll region at all widths. Render Expand All, Collapse All and Show/Hide Diagram as three separate, permanently visible buttons, disabled when no report is selected. Show diagrams is an independent, initially false workspace toggle. Render selected reports and their primary-centered diagrams in a translucent, nonmodal overlay anchored above the scrollable Explorer at the top right, about 70% wide (widen on narrow panels). The overlay has its own scroll region and close control; the report list is not reflowed. Clickable name-only nodes close the overlay and use the existing report-scoped focus navigation even when their card section is collapsed.

Render available category fields and ordered content blocks as compact statements, retaining copy controls, evidence and source locations. A top-right split review control offers one-click Accept or an anchored comment-first dialog for the three review decisions. Use color, icons and labels for review states, and group focusable progress markers by category. Apply optimistically; retain pending changes until confirmed. Use the existing revision-checked card save for batched review writes. Render prose with MarkdownIt with raw HTML and images disabled and link destinations limited to HTTP(S) or mailto. Inline labels omit links. Keep source identifiers and verbatim evidence code literal.

Each investigation has a shared edit session with at most one active card. Use `EditableCard` for the report overview, node header and nested statements, diagnostic/question, scenario, reference, impact and relationship text. Keep the read-only layout and nested hierarchy; show adjacent Copy/Edit controls. Edit converts only that card's fields in place to inputs and Markdown textareas with Save and Discard; other nested cards remain independently accessible. Preserve drafts across collapse/minimize and require confirmation before switching away from dirty drafts. Support overview title and summary, node title and what-and-why description, category-specific prose and nested content. Add or remove statement blocks through the same editor, retaining existing block type, AI assessment, finding ID and source metadata. Structured identities, links, source location metadata and AI assessments are not editable text. Save through the revision-checked resolver; update the directory name under the same transaction. On conflict, keep the draft available and do not overwrite newer content. Use a small theme-aware warning dialog for discard, change-card, report removal and strategy removal; Cancel or Escape leaves the original data and draft untouched. Browser-level navigation protection remains separate.

Ask before discarding dirty drafts through Cancel, another edit in the same report, deselection, removal, or a workspace reload. Expanding and collapsing preserves mounted drafts. Validation failures preserve the draft. After a stale or uncertain save, reload the record and compare the saved node with the draft's starting node. If it matches, the edit can be retried with the latest revision. If it has changed, retain the draft for copying and require reopening from the latest card before saving.

## Acceptance criteria

- The strategy selector, library, and both copy actions are keyboard-accessible in narrow and wide Jira panels.
- Import, view, and remove a custom strategy and verify the result after reload and on another issue on the same site. A different account has its own library. Verify removal hides the strategy from both selectors and retains its name on reports with an unavailable badge. Re-import restores the original entry. Failed mutations preserve the confirmed state.
- Choosing multiple Explorer reports does not prefill the Strategy Builder reference. Selecting one in the builder includes that report only.

- Selecting multiple imports displays separate reports even when their local node IDs or names match. Import, removal, late responses, and individual load failures affect the relevant report only.
- Reports with several primary targets show correct group counts and shared references. An edit to a shared node appears in every occurrence after confirmation.
- All expansion controls work in wide and narrow panels. Related and impacted cards are reachable by keyboard, including impact targets without a direct link.
- Cards show only applicable fields. Code evidence stays readable. Bold, italic, lists, inline code, and code blocks render safely. Cancel restores the saved view and a failed save preserves the draft.
- The preview exercises multi-selection, a shared node and suggested review decisions without requiring Forge. Copy and status controls work in light/dark appearances; verify accepted/questioned/rejected transitions and reload persistence in Jira. Jira is the acceptance environment for reload, permission, and persistence checks.

## Saved report export

Offer **Copy Markdown report** at the top left above each report title and in each saved report row menu. Retrieve the latest authorized saved revision independently of selection and copy the Markdown text to the clipboard, with selectable text as a fallback. Keep the in-progress edit draft intact; only saved edits are copied. Report Markdown includes each node once, its relationships and developer review decisions.

## Action notifications

Dismiss transient operation feedback, appearance messages, and statement copied indicators after five seconds. Keep pending-operation status, actionable validation/reload states, and manual clipboard/download recovery controls available until resolved or dismissed; after an export the success message expires but the retry download link remains.

Removable content cards expose Delete beside Edit in read mode. Confirm deletion using the themed warning dialog. Saving an empty removable card invokes the same deletion, including a statement whose content is cleared even if its title remains. Required report and node identities remain nonblank; deleting a relationship description does not delete its link.

## Review and refinement controls

`Review.tsx` renders the progress strip and a split status button. Unreviewed targets show a neutral-colored Accept; the main button applies acceptance immediately. Reviewed targets show their current decision in a bold, high-contrast state color and open the dialog on click. The arrow always opens the adjacent nonmodal portal dialog, with comment above Accept, Question and Reject, then text-style Reset to unreviewed and Discard. Every decision closes immediately without a separate Save. Reset clears the assessment and comment; Discard changes neither. The dialog stays viewport-bounded and only one is open at a time. `review_sync.ts` queues per-report changes, coalesces repeated decisions, sends at most twelve distinct targets per batch after a 500 ms collection window, and serializes writes with the latest confirmed revision. Overlay newer local intent on acknowledged responses. Show a per-target updating icon in a reserved, fixed-size slot next to the current decision, removing it only when that target is confirmed. Avoid inserting a workspace status banner. Show failure icons with anchored Retry or confirmed discard controls and keep report-level recovery available when a target is collapsed or deselected; retry uncertain writes only after checking current evidence and assessment conflicts. Keep card editing, report refinement, export and deletion of that report guarded until its reviews synchronize. Selection and subsequent reviews remain usable while saving; warn before page unload with pending changes. Node review covers structured details and relationships; individual finding blocks carry independent controls. A marker opens the matching card and scrolls to its control, including shared nodes. Show Copy Refinement Prompt, Import Revision and History next to Copy Markdown report. Confirm revision import; expose archived snapshots for Markdown copy.
