# Macaron

*A little progress, beautifully made.*

Macaron is a personal to-do app, at `/macaron`, in an early local prototype.
Its central question is whether the same daily box can help someone choose a
realistic day and keep a satisfying record of their effort. The tenets below
guide decisions. The rest of this page describes what is built and records
earlier choices with their reasons; it is not a plan. Open bugs and next
steps are in [TODO.md](../TODO.md) and [the roadmap](roadmap.md).

## Design tenets

- **Capture first.** A title is enough. Capture should be available anywhere
  without interrupting the current task; notes and categories can wait.
- **Bound the focus, not the day.** Choose a small set of meaningful priorities,
  with room for peripheral tasks and unexpected work. Empty places are available
  room, with no quota or penalty for stopping early.
- **Make starting easy.** Show one next action and its larger goal. Let the
  user skip it or write a smaller step.
- **Allow change.** Returning a task removes its daily placement and keeps
  its content. Intentions and actual deadlines are separate.
- **Keep evidence.** Completed tasks stay in place. Unplanned work counts,
  and past days retain their accomplishments.
- **Make stopping pleasant.** Closing is always available. Avoid streak loss,
  compulsory reviews and pressure to fill the next box.
- **Explain the metaphor.** Pair visual cues with text and use plain action
  labels. French names can identify places and add warmth.

## How it behaves now

The page is `src/apps/macaron/MacaronApp.tsx`; every change to the document
goes through `updateDocument` in `model/day.ts`.

**Places.** Quick capture (*Le Carnet*) sits above every view: Enter saves the
title and leaves the field ready for the next one. A short-lived notice then
offers *Add to today*, *Small bite today*, *Edit* and *Undo capture*. The
views are:

| View | What it holds |
|---|---|
| Today · *Mon Coffret* | The Showcase list of unplaced open tasks, the focus box, *Petites bouchées* (small bites) and the Recommended next or details panel. |
| All tasks · *La Vitrine* (Showcase) | Every task, with search, project and status filters, upcoming deadlines and category flavours. |
| Calendar | A month grid of planned work, deadlines and accomplishments per date. |
| Collection | One box per date: today's live box and the closed days. |
| Ideas · *Le Carnet d'idées* | A writing notebook. |

**The focus box.** A new day has three places. A tab of two chevrons on the
box's lower edge adds or removes a row of three, by click or by drag (with a
flick), between 3 and 30 places. Only an empty last row can be removed.
An empty place opens a task picker. Tasks are placed, moved between places
and returned by drag or by the card's menu; the Showcase is the drop target
for returning. Small bites hold peripheral tasks without a limit, and
**Already done** records unplanned work there even when the box is full.
Completed tasks stay in their place. A *Top view* toggle shows the box from
above as square cells.

**The pastry.** Each task is a macaron drawn in `components/BoxMacaron.tsx`
in one of three states, distinct in shape as well as colour:

- *Planned:* a solid lower shell and foot, with the missing upper shell,
  foot and filling as a dashed ghost outline.
- *Started:* a compact mound of filling piped on the lower shell, upper
  ghost still showing. It is set with *Mark started*, or by completing one
  of the task's steps, and is not a timer. A task can be completed straight
  from planned.
- *Completed:* the upper shell descends and presses the mound into the
  filling band.

**Completing.** Holding the pastry for 2.4 s completes the task on release
(`components/useHoldGesture.ts`). The assembly preview starts after 250 ms;
moving 7 px turns the hold into a drag, and Escape, the pointer leaving,
the window losing focus or a cancelled pointer abandons it without
committing. On the keyboard the
pastry completes at once. *Complete* in the card's menu plays the same
2.4 s assembly; with reduced motion the states change without it. A tap on
a pastry in the box makes it the recommendation. Tasks in the Showcase list
can be completed the same way without being placed. A notice offers Undo;
undo is also in the card's menu while the day is open. Undoing removes the
completion record and reopens the task, and undoing a step's completion
restores its parent's earlier state.

**Recommended next.** Below the box: the first unfinished task in focus
order, then the small bites. *Something else* cycles through the rest. It
shows the task's notes, estimate, difficulty, due date and steps.

**Details panel.** Selecting a card (or *Edit*) opens *Macaron details* in
place of Recommended next: below the box on Today, and in the other views
beside the view on wide screens. Selecting another card switches it; selecting the same
card, *Close* or Escape returns to the recommendation. Outside clicks do
not close it. An unsaved draft is kept per task for as long as the page is
open; *Save* writes only the fields that changed and *Cancel* discards the
draft. Fields: title, starting hint, notes, project, category, flavour,
difficulty, due date, *Work on* date and estimated minutes.

**Steps.** At the top of the details panel and under Recommended next. A
step is a task linked to its parent, with the parent's category and flavour.
Steps can be added, renamed, reordered and removed (unfinished ones only,
after a confirmation) on any unfinished task, even on a closed or future
day; completing them needs the open current day. Completing a step marks
the parent started and leaves it open.

**Deleting.** *Delete macaron* (card menu, trash button or details panel)
opens its own confirmation and never touches another task's draft. A
completed task cannot be deleted. Deleting a parent keeps its steps as
separate tasks.

**Days.** Previous and next buttons, a date picker and *Return to today*
switch the one box between dates. A past date shows its recorded box, read
only. A future date can be planned (place, small bite, move, return,
resize) but not completed; planning a task for another day takes it out of
today's box. In the Calendar an open task can be dragged onto today or a
later date to plan it there as a small bite; its deadline does not change.
*Close day* files today's box in the collection; *Reopen today* takes it
back out and drops placements that are no longer valid.

**Flavours.** Six flavours (`FLAVOURS` in `model/day.ts`). A new task gets a
random flavour different from the last one created. Categories are optional
and map to a flavour shared by every task in them, managed under All tasks
or set from the details panel; a category's flavour takes precedence over
the task's own.

**Ideas notebook.** Notes with a title, optional topic and body, saved as
they are typed, searchable by all three. *Make task* creates one linked task
from a note, once. Removing a note keeps its task.

**Storage notice.** A banner above every view says that work is saved only in
this browser profile and offers *Export backup* and *Restore backup*; on
phones the explanation folds behind *Why it matters*. The
footer shows whether the latest change is saved.

## Data and storage

- **One versioned document** (`MacaronDocument`, version 2) in IndexedDB:
  database `petit-four`, store `documents`, key `macaron`
  (`model/storage.ts`). Macaron uses no `localStorage` of its own.
- **Identity, placement and record are separate.** A task has an id. A day
  refers to task ids in its places (`slots`) and small bites (`other`); a
  task has at most one placement in a day. A completion records the task
  id, its title, flavour and category at the time, and where it was (focus
  place, small bite or unplanned). Editing a task updates the current open
  day's completion records; closed days do not change.
- **Dates** are the device's local date (`localDate`). The page checks every
  30 s, on window focus and before every change. When the date changes the
  old day is closed (if it was not) and the new one starts from that date's
  plan, or empty with the same number of places. Unfinished tasks are not
  carried over; they return to the Showcase. A missed close never blocks
  the new day or moves earlier accomplishments into it. If the date moves
  back to a date with an archived box, that box is resumed.
- **Snapshots.** Closing a day stores a snapshot of its placed tasks (with
  their flavour) beside its completions, and replaces any archived box with
  the same date. The Collection shows today's live day in preference to an
  archived box of the same date (`collectionDays`), so progress appears
  there without closing. Reopening removes the archived box.
- **Future plans** are stored per date (`plans`) and dropped once their date
  arrives. A future date's box only holds unfinished tasks whose *Work on*
  date is that date.
- **Validation.** A stored document or backup is checked by `isDocument`
  before use. A stored document that fails is left untouched and the page
  offers to retry loading. Version 1 documents and backups are migrated on
  load and on restore.
- **Conflicts.** Writes are queued in order. Each write first checks that the
  stored document is the one this page last loaded or saved; if another tab
  has changed it, the write is refused, the page keeps its changes in memory
  and asks the user to export them before reloading. Other failures keep the
  page's work and offer *Retry save*.
- **Backups** are the whole document as JSON (`macaron-<date>.json`).
  Restoring validates the file, asks before replacing everything, migrates it
  and moves it to today's date.
- **Changing the shape** of the document means a version bump and a
  migration that keeps task ids, parent links, placements and snapshots, so
  old backups still restore.

## Earlier choices, and why

A record, not a rule. Each reason was true when it was written; if it no
longer holds, or a new design makes the question different, reopen it.

| Choice | Instead of | Reason at the time |
|---|---|---|
| Pastry states as assembly with a ghost outline (option C): solid lower shell, piped mound when started, top shell pressing the filling on completion | (A) pure assembly from parts | Less recognisable. |
| | (B) the outline filling in solid | Kept as the fallback if C looks too empty at real size. |
| | Rotated pastries and checkmarks | Rejected; no reason recorded. |
| Planned looks inviting, not faded or disabled | A faint placeholder | A planned task is an intention, not an empty place. |
| Hold the pastry 2.4 s to complete, release commits; the whole pastry is the target | A direct click toggle; small grip dots and completion links | Early use found completion and undo controls too small and drag handles fiddly. The hold was judged the safer of the two; selection, completion, drag and scrolling had to stay apart. |
| Details panel below the box, replacing Recommended next, closed only deliberately | A new grid column; an anchored drawer or bottom sheet | Early use found the editor moving unrelated content. No reason recorded for preferring the inline panel to the drawer. |
| Drafts kept per task while the page is open | Losing the draft on switching cards | No reason recorded. |
| Short-lived notice with Undo | A persistent recent-action panel | The panel had to be dismissed. |
| "Recommended next" | "Active focus" | It is a suggestion, not a claim about what the user is doing. |
| *Started* as persistent progress | An activity timer | No reason recorded. |
| Steps listed inline under the parent, which keeps its place | *Make smaller*, which put the step in the parent's place; a progress diagram or checkbox-heavy list | Do not displace the parent from its place or force a new form. |
| Resize with a small chevron tab on the box's edge, like Croissant's keyboard tab; never on its own when the box fills | A separate large control | No reason recorded. |
| One dated box with previous and next in the existing header | Three days side by side; a second header | No reason recorded. |
| Small bites as an area attached to the box, using the same macarons | A second task design | No reason recorded. |
| Showcase as the drop target for returning | A shelf or other removal metaphor | Provisional; the destination was left to be explored. |
| Calendar drops plan work without changing deadlines | Moving the due date | Tenet: intentions and deadlines are separate. |
| Random flavour per task, a category's flavour taking precedence | One default flavour | No reason recorded. |
| Writing-first Ideas notebook with explicit *Make task* | A knowledge base with backlinks, graph, canvas or a connections sidebar | Early use asked for a more substantial notebook; a writing space was approved first. Ideas are not unfinished tasks. Expanding it needs the owner's agreement. |
| Refuse a write when another tab changed the document | Merging | No reason recorded. |
| British English in Macaron's copy (flavour, colour) | Croissant's existing copy | Croissant left unchanged for now; no reason recorded. |

## Visual direction

Follow [the brand](brand.md) and its [motion rules](brand.md#motion). The pastry
uses the 80×56 motif of `src/shared/logos/MacaronIcon.tsx` and
[the original mark](brand/marks.md); macarons carry most of the colour.
Shared motion helpers are in `src/shared/motion/`. Detailed pastry geometry
and timing are not frozen.
