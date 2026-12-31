# JEO Editor: progress

Written in simple words. Updated after every working step.

## Where we are
- **Phase 0 (test OpenCut Classic on this laptop): done.**
- **Phase 1 (make it mine): done.**
- **Phase 2 (my style tools): done.**
- **Phase 3 (Claude inside): done.**
- **Phase 4 (extras + polish): "Open in CapCut" built; needs your check in CapCut.**

## How to start the editor
Double-click **JEO Editor** on your Desktop (there is a copy of the shortcut in
`C:\Users\Admin\Documents\JEO Video Editor\`). The first start takes about 15 seconds.

## Phase 1: what was done (12 Nov 2026)

| Item | Result |
|---|---|
| Website pages, login, database, analytics | Removed. The app opens straight into your last project (or a new one). |
| Desktop app | Works. Electron window with its own icon and a Desktop shortcut. |
| Defaults | New projects are 1080×1440, 30 fps. They no longer copy the first clip's size or frame rate. |
| Clip framing | A clip put on the main track is zoomed to fill the frame automatically (1.333× for a 9:16 clip). |
| Default text | LEMON MILK Bold, white, black outline, centred, size 4.2 (about 67 px on 1080 wide). |
| Text outline | New settings: Outline on/off, Outline Color, Outline Thickness (in % of the text size, default 14). |
| LEMON MILK | In the font list, and shipped inside the app so it works even if the font is not installed. |
| Name, logo, colours | "JEO Editor", own logo (▼ tag above a caption bar), dark theme, violet accent. |
| Accent colour picker | The round colour dot at the top right: 8 presets or any colour. Your choice is remembered. |
| Layout | Top toolbar: AI · Media · Audio · Captions · Tags · Freeze · Effects · Endings · Stickers · Subtitles · Settings. Below: options (left), properties (middle), phone preview (right), timeline (bottom). |
| Save / open projects | Every project is also saved as a real folder: `JEO Video Editor\projects\<name> [id]\` with `project.json` and a `media` folder holding the clips. If the app's own storage is ever lost, projects come back from these folders. Menu (logo, top left) → "Show project folder". |
| Export | Saves straight into `JEO Video Editor\output\` and never overwrites (adds `_v2`, `_v3`…). A message shows the file name. |

### Tests run in the desktop app
- Import clip → timeline → add default caption: correct defaults, screenshot in `output\phase1-proof\`.
- Close and reopen: project and clip are still there.
- Brand-new app profile: the project was restored from its folder on disk.
- Playback: about 58 screen frames per second, real time (Phase 0 developer mode: about 20).
- Export 32 s, 1080×1440, 30 fps: about 28 seconds, with picture and sound.
- Preview sound: plays. Clips with HE-AAC v2 sound (common on Douyin/TikTok downloads) use a backup decoder; the first play of such a clip may start a moment late.

## Phase 2: my style tools (12 Nov 2026) — built and tested, waiting for your OK

**Restart JEO Editor to see these** (close the window, open it again from the Desktop).

| Category | What it does |
|---|---|
| **Captions** | Click a preset to add it at the playhead, then type: Scene text `*ACTION*`, Narrative (2 lines), Quoted beat `"BEAT"`, Dialogue, Speaker + action (`NAME:` small over `*ACTION*`), Twist line (`BUT THEN...` / `UNTIL...`). Button: **Snap texts to cuts**. |
| **Tags** | ▼ Identity tag (label with a see-through triangle, part of the text so it moves with it), Feeling tag, ↗ Arrow, ↗ Arrow + phrase, ↗ Arrow + dark spotlight. Triangle-vs-arrow rule is written in the panel. |
| **Freeze** | "Add freeze": holds the picture under the playhead (default 2.0 s), moves everything after it later, keeps the clip's framing. One undo. Optional sound from `assets\sound-effects`. |
| **Effects** | Pop-up on the selected text (30% → 115% → 100% in 0.2 s), Colour flash, Red colour flash, Blur shake, Colour split. They are normal timeline pieces: move, trim, delete, undo. |
| **Endings** | 😂 Funny / ❤️ Sweet: playhead on the last cut, one click → 0.3 s blurry shake → emoji fades in 45% see-through and grows 1/3 → 2/3 → 5/6 of the width → colour split from 0.6 s. Uses `assets\emoji\laugh_yours.png` / `heart.png`. |
| **:29 end** | In Endings: shows the length in seconds:frames, with "Trim to …" and "Extend to …" buttons. |
| **Audio** | Lists `assets\music` and `assets\sound-effects`. Music starts at 0:00, is cut to the video, with a speed choice (1× / 0.9× / 0.8× / 0.7×). Sound effects land on the playhead. |
| **Every text** | A line that is too long is shrunk automatically so it never runs off the screen. |

### Tested in the desktop app
One run on the HIDING MONEY clip: freeze at 1.33 s (2.0 s), ▼ HUSBAND + scene text with pop-up,
colour flash, speaker + action, arrow + spotlight, 😂 ending, trim to :29 (34:24 → 33:29), snap.
All steps succeeded and the export shows them. Export: 33.97 s in about 30 seconds.
Files: `output\PHASE2_style_test.mp4`, pictures in `output\phase2-proof\`.

## Phase 3: Claude inside (12 Nov 2026) — built and tested, waiting for your OK

**Restart JEO Editor to see this** (close the window, open it again from the Desktop).

| Part | What it does |
|---|---|
| **AI chat** | Click **AI** (top left): a floating chat opens; click again to hide it. Type what you want. Claude edits the timeline and each step shows as a small line ("Cutting the clip", "Adding a text: HUSBAND"…). "Stop" cancels, "New chat" starts fresh. The chat is saved in the project folder (`chat.json`) and comes back when you reopen the project. |
| **Uses your Claude subscription** | The chat runs Claude Code in the background (no API key, no extra cost beyond your normal usage). It is only allowed to use the editor's tools: no files, no internet, no commands. |
| **Knows your style** | It is given `style\your-style.md` plus a short rule sheet (`apps\jeo-desktop\ai-instructions.md`) every time. |
| **Claude can see** | It looks at frames of the raw clip and of the edit before placing things, and checks afterwards. |
| **Undo** | Everything Claude does is a normal edit: Ctrl+Z works, or tell Claude "undo that". |
| **Auto-follow tags** | Tags → "Make selected tag follow the head": put the tag on the head at its first frame, select it, click. It tracks what is under the tag through that clip (OpenCV) and writes position keyframes you can still drag. Claude can do the same. Not on a freeze. |

### The HIDING MONEY test
A fresh project with only `before.mp4`. In the chat: the storyline in a few sentences and "build the
whole edit in my style, about 22 seconds, intro freeze with HUSBAND, the texts, a colour flash on the
scare, and the funny ending". Result after about 3 minutes, with no help:
- 21.967 s, 659 frames, ends on :29 — the same length as your `after.mp4`.
- 1.33 s intro → 2.0 s freeze with ▼ HUSBAND on his head + `*HIDING MONEY FROM WIFE*`.
- Texts: `SHE'LL NEVER KNOW...`, `"DOOR SLAMS"` + colour flash, `*HIDES THE EVIDENCE*` (pop-up),
  `LET'S GO CHECK`, `*SNEAKS OUT TO CHECK*`, `PLEASE, NOT HER` + `*SCARED*` (follows him),
  ▼ `HIS SON`, `*RELIEVED*` (follows him), `*HAPPY DANCE*`, `UNTIL...`, `"WIFE FOUND IT"`, `OHH NO` + 😂 ending.
- Files: `output\PHASE3_claude_built_HIDING_MONEY.mp4`, side-by-side pictures in `output\phase3-proof\`.

Differences from your edit:
- Claude kept more of the first room and cut less tightly there, so `LET'S GO CHECK` comes about 1.5 s later than in yours.
- It added one line of its own (`WHILE HIS SON PLAYS THE VIOLIN`) and said so.
- It used 1.03× speed everywhere; yours varies per shot (1.05× to 1.42×).
- No `?!` icon and only one colour flash (you have two).
- No music (the music folder is empty).
- Fair warning: your style file already describes HIDING MONEY in detail, so this test was easier than a brand-new clip will be.

## Round 2 of your feedback (12 Nov 2026, night)

| You said | What I found | Now |
|---|---|---|
| CapCut takes too long and sometimes doesn't open | Three of the six JEO drafts in CapCut were the old broken ones (made before the fix). CapCut tries to load those and never finishes. A good draft opens in about 8 seconds (timed: click to timeline ready). | The three broken drafts were **moved** (not deleted) to `output\_capcut-broken-drafts\`. New exports also carry a cover picture, so they are no longer black tiles in CapCut's list. Text size in CapCut is now right. |
| The AI should be a tab that switches with Media, not a floating box | — | **AI** is the first tab in the top row; the chat fills the left panel. A small dot shows on the tab while Claude is still working and you are on another tab. |
| Selecting a text should give me more options for that part | — | Quick options at the top of the text's settings: **Place** (Centre / On the head / By the speaker), **Style** (▼ Triangle, Pop-up, Follow the head), **This moment** (Fit to its scene, Flash here, Freeze here). |
| Timeline pictures only show the start of the video | The original editor repeats the video's first frame on every clip. | Each clip shows pictures from its own part of the video, following its trim and speed. |
| I can't hear the video's sound | The cut tool muted the clip's own sound by default (your finished videos replace it with music). With no music, that was silence. | Clips keep their sound. Projects that were muted this way are fixed once, automatically, when opened. The speaker icon on the track still mutes it when you want. |
| I need a projects section; new project should open empty | The list page existed but was hidden in the logo menu. | **Projects** button at the top left: saves, shows all projects, click one to open it, **New project** starts an empty one. |

Tested in a test window: sound plays (real signal), 57 filmstrip tiles with 35 different pictures,
AI tab has the chat box and no floating box, all nine quick options show on a selected text,
Projects button present. Picture: `output\round2-proof\`.

**Not checked by clicking:** the nine quick options (only that they appear), the Projects list
flow, and typing in the AI tab. The CapCut timing is one measurement of one draft.
## Fixes after your first try (12 Nov 2026, late)

**Restart JEO Editor to see these.** From now on the app tells you itself: see "Update popup".

| You reported | What was wrong | Now |
|---|---|---|
| "Open in CapCut" made a project that would not open | CapCut 9.x keeps each project's timeline in a `Timelines` folder with an index. The draft only had the two main files, so CapCut listed it but could not load it. | The full layout is written. **Checked for real:** CapCut 9.7 opened `JEO New project (2)` with the cuts, speeds, freeze, texts in LEMON MILK, the 😂 overlay and 21:29 length (`output\phase4-proof\draft_open_in_capcut.jpg`). Text came out about 30% too big; the size conversion is corrected but that correction is not re-checked in CapCut yet. |
| Text clips on the timeline only coloured under their label | A layout quirk of this app's engine shrank the colour to the label. | Clips are coloured along their whole length. |
| "The script is not following the script I did" | In the test I gave Claude only a storyline, so it wrote its own lines, added one, and used its own cuts and speeds. | New project **HIDING MONEY - your script**: your cuts and per-shot speeds, your 16 texts at your times and places, `?!`, both colour flashes, pop-up, the 😂 ending, 21:29. Side-by-side with your `after.mp4`: `output\script-proof\`. And the in-app Claude now has a rule: when you give a script, use exactly your words, order and notes, add nothing, and list where each line went. |
| "Use the skills from my animator for the UI" | The animator used the **impeccable** design skill. | Polish pass done with it (below). |
| "Show when an update is available, like my animator" | — | **Update popup:** when a new version has been built while the app is open, a card appears bottom-right with what's new. "Update now" saves your project and restarts on it; "Later" leaves a small "Update ready" button. |

### UI polish (impeccable, "polish" for a tool-type app)
- Small hint text is brighter, so it is comfortably readable on the dark panels.
- Dark surfaces carry a little of your accent colour. The colour dot (top right) now also has **Panel colour: Grey / Soft / Deep**.
- Effect buttons use real icons instead of symbols; every category shows a tip when the mouse rests on it.
- Buttons respond on hover and press; keyboard focus shows an accent ring.
- Number box, drop-down, scrollbars, text cursor and selection follow the app's colours.
- The Export button is a plain accent button, the same shape as the others.
- Chat: Claude's step lines are quieter.

**Not done / to know**
- The three earlier broken CapCut drafts (`JEO New project`, `JEO HIDING MONEY - Claude edit`, `… (2)`) are still in CapCut. They are safe to delete there.
- The update popup was checked with a forced test, not by a real rebuild while your window was open.
- The in-app Claude's new script rule is written but has not been run on a script yet.
- On a narrow window the last categories (Subtitles, Settings) scroll out behind the project name.

**Rule for every future change (Claude):** add one plain line to the top of
`apps/web/public/whats-new.json`, then run `bun run build` in `apps/web`.
## Phase 4: extras (12 Nov 2026)

**Restart JEO Editor to see this.**

### "Open in CapCut" (button at the top right, next to Export)
Writes the current timeline as a **new** CapCut project called `JEO <project name>` and tells you
what to do next. Your existing CapCut projects are only read (one is used as the pattern for
CapCut's format); none is changed, and CapCut's own index file is not touched.

| Carried over | Not carried over (the button lists these each time) |
|---|---|
| Cuts, clip speed, zoom and position per shot | Pop-up animation on texts |
| Freeze frames (as still pictures) | Tags that follow a person (placed where they start) |
| Every text: words, time, position, size, LEMON MILK, outline | Colour flash, blur shake, colour split |
| ▼ identity tags (as the label with a ▼ line under it) | The growing/fading of the ending emoji (placed as a still) |
| The ending emoji (as a see-through still on top) | Arrows and spotlights |
| Music and sound effects, with speed and volume | |

**Status: fixed and opened in CapCut 9.7 (see "Fixes after your first try" above).** The paragraph below describes the first, broken attempt. In the test it wrote
`JEO New project` (9 clips, 16 texts, emoji overlay; all internal links valid) into CapCut's
project folder. CapCut was open with one of your projects at the time, so it was not restarted.
**To check:** close CapCut, open it again, and open `JEO New project` from its home screen.
If it does not appear or looks wrong, tell Claude what you see.

**Warning:** CapCut can change its project format in any update (tested with 9.7). If the button
stops working after a CapCut update, that is why.

### FilmCraft export path
Not built. It was only meant as a fallback if exporting in the app was too slow, and it is not:
a 22–34 s video exports in about 30 seconds here (FilmCraft needed about 2 minutes for 18 s).
## Known problems / gaps
- **Only tested on one storyline.** A new clip whose story is not in the style file is the real test.
- **Head-follow tracks the picture under the tag, not faces as such.** If the tag is not on the head when you click, it follows whatever is there. It stops at the end of the clip.
- **The 😂 size was wrong in the first run** (too small, because the picture file has an empty border). Fixed and re-checked; the proof video has the corrected ending.
- **Each chat message takes a while** (a full edit about 3 minutes; a small change less). The first reply needs a few seconds to start.
- **If Claude Code is logged out** the chat shows an error. Open a terminal, run `claude`, log in, try again.
- **Your `assets\music` and `assets\sound-effects` folders are empty.** The Audio panel and the freeze sound work, but were not tested with real files. Drop your music and your "FAHHHH" in and press Refresh.
- **Not clicked by hand:** I tested the actions directly, and the panels only by screenshot. Please click through each category once.
- **Flash, blur shake and colour split** are done by a light extra step on the finished frame, because the engine only ships a blur effect. They show in preview and export. Strength and length can be changed on the right.
- **Colour flash starts at the playhead** and fades out over 6 frames (it is not centred on the cut).
- **▼ tag position** from the Tags panel is a starting point (upper middle). Drag it onto the head, or ask Claude to place it.
- **Freeze** makes a still picture file per freeze (stored with the project).
- The old "Subtitles" (automatic speech-to-text) and "Stickers" tabs are still OpenCut's originals and untested.
- If JEO Editor is open while Claude rebuilds it, the open window keeps the old version until restarted.
- Clips are stored three times (your original, the app's working copy, the project folder).
- Deleting a project in the app moves its folder to `projects\_trash` (nothing is erased from disk).
- Jumping far along the timeline: the preview can show the old picture for a moment before it catches up.
- A few old type errors remain in original OpenCut files we don't use.
## For developers / future Claude sessions
- Web app: `apps/web` (Next.js). Production build: `bun run build` in `apps/web`. The desktop app runs `next start` on port 3210; if there is no build it falls back to dev mode.
- Desktop shell: `apps/jeo-desktop/main.cjs` + `preload.cjs`. Electron program files live in `apps/jeo-desktop/runtime/` (not in git). It is Electron 33.2.0, copied from the my-animator project because a fresh download was too slow.
- After changing web code, run `bun run build` again or the desktop app shows the old version.
- Control hook: `window.__jeoEditor` (EditorCore). Style actions: `window.__jeoActions` (source: `apps/web/src/jeo/actions.ts`). Post effects: `apps/web/src/jeo/post-fx.ts`.
- Control tools for Claude: `apps/web/src/jeo/control.ts` (`window.__jeoControl`). Desktop: local control channel + `mcp-server.cjs` + chat runner in `main.cjs`; tracker `tools/track_point.py`.
- CapCut export: `apps/web/src/jeo/capcut.ts` → `apps/jeo-desktop/tools/capcut_export.py`. Set `JEO_NO_CAPCUT_LAUNCH=1` in tests.
- Tests must use `JEO_PORT=3299` (or any free port) so they don't attach to the user's running app on 3210. Disk bridge: `window.jeoDesktop`.
- Test mode: `runtime\electron.exe . --capture=<png> --eval-file=<js> [--capture-delay=ms] [--visible] --user-data-dir=<dir>`, with `JEO_PROJECTS_DIR` / `JEO_OUTPUT_DIR` to keep tests away from real data.
- Time unit in the timeline: 120000 ticks per second.

## Next
- You: check "Open in CapCut" as described above; click through each category once; try the AI chat on a brand-new clip.
- Then: fixes from what you find, and speed tuning where it feels slow.

## Credit
Based on OpenCut Classic (MIT licence). The `LICENSE` file stays in this folder.

## Round 3 of your feedback

- **Graphify**: was not set up here. It is now: a map of the editor's code lives in `app\graphify-out\` (open `graph.html` to look at it). It was free to build.
- **Layouts**: a **Layout** button at the top right with six ready-made layouts (JEO, CapCut style, Big preview, Tall timeline, Preview on the left, Wide AI chat). You can still drag the edges.
- **Timeline clips** show their speed ("Speed 1.4X"), name and length (hours:minutes:seconds:frames). Drag the thin line on a video clip up or down to change its volume.
- **Right-click a text** on the timeline: "Use on this part" gives other wordings (from Claude), place, ▼, pop-up, follow the head, fit to its scene, flash, freeze. The same choices are in the text's **Options** tab.
- **Other wordings**: "Ask Claude for options from the storyline" sends the request to the AI chat; Claude's options come back as one-click choices on that text.
- **Text settings** look like CapCut's: Font size slider, Pattern (B U I), Case, Alignment, 14 preset styles, then Transform (Scale, Uniform scale, Position, Rotate, align buttons) and Blend.
- **Your standard text is now "font size 12, scale 120%"**, the same numbers CapCut shows. New texts use it. Texts in projects made before this keep their old size and show as about 9.2.
- **Video settings** look like CapCut's: tabs Video / Audio / Speed / Masks / Effects, with Scale shown in percent.
- **The app's own text is Poppins.** Your caption font is still LEMON MILK.

Dev notes: text numbers are display-only conversions (see `apps/web/src/jeo/text-units.ts`); layouts are in `apps/web/src/panels/layout.ts`.
- **Older projects**: when you open one, its texts are resized once to the new standard (each grows by the same amount, about 30%). Ctrl+Z puts them back. Copies of the project files from before are in `output\_backup-before-text-resize\`.

## Round 4 of your feedback

- **Video clips on the timeline** have CapCut's three bands: a coloured band on top with the speed, name and length; the pictures; and a coloured sound band at the bottom showing the clip's sound wave. Drag the line in the sound band up or down to change the volume in dB.
- **Timeline toolbar** in CapCut's order: undo, redo, split, delete left, delete right, delete, marker, freeze (2 s), mirror, then snapping, main track magnet, fit, and the zoom bar. Freeze and mirror are new and working.
- **New layout "CapCut tall preview"**: the preview runs down the whole right side, with options, settings and the timeline to its left.
- **Preview zoom bar**: minus, slider, plus, next to the Fit menu.
- Not done: CapCut's own program was not taken apart with REA. The toolbar was built from your picture and CapCut's visible buttons. CapCut's record-voice, crop, linkage and preview-axis buttons have no equivalent here yet.
- **Crop button** (timeline toolbar): puts a box on the selected clip and opens its Masks tab. Drag the box in the preview; what is outside it is hidden.
- **Record voice** (microphone on the timeline toolbar): click to start (the video plays), click again to stop. The recording is saved as a WAV and lands on a sound track where the playhead was.
- **Text clips on the timeline are orange.**
- **Several clips at once**: select more than one clip (Ctrl+click, or drag a box) and the settings panel shows what they share. Texts: font size, bold, outline, ▼, ALL CAPITALS, preset style. Anything you can see: scale, position, rotate, opacity. Video and sound clips: volume and mute. A box says "Mixed" when the clips differ. Each change is one Ctrl+Z.

## Round 5 of your feedback

- **Hover preview**: move the mouse over the timeline without clicking and the preview shows that moment, with a faint top-to-bottom line under the mouse. The playhead does not move. The eye button on the timeline toolbar turns it off.
- **Colours** work the way My Animator's do: pick an **Accent** and a **Base**. The accent is used exactly as picked (it is only nudged if it would be unreadable). You can also type a colour code. The old picker closed itself when the system colour window opened, so the colour you chose was lost; that is fixed.
- **Audio tab** rebuilt: Music / Sound effects / In this video. Search, listen before adding, "Add file" for a one-off sound, record voice. "In this video" lists every sound with its own volume, mute and remove, and one switch for all the clips' own sound.
- **More effects**: zoom punch, slow zoom in, shake, glitch, blur, and looks (black and white, old film, vivid, cold, darker, dark edges). **Transitions** for the cut nearest the playhead: dip to black, dip to white, glare, blur, zoom, shake.
- **Open in CapCut carries more**: pop-ups, tags that follow a person, the growing and fading emoji (as CapCut keyframes), text colour / outline / box, mirror, clip volume, colour split (as CapCut's "RGB Distort"), blur shake (as "Shake") and the Glare transition (as "Glare II"). Those three CapCut effects are copied from your own CapCut projects, because CapCut can only use effects already downloaded on this computer.
- **Import from CapCut** (Projects page): pick a CapCut project and it becomes a new JEO project with its cuts, speed, framing, mirror, volume, texts, sounds and keyframes. CapCut's own effects, transitions, stickers and text animations stay in CapCut, and the import says which. CapCut's files are only read.
- How CapCut keeps a project is written at the top of `apps/jeo-desktop/tools/capcut_import.py`.
- Not done: CapCut's program was not taken apart with REA. Everything needed was in CapCut's project files.
- **Checked in CapCut 9.7** (draft "JEO HIDING MONEY - your script (3)"): it opens; the pop-up text has its keyframes; the emoji grows and stays see-through; "RGB Distort" and "Shake" are real, editable CapCut effects; the "Glare II" transition sits on the cut at 0.4 s. Pictures in `output\round5-proof\`.
- **REA and CapCut**: REA opened CapCut's program file but its deeper search needs Ghidra, which is not installed on this laptop (a large download). Reading the program files directly gave CapCut's full list of keyframe names; it is saved in `apps/jeo-desktop/tools/capcut-keyframe-names.md`.
- **REA with Ghidra ran on CapCut** (Ghidra was already on this laptop, installed by Craft Anything). It confirmed the keyframe names the export uses, including the opacity one. Notes are in `apps/jeo-desktop/tools/capcut-keyframe-names.md`.
- **Other wordings travel with the project**: the options Claude offers for a text are now saved on the text itself, so they show on any computer profile that opens the project.
- **First real edit made with the editor**: BLIND MAN PRANK (project in `projects\`, export `output\BLIND MAN PRANK_v4.mp4`, 23:29).

## Round 6 of your feedback

- **Loading feedback**: "Open in CapCut" shows a spinner and the step it is on (saving, cover picture, writing), then tells you when CapCut's window is really open, with a seconds count. "Ask Claude for options" shows a spinner, a seconds count and placeholder rows where the options will land, then "4 options are ready". Freeze, ending and follow say what they are doing if they take more than a moment.
- **Small motion that means something**: buttons dip when pressed, menus grow out of their button, new options rise in, a finished action gives one soft pulse. Numbers keep their width so counters don't jiggle. All of it is switched off for people who turn motion off in Windows.
- **Live link**: when you ask Claude in a chat to change a video, it changes in your open JEO Editor straight away. The open editor writes where it can be reached into `live\control.json`; Claude sends commands with `app\apps\jeo-desktop\tools\jeo-live.cjs`. Claude can also list, open and create projects and bring a media file in.
- **Follow the speaker**: a line of dialogue can stay under a moving speaker's mouth (Options tab, or right-click the text). It writes position keyframes you can still drag by hand.
- **Options travel with the project**, and **a project moved to `projects\_trash` leaves the Projects list**.
- Removed at your request (moved, not destroyed): the JEO project "HIDING MONEY - Claude edit" (now in `projects\_trash`) and the two older JEO HIDING MONEY drafts in CapCut (now in `output\_capcut-removed-drafts`).

Dev notes: the live token in `live\control.json` is a local secret; never print it. Use `node apps/jeo-desktop/tools/jeo-live.cjs --status`, `--list`, or `<tool> @args.json`.
- **Typing in a text no longer hangs.** Before, every keystroke redrew the timeline and the preview (about 180 ms each on this laptop, more on a full project). Now the box keeps up with the keyboard, the preview catches up about a fifth of a second after you pause, and the change is saved as one undo step when you click away. The same goes for typing directly on a text in the preview.
- **Live link checked on the real editor** (13 Nov 2026): a text was added and undone in the open window from a Claude chat.

## Round 7 of your feedback

- **Media panel like CapCut's**: a short list on the left (All, Videos, Pictures, Sounds, Added, Not used, each with a count), then Import, Record and a search box, then the files as cards. A file already in the timeline carries an "Added" badge; the length is on the top right; upright clips are shown whole on a dark tile instead of cropped.
- **Fits more screens**: on a small laptop the category bar shows icons only (rest the mouse on one for its name). At phone width the editor becomes one column: the video, then an Add / Settings switch, then the timeline. The old "desktop only" wall is gone and the window can be made narrow.
- **Design review** (impeccable skill): two findings fixed, the preview's zoom controls running off the edge at phone width and category buttons too small to tap comfortably.
## Round 8: on GitHub, installable by a friend (13 Nov 2026)

- **The repo**: `https://github.com/izzylogo/jeo-video-editor` (branch `main`). On this PC the local branch is still called `jeo-editor`; it follows `origin/main`, so a plain `git push` sends your changes. OpenCut's repo is kept as the remote `upstream`.
- **For a friend**: `git clone`, then `setup.cmd` (checks the PC, installs packages, downloads Electron, builds, makes the Desktop shortcut, writes `JEO-REPORT.md`). `start.cmd`, `update.cmd` and `report.cmd` do what their names say. The README explains every step, sizes and warnings.
- **Updates**: the open editor looks at GitHub about 25 seconds after it opens, then every 2 hours, and shows "An update is on GitHub" with a **Get update** button. `update.cmd` does the same from a window.
- **Their data** lives in `data\` inside their folder (ignored by git). On this PC the old folders next to `app\` are still used.
- **Tested**: a fresh copy in `C:\jt\` went through the whole setup and its report said "Everything checked out". Two problems found and fixed on the way: a very long folder path breaks the package install (setup now checks and says so), and the package list file was out of date.
- **Not tested**: the Electron download itself (the test copied Electron from this PC), the `winget` installs of Git/Node/Bun, and a PC that is not this one.

## Round 9: three bugs you found (14 Nov 2026)

- **Speed change moves what comes after.** Slowing or speeding a clip on the main video row now shifts every clip, text, tag and sound that starts after it by the same amount. A sound or overlay only moves what follows on its own row. If the next clip was already sitting on top (from before this fix), the next speed change on that clip lines it up. One undo puts everything back.
- **Speed slider.** Speed tab: minus and plus buttons (0.05x each), a slider with 1x near the middle (arrow keys work on it), marks to click (0.1x to 5x), quick speeds (0.5, 0.8, 1, 1.05, 1.5, 2) and a line showing the clip's new length. The number box still takes exact values like 1.03.
- **Readable AI replies.** Claude's replies are drawn as headings, bold words, bullet and numbered lists; the #, * and table symbols are gone. Claude is also told to answer in short plain sentences.
- Tested on a copy of BIGGEST INTROVERT in a test window; pictures in `output\round9-proof`.

## Round 10: row magnets, space bar, AI steps (14 Nov 2026)

- **A magnet on each row.** At the left of every timeline row, next to the sound and eye buttons. It starts ON for the main video row and OFF for the others. With it on: shorten a clip (either edge), lengthen it, slow or speed it, or delete it, and the clips after it on that row follow. A clip can now be dragged longer past its neighbour; the neighbour moves when you let go. Moving a clip by hand or only splitting it moves nothing else. The single ripple switch at the top is gone.
- **The main video row carries the rest.** When its magnet moves clips, the texts, tags and sounds that start after the change move the same amount, so they stay on their scene.
- **Space plays after a click on the timeline or the video**, even if you were typing in the AI chat or a text box.
- **AI steps behind an arrow.** While Claude works you see the current step with a spinner; afterwards one line (for example '5 steps done') that opens to the full list.
- Tested in a test window on a copy of BIGGEST INTROVERT (shorten, lengthen, delete, split, left trim, move, freeze, magnet off, space, steps); picture in `output\round10-proof`.
- Not done: dragging with the magnet shows the overlap until you let go (it does not push live while dragging).

## Round 11: texts never fuse (14 Nov 2026)

- When an edit puts a text, tag, sticker or effect on top of another one on the same row, the one that just arrived hops to the row above: the nearest row of the same kind with room, or a new row if there is none. A selected text stays selected. One undo puts it back.
- Two texts that were already on top of each other before the edit are left alone.
- Tested on a copy of BIGGEST INTROVERT: lengthening a text into the next, moving a text onto another, and shortening 8 video clips hard (so later texts are pulled back). No fused texts in any case.

## Round 12: volume line kept resetting scale (14 Nov 2026)

- Dragging the dB line on a clip saved 'volume' as the clip's only setting, which threw away scale, position and the rest. Now the dragged setting is laid over the others. Tested: scale 103%, drag volume to -9 dB, scale still 103%; undo restores the volume.

## Round 13: earlier options kept, slow start (16 Nov 2026)

- **Old and new options.** Asking Claude for more options no longer throws the old ones away. The newest are shown on top; everything offered before sits under **Earlier options (N)**, in the Options tab and in the right-click menu. Up to 40 are kept, none twice, and they are saved with the project.
- **"JEO Editor could not start"** on a busy laptop: the editor only waited 1 minute for its own server. It now waits up to 5 minutes while the server is still starting, and says why if it really fails.
- Tested: three asks in a row on a copy of BIGGEST INTROVERT (3 newest shown, 7 earlier in the dropdown, an old one picked and applied).

## Round 14: the top bar is the title bar (16 Nov 2026)

- Like CapCut: the Windows title strip and the menu row are gone. The editor's own top bar is the title bar; minimise / maximise / close sit at its right end, and you move the window by dragging an empty part of the bar.
- **Alt** (pressed and let go on its own) shows File / Edit / View / Window / Help as a drop-down under the logo.
- The window buttons turn dark in the light look.
- Tested in a visible test window; pictures in `outputound14-proof`. Not tested by hand: dragging the window by the bar and double-click to maximise.

## Round 15: top organised like CapCut (17 Nov 2026)

- **Thin title bar** (40 px): logo and Projects on the left, the project name in the middle, Open in CapCut / Export / Layout / colour / light-dark on the right, then the window buttons.
- **Category tabs moved to the left panel**: AI, Media, Audio, Captions, Tags, Freeze, Effects, Endings, Stickers, Subtitles, Settings, each an icon with its name underneath. Two even rows on a normal window; one row of icons when the panel is very narrow.
- Checked at 1500, 1100 and 420 wide: no sideways scrolling, tabs still switch the panel. Pictures in `outputound15-proof`.

## Round 16: Menu drop-down and sliding tabs (17 Nov 2026)

- **Menu** button at the top left (like CapCut). File: New project, Import media, Export, Rename project, Show project folder. Edit: Undo, Redo, Split, Copy, Paste, Duplicate, Delete, Select all. Layout: the ready-made layouts. Help: Keyboard shortcuts, Ask Claude. Then Settings, Back to projects, Quit (Quit saves first).
- **Tabs in one sliding row.** The AI tab stands alone on the left and never moves. The other tabs slide: a small round arrow appears on the side where tabs are hidden, the mouse wheel slides the row, there is a thin slider bar under it, and choosing a tab brings it into view.
- Tested in a test window: arrows appear and work, AI did not move by a pixel, every menu entry is listed. Not tested by hand: Import media and Quit from the menu.

## Round 17: spotlight and colour flash in CapCut (17 Nov 2026)

- **How CapCut does masks** (read from GIRLFRIEND EXPOSED, read only): a mask is a `common_mask` material (Circle, Rectangle...) that the clip points at. Its centre is in half-sizes of the clip (-1 to 1, up is positive), its width and height are parts of the clip, plus feather, round corners and invert. A clip can carry more than one mask. Outside the mask the clip is see-through, so on the main row it shows black.
- **Spotlight -> Circle mask.** Open in CapCut cuts the clip where the spotlight starts and ends and puts a Circle mask on that part, at the same spot and size. Checked on the numbers: the mask lands at the same pixel and size as JEO's light.
- **Colour flash -> "(ADD C.F)"** scene text at that moment in the CapCut project, as a reminder to add CapCut's flash.
- Fixed: a spotlight added by Claude read its size in pixels as a percentage (150 px became 150 %).
- Not checked: opening the exported mask inside CapCut 9.8 itself. JEO's spotlight only darkens to 65 %; in CapCut the outside goes fully black (your own way).

## Round 18: spotlights made with masks (17 Nov 2026)

- **Your method, built in.** A spotlight now (1) puts a soft Rectangle mask on the freeze frame and makes it darker (45 % bright), then (2) lays a copy of the freeze frame on top with a Circle mask at full brightness. Circle lit, rectangle dim, everything else black. Sizes and softness follow your GIRLFRIEND EXPOSED spotlight (rectangle about 2.2 x 3.2 circles, soft edges 0.58 and 0.21).
- Used by Claude (add_arrow with a spotlight, and it is told to always make spotlights this way) and by Tags -> "Arrow + spotlight". If the spotlight is shorter than the clip, the clip is cut at its start and end. One undo removes it.
- **To CapCut:** masks on clips now go across as CapCut masks (JEO rectangle -> Rectangle, ellipse -> Circle), with the darker clip's opacity. Checked by drawing the CapCut project's own numbers next to JEO's picture: same place, same look.
- Old spotlights made before this (the dark picture) still export as a circle mask.
- Not checked inside CapCut 9.8 itself. JEO draws one mask per clip, which is why the circle is a second layer (CapCut could hold both on one clip).
- **Corrected the same day:** your finished GIRLFRIEND EXPOSED video is not black outside. Measured from it: outside about 22 % bright, rectangle about 67 %, circle 100 %. The spotlight is now three layers: the freeze frame at 22 %, a Rectangle-masked copy at 58 % on top (which brings that area to 67 %), and a Circle-masked copy at 100 % on top of that. Measured in JEO afterwards: 0.22 / 0.67 / 1.00. In CapCut the layers keep the same order (bottom to top).

## Round 19: how CapCut really draws masks (18 Nov 2026)

- **Read from CapCut's own mask packages** (Cache\effect, read only). Each mask is a small shader: it paints a grey "how visible" picture, 1 inside and 0 outside, with a smooth soft edge. A second mask is **added** to the first (capped at fully visible). A final step multiplies the clip by that picture. Feather is stretched a lot: the Rectangle script multiplies it by 6, the Circle by 15, so 0.58 and 0.21 give very wide fades. That is why your spotlight is dim, not black: the rounded rectangle's fade reaches far outside it and its middle is only about 70 % bright; the circle adds on top and brings the jar to full brightness. There is no separate "darker" setting.
- **Checked against your video:** recreating the GIRLFRIEND EXPOSED freeze frame from the photo with these formulas matches your finished video to about 8 out of 255 in brightness (best with the feathers at two-thirds of the script numbers; Ghidra run on videoeditor.dll to confirm where that comes from).
- **Export:** a JEO spotlight now goes to CapCut as your exact setup: ONE freeze clip at full strength with a Rectangle (feather 0.58, round corners 1) and a Circle (feather 0.21). JEO keeps its three layers for the preview because it draws one mask per clip.

- **JEO now draws masks the CapCut way.** New "CapCut mask": up to four shapes on one clip (Rectangle, Circle), drawn with CapCut's formulas and added together. Your GIRLFRIEND EXPOSED freeze frame with your exact numbers, rendered in JEO, differs from your finished CapCut video by about 7 out of 255 (median). Pictures in `outputound19-proof`.
- **Mask panel like CapCut's:** tick box "Mask", tabs Mask1 Rectangle / Mask2 Circle / +, shape tiles (Split, Filmstrip, Circle, Rectangle, Stars, Heart, Text, Brush, Pen; only Circle and Rectangle work so far), Mask settings with invert and reset, Position X / Y and Size in clip pixels, Rotation, Feather and Round corners 0-100. Shapes can be dragged, resized, turned and softened on the preview.
- **Spotlight** is now one freeze clip with that mask (Rectangle feather 58, round corners 100 + Circle feather 21), and exports to CapCut unchanged. Older layered spotlights still export as before.

- **Fixed (your report):** the Feather and Round-corners sliders did not follow the mouse and the change was lost when you let go, so the brightness never came back. They now follow the pointer and save on release (tested with the real mouse).
- **Eye button on each mask** (Mask1, Mask2...) hides it in the preview so you can compare; hidden masks are also left out of "Open in CapCut". The Mask tick box now hides/shows all masks and keeps their settings.
- **Export fix:** CapCut counts keyframe times on video clips from the start of the source file (seen in your FALLING DOG project); JEO counted from the clip start, so zooms on trimmed clips were off. Fixed.

## CapCut reference (18 Nov 2026)

- Full read of CapCut written up in `docs/capcut-reference.md`: how a CapCut project is built, every feature (cuts, speed, keyframes, masks, animations, transitions, effects, filters, colour adjust, blend modes, chroma key, text, shapes, stickers, audio) with how CapCut stores it, what JEO exports today and what to add next. Raw survey data (281 project files, ~600 effect packages, 33,521 program functions read with REA) is in `capcut-research\` next to the project folder (not on GitHub: it has project names and PC paths).
- Ghidra could not finish on the 70 MB videoeditor.dll on this laptop (out of memory); REA's export-table read and the effect packages' own scripts gave the answers instead.

## Round 20: shapes, replace, insert, clip references (18 Nov 2026)

- **▼ and arrow as CapCut shapes.** Open in CapCut writes the tag triangle and the curved arrow as native CapCut shapes (`materials.shapes`, polycon on a sticker track) instead of a text character / "not carried over". Shape units measured on GIRLFRIEND EXPOSED: canvas pixels / (canvas width / 720), up positive. Drawn over JEO's own picture they line up exactly. Not opened inside CapCut itself.
- **Replace media** (right-click a picture or video clip): pick from the project or import a file; keeps place, length, framing, masks, keyframes, effects, speed. A shorter video shortens the clip and says so.
- **Insert on the main row:** dropping media, or dragging a clip, onto the main video row puts it at the nearest cut and pushes the rest along (texts and sounds too when the main row's magnet is on). Tested with the real mouse: a picture dropped at 4.1 s went in at the cut and moved everything after it by 5 s; a clip dragged from 2nd to 7th place moved with no overlaps. While dragging a clip, the preview still shows it on a row above; it lands in the main row when let go.
- **Reference clips in the AI chat:** select a clip, press "+ Reference the selected clip" (chips you can remove), or right-click → Ask Claude about this clip. Claude gets the clip id, kind, row and times; the bubble shows a short label.

- Not done: touch gestures on the timeline (dragging clips with a finger) are untested, so phone width is for looking and light changes, not full editing.

## Round 21: project tabs and Claude in the background (18 Nov 2026)

- **Project tabs** at the top, after Projects: one tab per open project. Click to switch; the project you leave is saved first. **+** starts a new project or opens one you already have in a new tab. **×** closes a tab (the project stays in Projects). Middle-click also closes. Ctrl+Tab / Ctrl+Shift+Tab go to the next / previous tab. Tabs are remembered when you restart.
- **Each tab keeps its own undo steps and playhead.** Going back to a tab brings them back (tested: undo still worked, playhead came back at 3 s).
- **Claude keeps working when you switch tabs.** Send a message in project A, switch to B: Claude goes on editing A in a hidden copy of the editor, its replies are saved in A's chat, and the hidden copy saves and closes when Claude finishes. You see A again with Claude's changes in it.
- **Several Claudes at once:** 2 by default. More messages wait in line and start by themselves. Change it in Menu → Claude (1 to 4), or click the small counter (spinner + "1/2") next to the tabs.
- **Icons on each tab:** spinning ring = Claude working, clock + number = waiting its turn, tick = finished (not looked at yet), warning sign = stopped with a problem. Hovering a tab says it in words. A tab can't be closed while Claude works on it.
- **One rule:** if Claude changed a project while it was in the background, that tab's old undo steps are dropped (undoing them would undo Claude's work in a confusing way). Claude's own changes can still be undone after you open the tab.
- **Tested** with a pretend Claude (a test switch, so your Claude plan was not used): Claude edited project A in the background while B was showing, B's message waited (limit set to 1 for the test) and started by itself, the tick appeared on A, and A had Claude's 3 texts and its chat replies when opened. Not yet tried with the real Claude.

## Round 22: rename tabs and a right-click menu (18 Nov 2026)

- **Real Claude test passed:** two real Claudes worked at the same time on two tabs (counter showed 2/2). Each added its own text to its own project, and each project's chat got its own reply. Done in about 45 seconds. Run on copies of two projects in a test folder.
- **Rename a project from its tab:** double-click the tab, or press F2, or right-click → Rename. Enter saves, Esc cancels. The project folder is renamed too. A tab Claude is editing in the background can be renamed once Claude has finished.
- **Right-click a tab:** Open, Rename, Make a copy in a new tab, Show project folder, Stop Claude on this project (while it works), Move left / Move right, Close tab, Close other tabs, Close tabs to the right. Tabs where Claude is working are never closed by these.
- Tested: rename by double-click and from the menu (names saved on disk), Move right, Close other tabs.

## Round 23: replace or add when the project is already in CapCut (18 Nov 2026)

- **Open in CapCut** now checks first. If a JEO project with the same name ("JEO <name>") is already in CapCut, a box asks:
  - **Replace it**: this edit takes its place. The old one is moved to `output\_capcut-replaced` (not deleted), so you can bring it back. If CapCut is using it, nothing changes and the box tells you to go back to CapCut's home screen first.
  - **Add as "(2)"**: keeps the old one and adds this edit next to it.
  - It also says when CapCut is open, and that changes made to the old one inside CapCut are not copied over.
- Only drafts JEO made (names starting with "JEO ") can be replaced. Your own CapCut projects are never touched.
- Tested with a scratch drafts folder (your real CapCut folder was not written to): first export made "JEO ...", the second asked and made "(2)", the third replaced the first and kept the old one in the backup folder.

## Round 24: preview opens at 50% (18 Nov 2026)

- The preview now opens at **50%** instead of Fit, and the zoom bar's knob starts in the **middle** (the bar now runs from 5% to 500%, so the middle is 50%). Fit and the other sizes are still in the size menu. On this laptop 50% is bigger than the preview panel, so the edges of the video are cut off at first; zoom out or pick Fit to see the whole frame.
- Checked in the app: the size reads "50%" and the knob sits exactly in the middle.

## Round 25: "signed out" message in the AI chat (19 Nov 2026)

- The chat errors ("Claude stopped (code 1)", "Failed to authenticate: OAuth token revoked") came from Claude Code itself: its sign-in on this laptop had run out. Checked directly: Claude Code answers "OAuth session expired and could not be refreshed". Nothing is wrong with JEO.
- The chat now shows one plain message instead of the raw error twice: Claude Code is signed out; open PowerShell, type `claude`, then `/login`, then send the message again. Tested while signed out.

## Round 26: the preview clock follows the mouse (19 Nov 2026)

- Moving the mouse over the timeline (without clicking) now also changes the time under the preview, so it matches the moment under the mouse, like CapCut. When the mouse leaves the timeline, the clock goes back to the playhead time. While the video plays, the clock shows the playing time as before.
- Tested with the real mouse: sweeping across the timeline counted the clock up from 1 s to 16 s, and it went back to the playhead (0 s) when the mouse left.

## Round 27: text scale 120% in CapCut (23 Nov 2026)

- **Problem:** Open in CapCut always wrote font size 12 and put any size difference into the scale, so smaller texts (names, tags) arrived at 85% or 101% instead of 120%.
- **Now:** texts go to CapCut with the same two numbers the editor shows: font size (12 for your standard text, 8.5 for small names, 10.1 for tags) and scale 120%. A scale you changed yourself goes across as you set it (for example 150% stays 150%). Pop-up texts still grow in and end at 120%.
- **Editor default:** a new text is already font size 12 at scale 120% (unchanged; it was set on 14 Nov).
- Tested by exporting BIGGEST INTROVERT into a scratch drafts folder: 17 texts at 12 / 120%, 9 at 8.5 / 120%, 1 at 10.1 / 120%, and 3 pop-ups growing to 120%. Not yet opened in CapCut itself.

## Round 28: projects list, quotes rule, smaller boxes (23 Nov 2026)

- **"My projects are gone":** they were never gone; every project folder was safe on disk. When the app opened on 23 Nov at 08:44, reading the project list failed once. The app hid that error, thought there were no projects, made an empty "New project" and kept showing only that. Fixed: a failed read is tried again (3 times); a failed read never makes a new project; the All projects page reads the list again every time it opens; and if it still cannot read it, the page says so with a Try again button instead of looking empty. Tested on a copy of all your projects and of the app's memory: all 9 projects show.
- **Quotes rule:** only the flash text (the "quoted beat", e.g. "BUSTED") has double quotes. Dialogue and every other kind of text never do; quote marks Claude adds are taken off. Tested: "STOP THAT" as dialogue became STOP THAT, "BUSTED" stayed quoted.
- **Projects page:** smaller boxes, 6 in a row (7 on a very wide window).
- **Real cause found** (your screenshot: "Failed to read large IndexedDB value"): one project's copy inside the app's memory was damaged, and reading the list all at once stopped at it. Now the list is read one by one: a damaged copy is skipped and rebuilt from the project's folder on disk (the folder is written on every save). Tested by breaking 7 stored copies in a test copy of the app's memory: all 7 were rebuilt and all 9 projects showed.
- **Black preview, no clip pictures:** the same damage hit the small info records kept for each clip (they hold the clip's preview pictures), and one unreadable record stopped every clip from loading. Now each clip is checked; a damaged record is rebuilt from the project's `media` folder, and one bad clip can no longer stop the others. Tested: loaded grape thief, broke its stored records, loaded again: 5 records rebuilt, all 9 clips back and the video showing.
- **Wrong video in the preview** (other projects showed She Changed the Rules' picture): in the app's own copy of the video files, some clips' entries pointed at a copy of She Changed the Rules' video (HE COULDNT SEE HER's real 1.8 MB video was not stored at all; She Changed the Rules' 2.5 MB file was stored twice). Now every stored video is compared with the real file in the project's `media` folder; if the size differs, the stored copy is thrown away and the real file is put back. Tested: made grape thief's stored video the wrong file on purpose; on reopening, JEO noticed and loaded the real 7.1 MB video.

## Round 29: what JEO opens when it starts (24 Nov 2026)

- Starting JEO opens the tab that was showing when you closed it (your other tabs are still there). With no tabs open, it goes to **All projects** so you pick one; it never makes a "New project" by itself any more. A tab whose project was deleted is dropped.
- Tested: first start with no tabs went to All projects; after opening grape thief, the next start opened grape thief.

## Round 30: two text rules for Claude (24 Nov 2026)

- **Dialogue never covers the face:** it sits below the mouth, best just under the chin. Added to Claude's instructions in JEO and to `style/your-style.md`.
- **Two texts never pop in at the same moment** (dialogue + scene text, feeling tag + dialogue, feeling tag + scene text, flash text + anything): each comes in on its own. Claude's add-text tool now refuses a text that starts within 0.3 s of another one and tells Claude to move it; a speaker's small name and its action line may still come in together (they are one caption). Tested: same moment refused, 0.4 s later accepted, name + action together accepted.
- Not changed: texts already on your timelines. The chin rule is followed by Claude looking at the frame; the editor does not check faces by itself.

## Round 31: snapping with a clear line, like CapCut (25 Nov 2026)

- JEO already snapped dragged clips, texts and sounds to cuts (any clip's start or end) and the playhead, but its snap line was drawn at 40% strength and 80% see-through, so it could not be seen. It is now a bright line in your accent colour with a soft glow.
- Items dragged in from the panels (a sound from Audio, a text, a picture) now snap too, with the same line. Hold Shift while dragging to place freely. The magnet button in the timeline toolbar turns snapping on and off.
- Tested with the real mouse: a text let go 6 px after a cut snapped exactly onto the cut, and the line showed during the drag. Dragging in from a panel was not tested with the real mouse.
- **Round 31b (your feedback):** snapping now works like CapCut: a dragged item sticks to the **sides of nearby clips** (either of its own sides, its start or its end) and the playhead, catching from 14 px instead of 10 px. Points inside animations no longer pull items to odd places. The line no longer runs the whole timeline height: it only **joins the dragged item and the clip it sticks to** (the nearest one when several clips share that cut). Tested with the real mouse: let go 12 px past a cut, the text landed exactly on it, and the line joined the text to the video clip below.

## Round 32: space under the timeline rows (25 Nov 2026)

- Like CapCut, there is now empty space under the last row, so the bottom sounds are easy to see and grab when you scroll down. The row labels on the left got matching room, so they stay in line with the clips at the very bottom (they slipped one row before).
- Snapping re-tested with the real mouse on a sound: let go 10 px before a video clip's side, its end snapped onto that side and the line joined the two (snapshot in `output\screenshots\snapping-sound-onto-clip-side.png`).

## Round 33: the Mindova script guide is now the guide in use (4 Dec 2026)

- **What it is:** your deck "How We Write Mindova Scripts", your 1 h 22 min lesson video and the example GIFs. I read all 31 slides, got the full transcript of the lesson, had the picture watched in four parts, and checked the key looks on real frames. Sources are in `references\mindova-guide\`.
- **The guide in use is `style\your-style.md`:** Part 1 is the Mindova guide (four steps; narrative, scene and flash text; the tags; which text to pick; the five intro types; when to freeze and which freeze; two lines of four words; words × 10 + 20 frames on screen; the outro). Part 2 is your own editing rules that you chose to keep (emoji ending, :29 frame, no empty stretches, slowing conversations, the slight speed-up, the font). The older notes are kept as a backup file in the same folder and are no longer followed.
- **Where the deck and your finished videos disagree, the videos win** (your choice). Example: the arrow-freeze line is written with asterisks, as in the videos.
- **Replaced:** the intro that always ran 1:10 into a freeze; "quoted beat" labels (double quotes are now only for flash text); the old word counts; "a new text every 1 to 2 seconds"; a twist line in every video; length 17 to 25 s.
- **The editor's Claude:** its instructions now carry the guide in short and the full guide after it. The text tool knows the guide's kinds (flash text, scene tag) and warns when a text has more than two lines, more than four words in a line, or less time on screen than words × 10 + 20 frames (pop-ups and cliffhangers are exempt). The Captions buttons are renamed to match (Flash text, Cliffhanger, Identity label).
- **New skill `/write-mindova-script`** for writing scripts with the guide, stage by stage. Your older `/write-script` and the scriptwriting folder were not touched.
- **Tested:** the tool checks (9 cases), and the real Claude in the editor answered four guide questions correctly from the new guide. Not tested: a full video built from scratch with the new guide.
- **Not done (your choice):** the look of the Mindova texts (colours, glow, typing in). This is scripting only.
- **The 31 guide GIFs studied (4 Dec 2026):** each GIF from `Downloads\Mindova Script Guide GIFs` was turned into a 12-frame strip and looked at in order. Notes for every GIF are in `references\mindova-guide\gif-notes.md`. Added to the guide from them: flash text lands on a red flash for a failure, miss, hit or steal and a green flash for a success; dialogue follows the speech in pieces of 2 or 3 words; an identity label's name stays while its line changes; the two labels of a labels-only freeze come in together (the text tool now allows that, and still refuses any other two texts at the same moment); after an identity-tag intro the freeze is an arrow freeze; `?!` and `??` marks; one identity tag can name two people (COUPLE, BEST FRIENDS). Two mismatches noted: one video writes its identity tag as `*DEAF MAN*` with asterisks, and the deck's caption for the BIRTHDAY BOY GIF names a different video.
- **Identity tags never have asterisks (your decision, 4 Dec 2026):** the guide, the skill's copy and Claude's instructions now say so, and the text tool takes asterisks off an identity tag by itself (`*DEAF MAN*` becomes `DEAF MAN` with its ▼).
- **Two texts together only on the freeze frame (your decision, 7 Dec 2026):** the guide, the skill and Claude's instructions now say so, and the text tool refuses a text that would be on screen at the same time as another one anywhere else. Tested: refused outside the freeze, allowed on the freeze, allowed right after the other text ends.
- **Open in CapCut, 7 Dec 2026:** the `(ADD C.F)` note now sits at the top (500 above the middle). The ending shake and colour split go across again: CapCut had emptied its downloaded effects after its update to 9.9, and the export used to skip any effect whose download was missing. Now it writes them with CapCut's own ids and tells you CapCut will fetch them again when the project opens. Tested into the test folder; not yet opened in CapCut itself.
- **README lists the Claude skills (9 Dec 2026):** a new section, "Claude skills", names all 55 skills installed on this PC with one line on what each does, in six groups (video and script work first). It is a list only: the skill files are not in the download.
- **On the freeze the tag and the scene text come in together (your decision, 14 Dec 2026):** the guide, the skill and Claude's instructions now say the ▼ label and its scene text start at the same moment, when the freeze starts. The text tool allows two texts to start together on the freeze and refuses a freeze text that comes in at another moment than the one already there. Outside the freeze nothing changed.
- **New chats start editing right away (15 Dec 2026):** every new Claude chat used to begin with a "look at how the editor is driven" step, because the project's start-up file (`CLAUDE.md`, one folder above `app`) still described the old FilmCraft editor and the live link's tool list cut each description short and hid what each tool takes. Now `CLAUDE.md` has the command, every tool with its arguments, the build order and the known quirks, and loads Claude's rule file with it; `jeo-live.cjs --list` shows each tool's arguments and `--tools [name]` prints the full description. Checked with a fresh chat that was allowed no tools: it answered the command, the arguments and the rules from what was loaded. The old file is kept as `style\CLAUDE (before 15 Dec 2026).md`.
- **Open in CapCut: the triangle's Fill is always ticked (28 Dec 2026):** the ▼ under a tag went into CapCut with its Fill box off, so it was invisible until you ticked it. The cause is one number on the shape (`check_flag`): 33 = Fill off, 49 = Fill on (the only difference between an exported triangle and one you had fixed by hand). The export now always sets it. Tested with WRONG GIRL into the test folder: both triangles come out as 49. Not yet seen in CapCut itself. Projects already exported keep the old result until exported again with Replace.
- **Open in CapCut: the project is called `(VIDEO SCRIPT) <project name>` (28 Dec 2026):** it used to be `JEO <project name>`. CapCut names its exported video after the project, and your finished videos in `Videos\my new vids` are all named `(VIDEO SCRIPT) NAME.mp4`. Because that name no longer proves a project is the editor's, every export now puts a small file (`jeo-export.json`) inside the project; only a project with that file (or the old `JEO ` name) is ever offered for Replace. Tested in the test folder: first export gets the new name; exporting again asks and Replace keeps the old one in `output\_capcut-replaced`; a project with the same name that is not the editor's is left alone and the export is added as `(2)`. Older `JEO ...` projects in CapCut stay as they are.
- **The sound plays in step with the picture in the editor (28 Dec 2026):** a clap or a hit was heard after it was seen. Cause: the picture runs on the computer's clock from the press of play, but the sound's start was simply "now", taken later, after the sound had been got ready, and the time the speakers need was not taken off. When the sound fell behind, the old code also moved all of it up to 0.25 s later on purpose. Now the sound is tied to the picture's clock at the moment it starts, the speakers' delay is taken off, the sound is switched on as soon as a project is open, and late pieces are skipped instead of everything being pushed later. Measured on BISCUIT BEGGAR on this laptop: whole video played, 115 to 140 ms late before, 20 to 25 ms after; play pressed just before the clap, 355 to 930 ms late before, 20 to 25 ms after. Exported videos were never affected (30 ms). Files: `apps/web/src/core/managers/audio-manager.ts`, `playback-manager.ts`. There is no automatic test for this; it was measured by playing a scratch copy and recording when the sound came out.
- **Project tabs no longer hang after Claude makes a new project (31 Dec 2026):** clicking a tab showed a spinner for ever, and no other tab opened. Cause: the live link's `new_project` made the project inside the open page and then loaded its address, but the page's "unsaved changes" guard cancelled that load without a word. The window showed the new project under the OLD project's address, so clicking the old project's tab meant "go where you already are" and nothing happened. Now the editor's own page loads (made right after a save) ignore that guard (`loadProjectPage` in `main.cjs`), and `new_project` / `open_project` only report success when the address is right too. The same fault made `open_project` fail when an edit was not saved yet. Tested before and after in a hidden test copy with copied projects: hung before, switches in under a second now.
