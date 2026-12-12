# Tactile theme for Claude

A theme for the Claude desktop app. Your chat sits on a dot-matrix screen that lights with what Claude is doing: dim clouds when it is idle, a green scan line while it works, yellow rings when it is waiting on you, and a red band when a turn fails. The bubbles are rounded at Claude's own radius, in two finishes, Aluminium for light mode and Graphite for dark. From 1 December to 6 January snow falls on the screen.

Free and open source, from [Tactile UI](https://tactileui.dev).

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install tactile-themes --marketplace cipriantitire/tactile-claude-theme
```

Answer `y` to add the marketplace, then pick a scope (user is the first one).

From a shell:

```
claude plugin install tactile-themes --marketplace cipriantitire/tactile-claude-theme
```

In the desktop app, click + next to the prompt box, then Plugins, Add marketplace with `cipriantitire/tactile-claude-theme`, then Add plugin.

## Use

Type `/look` to see what this session shows.

| Command | What it does |
| --- | --- |
| `/look screen` | The dot-matrix screen (the default) |
| `/look bubbles` | Only the rounded bubbles, on the app's own background |
| `/look both` | The screen and the bubbles |
| `/look off` | The app's own look for this session |
| `/look mint`, `ice`, `lilac` or `#hex` | Lights this session's screen in that colour |
| `/look project` | Takes the colour from your project's design tokens |
| `/look plum gold`, `/look dark lime` | Two colours: the screen takes the first, your messages and the screen's glints the second (`dark` leaves the screen untinted) |
| `/look default off` | Sets the look new sessions start with |
| `/look snow off` | Turns the December snow off for this session |

`/look` is answered by the mod's own hook on `command.run`, which handles only `/look`: it reads the words after it, changes this session's look or colour (or, with `default`, the look new sessions start with), and replies with one line saying what it set. It runs no other command.

Each session keeps its own look and colour, so two windows tell apart at a glance. To pin a project's colour, add `.claude/tactile-look.json` with `{ "color": "#2f86eb" }`.

The screen moves, so it uses some processor while the window is open. Turn on reduced motion in your system settings, or type `/look bubbles`, for a still look.

## Licence

MIT, see [LICENSE](LICENSE). `hooks/make-colors.js` and `hooks/make-colors.d.ts` are copied from Claude Code's theme kit, as it asks themes to do, with its packed colour strings written out as plain lists of the same hex colours, and some internal names and one word in four error messages renamed, and are not covered by this licence.
