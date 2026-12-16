# Workgraph contributor reviews

Use this policy for Workgraph pull requests.
For publication and merge steps, follow the [pull request procedure](../skills/delivery/references/pull-requests.md).

## Select useful review coverage

Choose reviewers and checks based on the risks of the change and the user's requirements.
Prefer independent review for substantial instruction, runtime, or packaging changes.
Add a reviewer when their expertise covers a gap in the current review.
Run independent reviews concurrently when they are ready and their work does not conflict.
Reviews can precede or follow publication if they cover the complete candidate being delivered.
Give reviewers that candidate, acceptance criteria, affected consumers, and validation evidence.
Preserve required checks, repository protections, and explicit review requirements when adapting the process.

## Assign reviewer scope

Cover correctness, instruction ownership, portability, and safety where the change affects them.
Use host-specific review or execution evidence for changes whose behavior depends on that host.
Report native behavior as unverified when the required host evidence is unavailable.
Do not label a model alias in another host as a native Codex session.
Use the requested review method within the scope of your authority.
State which host behavior the evidence can verify.

## Verify and record findings

Reproduce each finding or verify it against the source and requirements before accepting it.
Use independent verification when a finding's uncertainty or impact warrants it, or the task explicitly requires it.
Record findings, dispositions, coverage limits, and actual review timing in the PR description, comment, or formal review.
Preserve completed valid reviews without claiming retroactive coverage or concurrency.
