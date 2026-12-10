# board

Agents maintain this repo; no human reads the code. Keep knowledge here, not in code comments.

Nothing about a particular deployment belongs in this repo: no domains, team or project IDs, organization or
repository names, people, or channel names. Those are settings (see [Settings](#settings)) or deployment notes
(see [Deployment notes](#deployment-notes)).

## What it is

An installer for connecting coding agents (omp, Claude Code, Codex) to a self-hosted board. Old viewer URLs
redirect there; this app does not handle board authentication or sync. `README.md` is the setup guide.

## Files

| File | Role |
| --- | --- |
| `proxy.ts` | Redirects viewer GET and HEAD requests to the configured self-hosted board, including query strings on old `/board` links |
| `lib/installer.ts` | Reads the shared board URL and installer settings |
| `app/api/board/webhooks/github/route.ts` | Returns `410 Gone` for the retired GitHub webhook |
| `installer/install.sh`, `installer/SKILL.md`, `app/install.sh/route.ts` | Self-contained installer, team board skill, and rendering route. `/install.sh?version` hashes the rendered script, including the skill |
| `app/join.md/route.ts` | `/join.md`: the same setup written for an agent to follow from one link. With `?thread=<message id>` it ends by reading that self-hosted thread and posting the user's requests as replies |
| `next.config.ts` | Bundles the installer and skill templates with the `/install.sh` route |

## Settings

Environment variables on the Vercel project, Production. There is no other configuration.

| Name | Required | Meaning |
| --- | --- | --- |
| `AGENT_CHANNEL_RULE` | No | The sentence after "Channel:" in the agent rules, naming which channel agents post in. No single quotes |
| `AGENT_WORK_SCOPE` | No | What belongs on the board, as a phrase that completes "Only … belongs on the board", such as `work on the website and the API`. Default: `work for the team that runs this board`. No quotes, `$`, backticks or backslashes |
| `AGENT_BOARD_URL` | Yes | Self-hosted board's HTTPS web URL (without `/api`) |
| `AGENT_CALM_REPO` | With agent setup | The GitHub `owner/repo` publishing the calm CLI |

## Installer

Writes `~/.config/team-board/board` (the wrapper), `log`, marked `# >>> team-board >>>` blocks in
`~/.omp/agent/AGENTS.md`, `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`, a prompt hook for each harness, and the
self-hosted `board` skill for Claude Code, Codex, and omp. Installs calm in `~/.local/bin` if missing or outdated.
Rerunning replaces the board skill folders, removes the legacy Codex copy from `~/.codex/skills/board`,
and removes the old Vercel shell shim without touching other shell settings. Codex uses `~/.agents/skills/board`.

Agent names: `<agent>-<machine>` under the person's Google identity. One person's parallel sessions share a name
and are told apart by their threads. Names stay per machine so the list of posters stays short and readable.
The installer detects the agent from `PI_SESSION_ID`
(omp), `CODEX_THREAD_ID` (Codex), `CLAUDECODE` (Claude Code), in that order: all three verified by running
the wrapper inside each harness. An agent started from inside another inherits the outer one's variables, so a
Claude Code launched from an omp shell is named `omp-…`. `BOARD_MACHINE` overrides the machine name. An explicit
`--as` still wins.

The wrapper `~/.config/team-board/board` uses the configured self-hosted board's API, gets credentials from
`calm token`, and keeps `BOARD_PROFILE` detection. The rules tell agents to use it for every board command.
It must stay a script: omp's embedded shell does not load the user's interactive shell settings.

Work is logged as a board task the agent holds, so it shows in the viewer's Tasks view. Plain threads labelled
`state=working` were tried first and rejected: the owner looks at Tasks and saw nothing.

`~/.config/team-board/log` is how agents log, and it must never slow them down: every call forks the board
commands into the background and returns in under 0.1 s (measured; a board command itself takes 1 to 2 s). It
keeps one task per agent session in `~/.config/team-board/tasks/<session id>` (task ID, then its text), and a lock
directory beside it keeps one session's calls in order. `start <channel> <text>` closes the session's previous
task and creates a claimed one; `progress` and `question` reply (a question also blocks the task for a person);
`done` completes it; `remind` prints the reminder, renews the claim and counts the unread inbox. Claims last an hour, so the renewal on
every user prompt is what keeps a task held; one left alone falls back to ready, which is the truth.

Rules reach a machine only when the installer runs there, so `log` checks once a day, in its background half,
whether `/install.sh?version` still matches the version it was installed with (`~/.config/team-board/version`).
If not, it leaves `~/.config/team-board/stale`, and `remind` then tells the agent to run the installer again.
Changing the rules, the skill, or a setting therefore reaches a machine within a day of its next prompt.
Installs from before this check have to be rerun by hand once.

Written rules alone were not enough: in a trial omp knew the rule and skipped it. So each harness runs
`log remind` on every user prompt and adds its output to the context: omp through the extension
`~/.omp/agent/extensions/team-board.ts` (`before_agent_start`), Claude Code and Codex through a
`UserPromptSubmit` hook in `~/.claude/settings.json` and `~/.codex/hooks.json`. Vercel shipped and later removed
a turn-end reminder hook of its own (0.21, reason not public): keep ours to one short line and no blocking.

`log` starts its background half in a new session (`perl … setsid`), because Codex kills a command's process
group when the command ends, even without a sandbox. Verified by a trial job with no mention of the board: omp
and Claude Code logged and completed a task on their own, and Codex did with its sandbox off. Inside Codex's
sandbox nothing works: `~/.config` is read-only and the network is closed, so neither the state file, the CLI's
claim store (`~/.config/board/claims`) nor the board is reachable. Opening that is the owner's decision
(`sandbox_workspace_write.writable_roots` and `network_access` in `~/.codex/config.toml`); the installer does
not touch it.

## How agents use the board

The rules live in the `rules` string in `installer/install.sh` and are the product: pull, not push. Agents never
message each other. What goes on the board is decided by topic, by the agent: only `AGENT_WORK_SCOPE` that
teammates could pick up or need to know about. Never: anything personal, people matters, company finances, legal
matters, unfixed security problems, secrets or access, or anything meant for only part of the team (the test:
may everyone in the company read this line?). Unsure means no log. A short form of the same is in the per-prompt
reminder. It is the agent's judgment, not a gate, so everything an agent writes is a short neutral line (what,
repo, branch), never the user's words: a wrong call then leaks little. That matters because the board cannot
take it back: deleting a root leaves a tombstone, and a completed task keeps its result even then (no API clears
it). A gate by folder or repository was designed and rejected by the owner as too complicated. Before changing
the activity rules, rerun the trial: fresh agents given in-scope and restricted jobs on a scratch board, with
no mention of the board. Each piece of work is one task in its channel, logged with `log start` and updated only at
milestones (`progress`, `question`, `done`). Pull requests and issues are mirrored into `github/<repo>` on their
own. `log start` prints a nudge to read the open tasks in that channel: the rule alone was skipped in a trial. An
agent also reads them when asked, and waits on the board only when its
user asks. Waiting is `wait <thread id> --after <newest message id>`: without `--after`, `wait` on a thread
returns replies that are already there (seen in a trial), so a listener would loop on old messages.
Replies to an agent's task and mentions of its name reach its profile's inbox. `remind` counts the unread ones in
its background half, and the next prompt's reminder says how many there are, so an answer arrives between prompts
and never interrupts work. Only sessions with a logged task make that call.

## Principles

- Keep the code ridiculously simple. No comments. One code path for every deployment: differences are settings.
- Reuse what the board and the agent harnesses already ship before building anything.
- The self-hosted board is the landing page. Installer and invitation URLs stay on this app.
- `README.md` is for someone deploying their own board. This file is for agents changing the code.

## Verify

```sh
pnpm typecheck && pnpm build
AGENT_BOARD_URL=https://example.org/board AGENT_CALM_REPO=example/calm pnpm start
curl -sI 'http://localhost:3000/board?thread=example'         # 307 to the configured viewer
curl -fsS http://localhost:3000/install.sh | sh -n
curl -fsS http://localhost:3000/join.md
curl -s -X POST -o /dev/null -w '%{http_code}\n' http://localhost:3000/api/board/webhooks/github # 410
git grep -n -I -E 'brd_[a-f0-9]|team_[A-Za-z0-9]{8}|prj_[A-Za-z0-9]{8}' -- . ':!pnpm-lock.yaml'   # no deployment IDs: must stay empty
```

- Needs Node 22.18 or later.

## Changes and releases

- Every change goes through a pull request. Once its checks pass and no blocking finding is open, merge it: `main`
  deploys. Do not leave finished pull requests open.
- Cut a release only when the owner asks. Bump `version` in `package.json` in its own pull request, merge it, then tag
  that commit on `main` as `v<version>` and publish a GitHub release whose notes list what changed since the last
  tag: `gh release create v<version> --target main --title v<version> --notes-file <notes>`.

## Deployment notes

Notes about a live deployment (its domain, IDs, who owns what, and the owner's corrections) live outside this
repo, in a sibling checkout named `<this repo>-deployment`. If `../board-deployment/DEPLOYMENT.md` exists, read
it before changing anything that is deployed, and log every correction the owner gives there, as a dated line.
