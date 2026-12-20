# XplainVid skill for Claude Code

`skill/xplainvid/SKILL.md` teaches a coding agent to turn a brief into a rendered MP4 with XplainVid: list and
describe styles, choose one, write payload or project JSON, render with `tools/render.mjs`, QA the output with
ffprobe and frame grabs, and iterate.

## Install

Pick one:

```bash
# for every project on this machine
mkdir -p ~/.claude/skills && cp -r skill/xplainvid ~/.claude/skills/

# only for one project (commit it so collaborators get it too)
mkdir -p .claude/skills && cp -r skill/xplainvid .claude/skills/
```

Restart Claude Code (or start a new session). The skill loads when a request matches its description, for example
"make a 30-second launch video for our CLI" or "turn this into a vertical Short", or when you mention XplainVid.

If the skill is installed somewhere other than inside the XplainVid repository, tell the agent where the repo is,
or export `XPLAINVID_HOME=/path/to/xplainvid`.

## Requirements

- Node.js 20+
- Playwright with Chromium: `npm i --no-save playwright && npx playwright install chromium`
- ffmpeg (for MP4 output; `--frames-only` works without it)

## Update

Copy the folder again after pulling a new version; the skill reads style details live from the registry
(`--list`, `--describe`), so new styles work without editing the skill.
