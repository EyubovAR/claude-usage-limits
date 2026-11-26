# usage-limits

A Claude Code mod that shows how much of your plan's usage you have spent, right above the prompt box.

- **5-hour limit**: a thin bar that fills as you use it (blue, yellow from 70%, red from 90%), the percentage and the time until it resets.
- **Weekly limit**: hover the bar to see it, with its reset time.

The numbers come with each reply from the server, so the bar appears after the first reply in a chat. The mod remembers the last reading, so new chats show the bar straight away. It shows only on a Claude Pro or Max subscription, not with an API key.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install usage-limits --marketplace EyubovAR/claude-usage-limits
```

Answer `y` to add the marketplace, then pick a scope (user scope loads it in every session).

From a shell:

```
claude plugin marketplace add EyubovAR/claude-usage-limits
claude plugin install usage-limits@claude-usage-limits
```

In the Claude desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `EyubovAR/claude-usage-limits`, then **Add plugin**.

### In a project (also for cloud sessions)

Add this to the project's `.claude/settings.json` so every session in that project, cloud ones included, loads the mod:

```json
{
  "extraKnownMarketplaces": {
    "claude-usage-limits": {
      "source": { "source": "github", "repo": "EyubovAR/claude-usage-limits" }
    }
  },
  "enabledPlugins": {
    "usage-limits@claude-usage-limits": true
  }
}
```

## Files

- `hooks/register.tsx`: the mod
- `tests/hint.test.tsx`: tests, run with `claude plugin test .`
