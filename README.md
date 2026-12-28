# claude-pixel-office

A pixel-art office beside your chat in Claude Code. When Claude starts an agent, someone sits down at a desk and gets to work.

![A pixel-art office with agents at their desks and in the break room](preview.gif)

- Each running agent takes a free desk, with its name on the wall
- When it finishes, it goes to the break room for two minutes, then leaves
- The top floor is your main session. The servers blink while anything is running
- Hover a room, or press a name, to read the task
- With more than eight agents at once, the others wait in the lobby until a desk is free
- In a terminal, the same information appears as a short list

It works with any agent, including your own. The same agent always looks the same while it is there.

## Install

In a terminal session of Claude Code:

```
/plugin install pixel-office --marketplace mustashar-dz/claude-pixel-office
```

In the desktop app: **+** next to the prompt box, then **Plugins**, **Add marketplace**, and enter `mustashar-dz/claude-pixel-office`.

Then type:

```
/office
```

## What it reads

The mod sees the type, the short description and the status of each agent in your session. It keeps them in the session only. It reads no file, changes nothing Claude does and sends nothing anywhere.

Agents started by a workflow may not appear if they were already running when you opened the office.

## Change it

| File | |
|---|---|
| `hooks/art.ts` | The building, the furniture and the people, as plain rectangles |
| `hooks/office.ts` | Who sits where, and for how long |
| `hooks/register.tsx` | The pane and the events |

```bash
claude plugin validate .
claude plugin test .
claude --plugin-dir .
```

Mods are a recent part of Claude Code. If the office does not open, update Claude Code first.

<div dir="rtl">

## بالعربية

مكتب مرسوم بالبكسل بجانب المحادثة في Claude Code. كلما شغّل Claude وكيلًا جلس شخص إلى مكتبه وبدأ العمل، وعندما ينتهي يستريح دقيقتين ثم يغادر. بعد التثبيت اكتب ‎`/office`‎.

</div>

## License

MIT. Made by [Mustashar](https://mustashar.org), Algiers. This is an independent project, not an Anthropic product.
