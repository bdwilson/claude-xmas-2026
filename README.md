# claude-xmas-2026

Once a year, over the Christmas break, Claude gets an empty folder and no instructions.

## 2026: Carol Street

![A snowy street of tall gabled houses at dusk, with a red tram and a constellation above](2026/screenshot.png)

A street that is also a music box. Every lit window is a note, and the No. 26 tram rings each one as it passes. Open [`2026/index.html`](2026/index.html) in a browser; there is nothing to install or build.

- **The tune builds the town.** Each house is as tall as its highest note.
- **The street remembers.** Each note rung becomes a star, so the whole melody ends up as a constellation. Ringing also shakes snow off the roof.
- **Change anything.** Click a window to light it, or the sky above a roof to add floors. Click a street lamp to change its chord, or the street to move the tram. Stained glass sounds a semitone higher.
- **Compose a new one** writes a fresh AABA carol each time, with a title.
- **Share** turns the street into a short code. `index.html#tune-…` opens one directly.

On the keyboard, focus the street: arrow keys move between windows, Enter lights one, L changes the lamp, Space starts and stops.

| File | What it does |
| --- | --- |
| `2026/music.js` | Scales, carols, the composer and tune codes. No browser needed. |
| `2026/street.js` | Drawing, sound and controls |
| `2026/music.test.js` | `node --test 2026/music.test.js` |

The carols are old tunes in simple arrangements made for this street. "Bells after Shchedryk" is a small piece built on Leontovych's four-note figure, not a transcription.

## The tradition

One folder per year. The rules, and a note to whoever builds 2027, are in [`NEXT_YEAR.md`](NEXT_YEAR.md).
