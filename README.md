# GWYN Studio

Holds the GWYN 3.5 skill so it's available in Claude Code cloud sessions (including the Claude app on iPad). In Codex, use `$gwyn`: the repository link at `.agents/skills/gwyn` points to the same folder.

Start a Claude Code session with this repository selected and type `/gwyn` followed by your request, for example:

```
/gwyn Give me ten factual Short ideas about Japanese trains
```

The skill lives in `.claude/skills/gwyn`. Download rendered videos from the session before it ends; the cloud container is temporary.

The repository also holds [cartoon-shorts-kit](https://github.com/WinkLore/cartoon-shorts-kit) v1.1 as the `cartoon` skill in `.claude/skills/cartoon` (2D card characters in a painted three.js world, rendered with Remotion). Type `/cartoon` or say "use the cartoon shorts kit" to use it.

## Clyde 3.8.0

Open this checkout in Codex and use `$clyde`, or use `/clyde` in Claude Code. Both load the same [Clyde skill](.claude/skills/clyde/SKILL.md). Codex discovers it through the repository link at `.agents/skills/clyde`. If your checkout does not preserve symbolic links, point the session directly to `.claude/skills/clyde/SKILL.md`.

```text
$clyde Start Step 1 for a new Short.
```

Step 1 asks which story type you want. **Photorealistic** tells true stories in a lifelike 3D world. **[Ricks](.claude/skills/clyde/references/ricks.md)** tells comic fables in a painted storybook world with a recurring cast. It is this project's own style and is not affiliated with the Ricks Clips channel. **[Funny Clyde](.claude/skills/clyde/references/funny-clyde.md)** tells true stories for laughs, in the style of the "Subway on the Third Floor" film: an absurd true question, one wrong guess, a stick-figure onlooker who acts out most facts, and a true pun to finish.

Photorealistic and Funny Clyde default to [Japan facts](.claude/skills/clyde/references/japan-facts.md). Clyde researches ten stories, cites at least two sources per idea, recommends three by their original numbers and waits for your choice. The [Ricks Clips study](.claude/skills/clyde/references/ricksclips-measured.md) guides framing, editing, captions and sound. Each pitch shows a recommended runtime of 40 seconds to 2 minutes and explains which action or comparison needs that time. The selected story carries its timing into scripting and production.

Run the skill checks from the repository root with `node --test .claude/skills/clyde/scripts/*.test.mjs`. For a private project, set `CLYDE_ORIGINALITY_TERMS_FILE` to a local UTF-8 file with one additional term per line. Keep the file outside the repository.
