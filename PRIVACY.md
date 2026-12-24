# FlowLens Privacy Policy

**Effective date: December 23, 2026**

FlowLens (Bring Your Own AI) is an independently developed Jira Cloud application operated by Nguyen Nguyen Phuoc. This policy describes how the current release of FlowLens handles information.

## Information we process

- **Jira context:** FlowLens retrieves issue information, field definitions, and, when requested, permitted attachments using the signed-in user's Jira permissions to prepare investigation materials.
- **Account and site identifiers:** FlowLens uses Atlassian account and site identifiers supplied by Forge to establish the current user and installation context. It derives hashed storage keys from these identifiers to associate saved preferences and strategies with the appropriate user and site.
- **User-provided content:** Imported investigation reports, report edits, developer assessments and comments, custom strategies, custom instructions and appearance preferences may be stored. Reports may contain source code references, Jira information, or personal information included by the user or their AI tool.
- **Report metadata:** FlowLens stores information needed to manage reports, such as their names, identifiers, import times, strategy references and revisions.

FlowLens does not require users to create a separate FlowLens account or provide an AI service API key.

## How information is used

FlowLens uses information to prepare investigation prompts, validate imported reports, display and manage investigation findings, preserve user preferences and strategies, and maintain access boundaries between Jira issues and user-specific settings.

Saved reports are associated with a Jira issue. Users who can access that issue may access its FlowLens reports; they are not private to the person who imported them. Custom strategies and preferences are associated with the current user and site.

## Storage and sharing

FlowLens stores application records using Atlassian Forge-hosted storage. It does not maintain a separate external application database in the current release. Atlassian processes data through its hosting and platform services; its privacy practices are described in the [Atlassian Privacy Policy](https://www.atlassian.com/legal/privacy-policy) and [Forge privacy and security information](https://developer.atlassian.com/platform/forge/faq-privacy-security/).

The current release does not automatically send investigation content to an external AI provider and does not use it for model training or sell it for advertising.

FlowLens allows users to copy prompts, export authorized Jira attachments, copy reports, and share strategy files. Users choose whether and where to provide those materials to external AI tools or other services. Those services have their own privacy and data-handling terms. Users should ensure they have permission to share the material and exclude sensitive information that is not needed for the investigation.

## Retention and deletion

Saved reports and preferences are retained to support continued use of FlowLens. Users with appropriate Jira access can remove saved reports and modify or delete optional report content using the app. Removing a custom strategy hides it from the strategy selector but retains its record for historical report attribution; it is not a permanent erasure of that strategy.

On uninstallation, application data is subject to Atlassian's [Forge-hosted storage data lifecycle](https://developer.atlassian.com/platform/forge/storage-reference/hosted-storage-data-lifecycle/), including its retention and recovery rules.

Copies exported or transferred to another service are outside FlowLens's control.

## Security and user choices

FlowLens relies on Forge-hosted storage, Jira authorization and application-level scoping to limit access to relevant records. No storage system can guarantee absolute security.

For questions about personal information, or requests to access, correct or delete information held by FlowLens, contact the developer at the address below. Requests may require verification of identity and coordination with the Jira site administrator. The current release does not provide a dedicated self-service facility for permanently erasing all user-associated preferences and strategies.

## Changes to this policy

This policy may be updated as FlowLens evolves. The latest version and effective date are available in the public project repository.

## Contact

Nguyen Nguyen Phuoc — Independent Developer  
Email: [fesnguyen@gmail.com](mailto:fesnguyen@gmail.com)  
Project: [FlowLens on GitHub](https://github.com/fesnguyen/flowlens_bring_your_own_ai)
