# blood-tailwind

A [Blood](https://github.com/anomalyco/blood) library (`package.blood` + `.blood` files): Tailwind CSS 4's compiler ported to Blood, so a deriver checks classes and generates their CSS when the program compiles. Every utility, variant and stylesheet at-rule is ported, and what Tailwind's CLI has Lightning CSS do for browsers (`browsers.blood`).

## Skills

Follow the `zen-of-projects` Skill. Also:

- For the Blood language, standard library and CLI, follow `blood`.
- For design, domain modeling, effects and testing strategy, follow `zen-of-james`.

`zen-of-projects` and `zen-of-james` come from the `skills` MCP server, `blood` from the `blood-skill` server (see "MCP"). Read the relevant ones before working. `blood guide`, `blood guide std` and `blood guide list` cover the language locally.

## MCP

Declared in `.mcp.json` (Claude Code, approved in `.claude/settings.json`) and `.kiro/settings/mcp.json` (Kiro):

- `skills`: James Ward's Skills.
- `blood-skill`: the `blood` Skill for the pinned toolchain.

Tools may be deferred: load them with ToolSearch.

## Build, test and dev

Full validation:

```sh
blood pkg fetch && blood check && blood lint && blood test
```

No tests are gated, paid or need Docker. `golden_tests.blood` checks the port against Tailwind's own output in `fixtures/`, byte for byte, and `browsers_tests.blood` against Tailwind's CLI output (Lightning CSS); `TW_ONLY=root,… TW_BUILD=name,… TW_SHOW=N` narrows them and shows differences.

## Updating Tailwind

The port follows one Tailwind CSS release (`tailwind.version()` in `stylesheets.blood`). A new release is a dependency update: `tools/update-tailwind.sh [VERSION]` (default the latest; needs git, Node and Python 3) fetches it, regenerates what's made from it (`stylesheets.blood`, `property_order.blood`, `legacy_theme_default.blood`, `fixtures/`) and lists the changes to Tailwind's compiler since the port's version. Port those into the `.blood` file that ports each TypeScript file (its first lines name it) until `blood test` passes. The golden tests show what's still different.

## Maintenance routine

`.factory/MAINTENANCE.md`, run by a scheduled routine.

## Exceptions

None.
