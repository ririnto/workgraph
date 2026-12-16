# Workgraph in GitHub Copilot

## Install through Copilot CLI

Add the marketplace, install Workgraph, and confirm that it appears in the plugin list.

```sh
copilot plugin marketplace add ririnto/workgraph
copilot plugin install workgraph@workgraph
copilot plugin list
```

If you want to enable a disabled installation, run `copilot plugin enable workgraph@workgraph`.
Start a new session after installation.

These commands follow GitHub's [installation guide](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/plugins-finding-installing).
When troubleshooting discovery, check the [marketplace entry](../../.claude-plugin/marketplace.json) and [OpenPlugin manifest](../../.plugin/plugin.json).
The [CLI plugin reference](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-plugin-reference) and [VS Code authoring reference](https://code.visualstudio.com/docs/agents/reference/agent-plugin-reference) document that format.

## Use the shared skills

Select the [skill](../../README.md#skill-invocation) for the task with a slash command.

```text
/development Fix the parser's escaped-quote bug and verify the original trigger.
```

Use `/delivery` to review an existing change.
The [VS Code agent skills guide](https://code.visualstudio.com/docs/copilot/customization/agent-skills) documents the manual invocation setting.

Use `copilot skill list` to inspect available skills.
To check a development checkout without installing it, run `copilot --plugin-dir ./ skill list --json` from its root.

Project or personal skills with the same name can take precedence over plugin skills.
Check the selected skill's source path if instructions differ from the installed Workgraph package.

## Other Copilot surfaces

VS Code and the Copilot app install plugins through Customize.
Copilot cloud uses repository plugin settings.
Follow the [surface-specific plugin documentation](https://docs.github.com/en/copilot/concepts/customizations/plugins) for installation controls.

The shared package supplies skills.
Each surface controls available tools, delegation, and permissions.

## Update

Use the marketplace-qualified name from `copilot plugin list`.

```sh
copilot plugin update workgraph@workgraph
copilot plugin list
```

Start a new session and confirm the installed version.
See the [verification map](../verification-map.md) for the package checks maintained by this repository.
