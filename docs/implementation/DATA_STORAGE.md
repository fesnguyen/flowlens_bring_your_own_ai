# Data Storage

**Authority:** Level 5 — Implementation Specification

**Parent:** [Investigation Management](../features/INVESTIGATION_MANAGEMENT.md)

**Implementation authority:** [Implementation Overview](IMPLEMENTATION_OVERVIEW.md)

Forge isolates data by installation and environment. `investigationStorage` also namespaces the issue directory and report records by the trusted Jira cloud ID and stable Jira issue ID. Account preferences use cloud ID and Atlassian account ID. Every issue operation checks Jira visibility as the current user.

| Record | Contents |
|---|---|
| Issue directory | Ordered saved IDs and display names under the existing directory key. |
| Saved investigation | Stable UUID and one complete validated version 2 report. |
| Custom instruction | One private preference per account and site. Empty text represents the default. |

The `investigation-record` entity keeps its `revision` and `data` fields. Retrieval validates the saved report against the same contract as imports. If a listed record fails that contract, the resolver returns an incompatibility error and refuses removal. Its directory entry and record stay intact. Users with Jira issue access can still add and use valid investigations.

Imports and removals use a revision-checked transaction for the directory and the affected record. A known conflict retries against the latest directory. An unconfirmed transport failure directs the UI to reload before retrying. Preference writes continue to compare the editor's revision and preserve draft text on failure.

| Limit | Behavior |
|---|---|
| 450,000 bytes serialized import request | Reject before JSON validation. |
| 220 KiB per stored record, including the issue directory | Reject before transaction commit and retain existing data. |
| 32 KiB UTF-8 custom instruction | Reject the save and retain the draft. |

Code and evidence are retained in full. See the [import pipeline](IMPORT_PIPELINE.md) for request behavior and [resolver contracts](FORGE_API_CONTRACTS.md) for access and responses.
