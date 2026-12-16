# Workgraph in Cursor

## Install locally

Clone Workgraph into Cursor's local plugin directory.

```sh
mkdir -p ~/.cursor/plugins/local
git clone https://github.com/ririnto/workgraph.git ~/.cursor/plugins/local/workgraph
```

Run `Developer: Reload Window` from Cursor's Command Palette.
Open Customize and confirm that Workgraph's skills appear.

If the local copy does not appear, check the [native manifest](../../.cursor-plugin/plugin.json) and the path you cloned.
The [local plugin guide](https://cursor.com/docs/plugins#test-plugins-locally) explains local import controls and marketplace precedence.
Use the actual checkout inside the local plugin directory because Cursor rejects symlinks to repositories outside it.

## Install through a team marketplace

A team administrator can import this repository through Dashboard, Plugins & MCPs, Add Marketplace, then Import from Repo.
Use `https://github.com/ririnto/workgraph` as the repository URL.
Choose the intended access and installation mode.

Team members can then open Customize, find Workgraph in the team marketplace, and select Install.
Cursor's [marketplace guide](https://cursor.com/docs/plugins#add-a-team-marketplace) describes the required plan and administrator controls.

For import failures, compare the [catalog](../../.cursor-plugin/marketplace.json) with the [plugin reference](https://cursor.com/docs/reference/plugins).

## Start a task

Type `/` in chat and select the installed [skill](../../README.md#skill-invocation) for the task.

```text
/development Fix the parser's escaped-quote bug and verify the original trigger.
```

Use `/delivery` to review an existing change.
Cursor honors the [manual invocation setting](https://cursor.com/docs/skills.md) in each skill.

## Update

For a local installation, update the checkout you cloned.

```sh
git -C ~/.cursor/plugins/local/workgraph pull --ff-only
```

If the branches have diverged, preserve local changes and resolve the divergence before updating.
After a successful update, reload the Cursor window.
For a team marketplace, refresh its repository source in the dashboard and use the installed plugin's update controls.
See the [verification map](../verification-map.md) for the package checks maintained by this repository.
