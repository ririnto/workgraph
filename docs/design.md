# Instruction and skill design

## Separate the audiences

Keep Workgraph's contributor toolchain guidance separate from the instructions it supplies to other projects.
Start with the [README](../README.md) and use the adapter for your host when setting up or invoking the plugin.

| Source | Audience | Responsibility |
| --- | --- | --- |
| [AGENTS.md](../AGENTS.md) | Contributors | Contributors follow repository conventions, validation, and publication requirements. |
| `docs/reviews.md` | Workgraph contributors | Contributors follow the scoped Workgraph pull-request review policy. |
| `CONTRIBUTING.md` | Contributors | Contributors follow issue, commit, and pull request formats. |
| `README.md` | Plugin users | Users find installation, invocation, and release guidance here. |
| `docs/harness/claude-code.md` | Claude Code users | Users follow this adapter for installation, manual invocation, updates, and host evidence limits. |
| `docs/harness/codex.md` | Codex users | Users follow this adapter for installation, manual invocation, updates, and host evidence limits. |
| `docs/harness/copilot.md` | Copilot users | Users follow this adapter for marketplace installation and shared skills across supported surfaces. |
| `docs/harness/cursor.md` | Cursor users | Users follow this adapter for repository installation and shared skill invocation. |
| `skills/main-agent-contract/SKILL.md` | Main agents | Main agents follow role authority, planning, dispatch, reporting, and conditional skill routing. |
| `skills/main-agent-contract/references/{claude-code,codex}.md` | Main agents on the selected host | Each reference supplies its host's execution and model guidance. |
| `skills/subagent-context/SKILL.md` | Dispatched agents | Workers follow bounded assignments, evidence, and handbacks in one self-contained body. |
| `skills/subagent-context/references/{claude-code,codex}.md` | Dispatched agents | Each reference supplements its host's defaults without Main orchestration or model guidance. |
| `skills/delivery/SKILL.md` | Main agents doing repository changes or delivery | Main agents follow branch selection, publication, review, deferral, integration, and cleanup procedures. |
| `skills/delivery/references/fix-queues.md` | Main agents handling or assessing assigned queues | The reference owns queue concurrency, issue acceptance, integration ownership, and closure evidence. |
| `skills/delivery/references/plugin-updates.md` | Plugin maintainers | The reference selects account-release or marketplace update procedures and their readback evidence. |
| `skills/development/SKILL.md` | Agents doing source work | Agents load shared code defaults and select only matching playbooks and language references. |
| `skills/development/playbooks/{feature,bug-fix,refactoring,performance}.md` | Lifecycle work | Each playbook owns its feature, bug-fix, refactoring, or performance procedure. |
| `skills/memory-maintenance/SKILL.md` | Agents changing durable memory | Agents review relevant records and their index, covering the complete store for whole-store reconciliation. |
| `skills/codex-scoped-cleanup/SKILL.md` | Codex agents retiring resources | Agents follow the complete owner-mediated lifecycle, scoped activity, preservation, and result verification procedure. |
| `skills/codex-scoped-cleanup/references/native-attachments.md` | Codex agents changing Worktree Artifact connections | Agents follow connection inventory, removal, and recovery guidance for the selected scope. |
| `skills/codex-scoped-cleanup/references/worktrees-caches.md` | Codex agents archiving, restoring, or removing worktrees or caches | Agents follow worktree archive and restore, removal, cache preservation, and physical-cleanup verification guidance. |
| `docs/verification-map.md` | Maintainers | Maintainers connect Workgraph behavior to its current commands and evidence boundaries. |
| `docs/research.md` | Maintainers | Maintainers connect external evidence to design choices and state its limits. |
| `docs/model-effort-evidence.md` | Maintainers | Maintainers compare external model benchmarks and workload limitations. |
| `THIRD_PARTY_NOTICES.md` | Distributors | Distributors retain third-party attribution. |

Keep each rule in the source responsible for its audience.
Use links for supporting explanations instead of copying procedures across documents.
Main and Worker embed their applicable role rules because their loading contexts are separate.
Audience tables and adapters link to procedure owners rather than restating their checklists.

### Composition rules

Repository guidance defines contributor constraints for these boundaries.
Keep that guidance at its conventional location without directing agents to retrieve it.
Role bodies remain self-contained, while role-specific references supply only the selected host's applicable guidance.
Every skill keeps its always-required procedures in its body and uses references for conditional detail.
Each role defines what it needs to accept delegated outcomes because the roles can load independently.
Native tool descriptions govern async submission, callbacks, and waits.
Common role bodies link to matching host references without embedding host commands.
Hosts without a dedicated reference use their native tool descriptions.
Delivery's plugin-update reference selects the requested host's commands without assuming both CLIs are installed.

Main Agent mode remains the stable public entry at `skills/main-agent-contract/SKILL.md` under `/workgraph:main-agent-contract`.
Its activation description identifies the mode without adding another public entry.
Main and Worker read conditional skills through bundled `SKILL.md` links when their stated task scope applies, because every skill blocks model invocation.
Leave shared host defaults and native tool usage to the active host, and put needed guidance missing from only one host in that host's role reference.
Development's conditional loading keeps unrelated lifecycle and language guidance out of task context.
Assigned queue handling and agent-instruction design each have a focused reference with an explicit read trigger.
General prose style is outside Workgraph’s scope.
Host adapters stay at user altitude and link to role references and sole policy owners.
Contributor guidance identifies these directories and forbids duplicate same-context operational rules.

### User-directed defaults

Role and task skills provide recommended procedures within the user's scope, host permissions, and explicit acceptance requirements.
Users can select supported alternatives for delegation, review staffing, delivery methods, and presentation without another approval ceremony.
The owning skills distinguish these choices from actual access restrictions, conflicting writes, required checks, and security controls.
Repository selection follows the requested scope without a fixed activity window or archive-status exclusion.
The [Delivery skill](../skills/delivery/SKILL.md#confirm-repository-access) owns the operation-specific access check.

### Conditional loading

Main loads [Delivery](../skills/delivery/SKILL.md) before repository edits, branch creation, implementation dispatch, commits, publication, or integration.
Main and Worker conditionally load Development and Memory Maintenance for tasks within those skills' scopes.
Task skills, playbooks, and language references stay conditional when a user selects a role.
Consumer skills and their references stay inside this plugin so installation needs no other plugin.
Development links to canonical language references and selects rule and verification procedures when the task calls for them.
Its [instruction-design reference](../skills/development/references/instruction-design.md) owns agent-facing contracts and loading boundaries.
The [Development skill](../skills/development/SKILL.md#select-and-adopt-lint-checks) owns the shared procedure for selecting and adopting lint checks.
Skip retrieving conditional files whose complete content is already loaded.

Each worker uses the task skill and supporting resources needed for its [assignment](../skills/main-agent-contract/SKILL.md#assignments).
The assignment retains resource ownership and required acceptance evidence.
The [engineering rule map](research.md#engineering-rule-map) records source research outside the skill loading path.

Main remains the entry point for complete authorized outcomes, including review, integration, readback, and cleanup.
Delivery defines authorized Git operations and current-unit integration gates without enlarging host permissions.
Its [merge authority](../skills/delivery/SKILL.md#establish-merge-authority) separates preparing and publishing a candidate from user-authorized integration into the target branch.
The [Delivery skill](../skills/delivery/SKILL.md) owns its sequence, scan, review, deferral, integration, and cleanup procedures.
The role contracts and their references own autonomy, recovery, evidence freshness, and resource cleanup.
The [orchestration section](#compose-work-through-the-host) describes graph composition without restating those procedures.

Both role contracts classify communication by the initiating sender rather than a relayed message envelope.
Agent assignments remain agent-originated when they relay a human request.
Communication follows the user's language for user-facing replies and English for agent-to-agent assignments and handbacks.

The host supplies general execution rules and tool mechanics.
Role bodies contain no benchmark scores, prices, or source lists.
The Main contract honors user and configuration settings within host restrictions.
Main's Codex reference covers the decisions and corrections that fresh-context workers need.
Native descriptions own context inheritance, continuation, and waiting.
Worker model selection stays in the dispatch, without a model-policy reference.
Each role has separate host references because Main and Worker load at different execution stages.
Detailed model support, benchmarks, and workload reports remain in [maintainer research](research.md#model-effort-and-cost).

Both Codex role references select [Codex Scoped Cleanup](../skills/codex-scoped-cleanup/SKILL.md) before resource retirement.
The skill routes cleanup through the authorized resource owner and supported host operations.
Its owner-mediated lifecycle procedure is inline because every cleanup inventory or lifecycle change needs it.
Attachment details load when Worktree Artifact connections require changes.
The retained [transport research](research.md#codex-native-cleanup) is historical and supplies no cleanup interface or fallback authority.
Claude references contain no cleanup-skill routing.
The bundled skill replaces the standalone user-level copy without repeating the common role cleanup contract.

Keep host mechanics in the host's tool descriptions.
Retain task procedures and acceptance gates that the host does not supply.
The [host comparison](research.md#host-instruction-comparison) records the reviewed version and evidence limits.

## Package for each host

Each supported host selects a native manifest and the same shared `skills/` tree.
When a checkout uses `.agents/skills` and `.claude/skills` aliases, point both at that same directory.
Codex uses `.codex-plugin/plugin.json`, Claude uses `.claude-plugin/plugin.json`, Cursor uses `.cursor-plugin/plugin.json`, and Copilot uses `.plugin/plugin.json`.
The package gate checks metadata and release parity across all four descriptors.
Root `plugin.json` stays absent to avoid [shadowing native descriptors](research.md#codex-native-hook-discovery-and-trust).
The package gate rejects hook registration and conventional hook paths.
It checks that both role entries and their host references are present in the bundle.

OpenAI uses `.agents/plugins/marketplace.json`, and Claude and Copilot share `.claude-plugin/marketplace.json`.
Cursor uses `.cursor-plugin/marketplace.json`.
Each catalog points to this repository's root plugin and repeats its manifest version on the plugin entry.
Catalog discovery and plugin installation remain separate host operations.

Workgraph retains an 8,000-byte complete-file portability budget for each skill, including frontmatter.
The [source review](research.md#native-skill-selection) distinguishes the portable Codex path from native selection.

## Compose work through the host

Workgraph keeps goal definition, scope, authority, acceptance evidence, and dynamic graph planning in the main session.
Each node describes a bounded operation, decision, or check and records the following:

- Required inputs
- Expected outputs
- Owner
- Authority
- Completion evidence

Edges identify results or conditions that gate later nodes, not execution order alone.
The main session starts ready independent nodes in parallel, serializes actual conflicting writes, and joins only required predecessor results.
Independent native Task Mains can change overlapping logical sources in separate native worktrees.
Files, worktrees, refs, and shared records retain one actual writer, and unrelated ownership returns do not gate a successor.
A per-Task host manager controls only the assigned native host, while the native Main retains source and complete delivery ownership.
Native Task starts preserve existing settings unless the user or assignment requests supported changes.
Pass actual predecessor results and evidence to successor nodes.
Workgraph defines no scheduler, executor, or shared task store.

Main can use LaTeX when notation makes dependencies or readiness conditions clearer.
For example, let $i$ denote implementation, $t$ regression tests, $v$ verification, and $p$ publication.

$$
V = \lbrace i, t, v, p\rbrace, \qquad
E = \lbrace (i,v), (t,v), (v,p)\rbrace.
$$

Main can run $i$ and $t$ in parallel when their writes do not conflict.
Main starts $v$ after accepting both results and starts $p$ after passing checks and any required scan.
This example does not prescribe the same nodes for other goals.

The [Main contract](../skills/main-agent-contract/SKILL.md) owns node selection, dispatch, evidence acceptance, and reporting rules.
The [Worker contract](../skills/subagent-context/SKILL.md) owns bounded assignment execution and handbacks.
The [Delivery skill](../skills/delivery/SKILL.md) owns repository tracking, exposure scans, review, current-unit deferrals, integration, and owned cleanup.
The delivery skill's sequence and gates govern authorized repository delivery, and this design does not restate them.
Workgraph contributor reviews follow the scoped policy in [docs/reviews.md](reviews.md).

The [Claude Main reference](../skills/main-agent-contract/references/claude-code.md) supplies Claude Agent guidance.
The Codex Main reference uses native Codex delegation.
Cursor and Copilot discover the shared skills through their native loaders.

An agent prompt cannot grant tool permissions or enlarge the user's authorization.

## Support manual invocation

Users choose the role directly through the [host adapters](../README.md#install).
Main already routes task procedures, so a second routing skill would add a lookup without changing the decision.
Each role reads its own matching host reference at the start of its task unless fully loaded.
Other hosts retain their native tool mechanics while using the same role contracts.

Main supplies the Worker contract or its path in a [bounded assignment](../skills/main-agent-contract/SKILL.md#assignments).
A fresh Worker needs no Main context, and a fork that inherits Main's instructions gains no additional authority.
Starting a session or subagent alone loads neither role from Workgraph.

Main reads Delivery when repository changes or delivery require its procedures.
Inspection-only tasks do not require Delivery.
Main resolves the linked file from its loaded skill directory, regardless of the working directory.
No asset or helper script exists without a concrete output or repeated operation that needs one.

The [skill invocation settings](../README.md#skill-invocation) control skill loading, not role ownership or permissions.

## Verify delivery and behavior

The [verification map](verification-map.md) owns commands and evidence limits for source delivery and native behavior.
