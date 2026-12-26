Clyde 3.8.0 makes **Funny Clyde** the third story type in Step 1, beside **Photorealistic** and **Ricks**.

## Step 1: three story types

Step 1 asks "Which story type do you want to create?" and waits for the answer:

1. **Photorealistic**: true stories and facts, set in a lifelike 3D world with inked stick figures.
2. **Ricks**: comic fables in a painted storybook world, with the bridge, the rival cast, crowds, ducks and exaggerated acting ([guide](https://github.com/EyeScreamCake14/gwyn-studio/blob/clyde-v3.8.0/.claude/skills/clyde/references/ricks.md)).
3. **Funny Clyde**: true stories and facts told for laughs. Each story has an absurd true question, one wrong guess, a stick-figure onlooker who acts out most facts, and a true pun to finish ([guide](https://github.com/EyeScreamCake14/gwyn-studio/blob/clyde-v3.8.0/.claude/skills/clyde/references/funny-clyde.md)).

Funny Clyde researches, times and sources its stories the same way Photorealistic does, and builds the same photoreal world. Start a board with `facts.mjs init pitches.json --funny`. A story where anyone was killed or injured stays in the standard format, unless the user still insists after hearing why.

## Also in this release

- **Renderer fixes from 3.6.5 to 3.6.7:** cascaded shadows on shared materials, the inked cast keeps its drawn colours after tone mapping, and optional steady shadows during slow zooms.
- **3.6.4:** the hand-evidence fingerprint fix.
- **One board helper for all three types:**
  - `init` takes `--general`, `--funny` and `--ricks`. `--ricks` must be used on its own.
  - A Ricks board refuses Funny Clyde.
  - A Funny Clyde selection refuses the Ricks starters.
  - Boards saved before 3.7.0 still read as Photorealistic.

## Checks

- All 99 skill tests pass.
- Fresh projects pass their own checks:
  - portrait starter: 208 of 208;
  - Ricks sample: 218 of 219, with one test skipped by design;
  - Ricks worked example: 222 of 222;
  - classic 2D examples: 27 of 27.

## Install

The skill is already in this repository at `.claude/skills/clyde`, and Codex finds it through `.agents/skills/clyde`. The attached `clyde-3.8.0.zip` holds the same 205 files (229 entries with folders) in a `clyde/` folder, for installing elsewhere.

SHA-256 of `clyde-3.8.0.zip`: `1e2b35adf2d48ba227a53ff95cdf31798f797adfa3f6176c1f320fb30bd7362b`

The [full changelog](https://github.com/EyeScreamCake14/gwyn-studio/blob/clyde-v3.8.0/.claude/skills/clyde/CHANGELOG.md) covers 3.6.4 to 3.8.0.
