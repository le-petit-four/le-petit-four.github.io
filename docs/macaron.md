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
| Daily box · *Mon Coffret* | The Showcase (*La Vitrine*) list of unplaced open tasks, the focus box of the chosen date, small bites (*Petites bouchées*) and the Recommended next or details panel. |
| Tasks & categories | Every task, with search, project and status filters, upcoming deadlines and category flavors. |
| Calendar | A month grid of planned work, deadlines and accomplishments per date. |
| Collection | One box per date: today's live box and the closed days. |
| Ideas · *Le Carnet d'idées* | A writing notebook. |

A title is in plain English, with the French name after it as a subtitle.
Chinese keeps the French subtitle; French uses the French name as the title.
The language links are in the footer, and changing language keeps the open
view, panel and drafts. The words chosen for each place are listed at the top
of `messages/zhCn.ts` and `messages/fr.ts`.

**The focus box.** A new day has three places. A tab of two chevrons on the
box's lower edge adds or removes a row of three, by click or by drag (with a
flick), between 3 and 30 places. Only an empty last row can be removed.
An empty place opens a task picker. Tasks are placed, moved between places
and returned by drag or by the card's menu; the Showcase is the drop target
for returning. With a mouse or pen a task drags from anywhere on its card; on
touch only from the pastry, so a swipe over a card still scrolls
(`components/cardDrag.ts`). A task already in the box swaps with the place it
is dropped on. Any other task can be dropped anywhere on the box: it takes the
place under the pointer if that is free, otherwise the first free one, which
is highlighted during the drag (`landingPlace` in `model/day.ts`). If the box
is full, a row of three opens after the task has rested over it for 200 ms. A
drop keeps the row, and a drop elsewhere or Escape closes it. *Choose for
today* and *Add to today* add a row in the same way. Small bites hold peripheral tasks without a limit, and
**Already done** records unplanned work there even when the box is full.
Completed tasks stay in the box as the day's record: the card carries a *Done*
label and an undo button where open cards have delete, and dragging one
over the Showcase says to undo it first. A *Top view* toggle shows the box from
above as square cells.

**The pastry.** Each task is a macaron drawn in `components/BoxMacaron.tsx`
in one of three states, distinct in shape as well as color:

- *Planned:* a solid lower shell and foot, with the missing upper shell,
  foot and filling as a dashed ghost outline.
- *Started:* a compact mound of filling piped on the lower shell, upper
  ghost still showing. It is set with *Mark started*, or by completing one
  of the task's steps, and is not a timer. A task can be completed straight
  from planned.
- *Completed:* the upper shell descends and presses the mound into the
  filling band.

A step has its own pastry: smaller and smooth, without ruffled feet. It always
has the color of its main task (`taskFlavour` in `model/day.ts`), so its
editor has no flavor to pick. Its card also names the task it is a step of.
It goes through the same three states. While a task is dragged only its
pastry follows the pointer, at the size it was drawn. The card it left stays
as it is with the pastry's place empty, and the dropped pastry lands on that
place in its new card (`landOnPastry` in `components/cardDrag.ts`). The
Showcase shows a dashed border and a hint above its list, which stays
readable.

Task names are shown with a capital first letter however they were typed
(`components/taskTitle.ts`); the saved title is not changed.

**Completing.** Holding the pastry for 2.4 s completes the task the moment the
assembly is full, without waiting for the release
(`components/useHoldGesture.ts`). The assembly preview starts after 250 ms.
Before that, moving 7 px starts a drag; after it the press is a hold, and only
28 px from where it started turns it into a drag, so a drifting hand does not
lose the hold. The drag sensor reads the same distance (`dragActivation`).
Releasing early, Escape, the window losing focus or a canceled pointer
abandons the hold, and a press that completed a task cannot also drag it. On the keyboard the
pastry completes at once. *Complete* in the card's menu plays the same
2.4 s assembly; with reduced motion the states change without it. A tap on
a pastry in the box makes it the recommendation. Tasks in the Showcase list
can be completed the same way without being placed. A notice offers Undo;
undo is also on the card while the day is open. Undoing removes the
completion record and reopens the task (in its new day's box if its *Work on*
date was moved while it was done), and undoing a step's completion
restores its parent's earlier state.

**Recommended next.** Below the box: the first unfinished task in focus
order, then the small bites. *Something else* cycles through the rest. It
shows the task's notes, estimate, difficulty, due date and steps.

**Details panel.** Selecting a card (or *Edit*) opens *Task details* in
place of Recommended next: below the box on Today, and in the other views
beside the view on wide screens. Selecting another card switches it; selecting the same
card, *Close* or Escape returns to the recommendation. Outside clicks do
not close it. An unsaved draft is kept per task for as long as the page is
open; *Save* writes only the fields that changed and *Cancel* discards the
draft. A task with a draft that differs from it says *Unsaved edits* on its
card and in the footer, and reloading, closing the tab or following the
Petit Four link asks first. The browser's Back button does not ask. Fields: title, starting hint, notes, project, category, flavor,
difficulty, due date, *Work on* date and estimated minutes.

**Steps.** At the top of the details panel and under Recommended next. A
step is a task linked to its parent, with the parent's category, and always its flavor.
Steps can be added, renamed, reordered and removed (unfinished ones only,
after a confirmation) on any unfinished task, even on a closed or future
day; completing them needs the open current day. Completing a step marks
the parent started and leaves it open. In this list one click on a step's
pastry completes or reopens it, with no pop-up over the steps below.

**Feedback.** A pop-up appears only for a result that is out of sight (such as
planning from Tasks & categories), an offered action (Undo, capture) or the reason
nothing happened. Every other result shows where it happens and is only
announced to screen readers (`Notice` in `MacaronApp.tsx`).

**Changes from another tab.** When the page takes what another tab saved, a
strip in the header says so ("Updated from another tab: 2 tasks added, 1
completed"), in sight wherever the page is scrolled to. *Show* lists every
change. It stays until dismissed, and later updates join its list, so each
thing is told once, as it ended up (`addChanges`). Cards of changed tasks
carry a dot for as long. If a draft in the details panel would replace a
detail the other tab changed, the panel says which. Each field remembers its
value when editing began. A matching value settles it, and dismissing the
notice leaves unresolved warnings in place. If the task disappears, its
draft stays editable above quick capture. Save it as a new, independent task
or confirm discarding it. Leaving still asks first.

The list comes from
comparing the two documents (`model/compare.ts`), so a new field or action
that people can see needs a case there. The start of a new day, and a version
or backup the person chose to load, are not reported.

**Deleting.** *Delete task* (the trash button on every listed open task and
focus card, or the details panel)
opens its own confirmation and never touches another task's draft. Changes
to the item, its steps or linked ideas invalidate an outstanding deletion
confirmation. Unrelated edits can still arrive. A
completed task cannot be deleted. Deleting a parent keeps its steps as
separate tasks in the color they had.

**Days.** The tab is *Daily box*, as it shows any date. Previous and next
buttons on either side of the date picker, and *Return to today*, switch the
one box between dates. A past date shows its recorded box. Its
plan is fixed, but its record can be corrected (`amend` in `model/day.ts`):
mark a planned task done or not done, or add something that was missed, open
task or new. Its Showcase lists the open tasks not already in that box; one
dragged into an empty place (or *Done this day* in its menu) is recorded
there, and one dropped on a full box or on small bites is recorded as
unplanned (`recordPlace`). Done tasks are not listed. Each change asks first,
naming the date, and a task done since shows its date instead. A future date can be planned (place, small bite, move, return,
resize) but not completed; planning a task for another day takes it out of
today's box. In the Calendar an open task can be dragged onto today or a
later date to plan it in that date's focus box, adding a row if it is full,
or as a small bite once the box is at its largest (`scheduleAction`); its
deadline does not change.
*Close day* files today's box in the collection; *Reopen today* takes it
back out and drops placements that are no longer valid.

**Flavors.** Six flavors (`FLAVOURS` in `model/day.ts`). A new task gets a
random flavor different from the last one created. Categories are optional
and map to a flavor shared by every task in them, managed under Tasks & categories
or set from the details panel; a category's flavor takes precedence over
the task's own. Names that differ only in case are the same category
(`findCategory`): adding one that exists is refused with a hint, and a color
picked for a task never recolors an existing category it then joins.

**Ideas notebook.** Notes with a title, optional topic and body, saved as
they are typed, searchable by all three. *Make task* creates one linked task
from a note, once. Removing a note keeps its task.

**Storage notice.** A banner above every view says that work is saved only in
this browser profile and offers *Export backup*, *Share backup* where the
device can, and *Restore backup*; on phones the explanation folds behind *Why
it matters*. The footer shows whether the latest change is saved.

**Header and views.** The header stays at the top; on phones only its view
buttons do, and the brand row scrolls away. Another view opens at its top.

## Data and storage

- **One versioned document** (`MacaronDocument`, version 2) in IndexedDB:
  database `petit-four`, store `documents`, key `macaron`
  (`model/storage.ts`). Macaron uses no `localStorage` of its own.
- **Identity, placement and record are separate.** A task has an id. A day
  refers to task ids in its places (`slots`) and small bites (`other`); a
  task has at most one placement in a day. A completion records the task
  id, its title, flavor and category at the time, and where it was (focus
  place, small bite or unplanned). Editing a task updates the current open
  day's completion records; closed days change only by an explicit correction.
- **Dates** are the device's local date (`localDate`). The page checks every
  30 s, on window focus and before every change. When the date changes the
  old day is closed (if it was not) and the new one starts from that date's
  plan, or empty with the same number of places. Unfinished tasks are not
  carried over; they return to the Showcase. A missed close never blocks
  the new day or moves earlier accomplishments into it. If the date moves
  back to a date with an archived box, that box is resumed.
- **Snapshots.** Closing a day stores a snapshot of its placed tasks (with
  their flavor) beside its completions, and replaces any archived box with
  the same date. The Collection shows today's live day in preference to an
  archived box of the same date (`collectionDays`), so progress appears
  there without closing. Reopening removes the archived box.
- **Future plans** are stored per date (`plans`) and dropped once their date
  arrives. A future date's box only holds unfinished tasks whose *Work on*
  date is that date.
- **A future date with a record.** A document used in a time zone ahead, or
  before the clock went back, has a box in `collection` for a date this
  device has not reached (`aheadRecord`). Its box shows that record under a
  note, can be planned like any future date, and lets an accomplishment be
  taken back after asking. Changes go into the record, not `plans`, so there is
  one copy, and it becomes the live box when the date arrives. Preview and
  arrival use the same placement rules. Only a completion on that date can
  keep a finished task in the box.
- **Validation.** A document from storage or a backup file comes in through
  `readDocument` (`model/validate.ts`) and nowhere else; a document from
  another device will too. It checks the shape (`isDocument`), migrates
  version 1, checks the result as the current version, then checks that the
  document is sound: dates are real `YYYY-MM-DD` dates (a cleared task date
  is an empty string), task ids are unique and steps form a tree.
- **Repair.** Two faults are repaired without asking, because nothing a
  person could use is lost: a task date that is not a date is removed, and
  tasks that are each other's steps become main tasks. The repaired document
  is saved and the page says that damaged details were removed. Anything
  else (a day without a real date, two tasks with one id) is refused: a
  backup file is not restored, and a stored document is left untouched while
  the page offers *Retry loading* and *Export what is saved*, the stored
  value as it is.
- **When the page cannot be shown.** An error while rendering shows the same
  export and *Reload* instead of a blank page (`ErrorBoundary` in
  `src/shared/ui/`). The export reads storage itself and needs nothing from
  the page.
- **Several tabs.** When another tab has saved (`watchStore` in
  `model/storage.ts`), on focus, and before starting a new day, a tab with
  nothing unsaved takes the version another tab stored. Writes are queued in
  order, and each first checks that the stored document is the one this page
  last loaded or saved. If it is not, the write is refused. When the only
  unsaved change is the move to a new day, the page takes the stored version;
  otherwise it keeps its changes in memory and offers *Export this page* and
  *Load other version*. Other failures keep the page's work and offer *Retry
  save*. An emptied store is never taken over the page's own copy.
- **Backups** are the whole document as JSON (`macaron-<date>.json`). Where
  the device can share a file, *Share backup* sends the same text as
  `macaron-<date>.txt`, since browsers do not all share JSON files.
  Restoring reads the file through `readDocument`, asks before replacing
  everything and moves it to today's date. It saves over whatever is stored,
  so it also ends a conflict, and says "Backup restored" only once it is
  saved; a failure shows as a save problem.
- **Leaving.** While an editor has unsaved edits, and after a failed save or
  a conflict, when the page holds the only copy, leaving for another page of
  the site asks first: the Petit Four link, the browser's Back and Forward
  (`useBlocker` in `MacaronApp.tsx`). A change of language is the same page
  and does not ask. Closing the tab, reloading, or going Back out of the
  site can only show the browser's own warning (`beforeunload`), which
  phones often skip.
- **Changing the shape** of the document means a version bump and a
  migration that keeps task ids, parent links, placements and snapshots, so
  old backups still restore.

## Earlier choices, and why

A record, not a rule. Each reason was true when it was written; if it no
longer holds, or a new design makes the question different, reopen it.

| Choice | Instead of | Reason at the time |
|---|---|---|
| Pastry states as assembly with a ghost outline (option C): solid lower shell, piped mound when started, top shell pressing the filling on completion | (A) pure assembly from parts | Less recognizable. |
| | (B) the outline filling in solid | Kept as the fallback if C looks too empty at real size. |
| | Rotated pastries and checkmarks | Rejected; no reason recorded. |
| Planned looks inviting, not faded or disabled | A faint placeholder | A planned task is an intention, not an empty place. |
| Hold the pastry 2.4 s to complete, release commits; the whole pastry is the target | A direct click toggle; small grip dots and completion links | Early use found completion and undo controls too small and drag handles fiddly. The hold was judged the safer of the two; selection, completion, drag and scrolling had to stay apart. Changed on 2026-12-15: it commits when the assembly is full, as waiting for the release made a finished macaron look unfinished. |
| Details panel below the box, replacing Recommended next, closed only deliberately | A new grid column; an anchored drawer or bottom sheet | Early use found the editor moving unrelated content. No reason recorded for preferring the inline panel to the drawer. |
| Drafts kept per task while the page is open | Losing the draft on switching cards | No reason recorded. |
| Short-lived notice with Undo | A persistent recent-action panel | The panel had to be dismissed. |
| "Recommended next" | "Active focus" | It is a suggestion, not a claim about what the user is doing. |
| *Started* as persistent progress | An activity timer | No reason recorded. |
| Steps listed inline under the parent, which keeps its place | *Make smaller*, which put the step in the parent's place; a progress diagram or checkbox-heavy list | Do not displace the parent from its place or force a new form. |
| Resize with a small chevron tab on the box's edge, like Croissant's keyboard tab; never on its own when the box fills | A separate large control | No reason recorded. Changed on 2026-12-15: placing a task in a full box adds a row, because refusing the drop made people stop and resize first. |
| Steps as small smooth macarons in the main task's color | The same macaron as a main task; a dot and checkmark; neutral almond shells | The same macaron looked like an unrelated task. Almond set steps apart but lost the link to their task. |
| One dated box with previous and next in the existing header | Three days side by side; a second header | No reason recorded. Changed on 2026-12-19: the arrows sit on either side of the date picker, like the month arrows, and the tab became *Daily box* because "Today" did not fit past and planned days. |
| A past day's Showcase records a dropped task as done that day, after asking | Planning a past box like today; listing done tasks to move their record | The owner wanted past days usable with all their tasks while the plan stays fixed; a done task's date is changed with *Mark not done* on its day. |
| Calendar drops plan into the focus box | A small bite | Changed on 2026-12-19 at the owner's request: dragging a task to a date means choosing it as a focus. |
| Small bites as an area attached to the box, using the same macarons | A second task design | No reason recorded. |
| Showcase as the drop target for returning | A shelf or other removal metaphor | Provisional; the destination was left to be explored. |
| Calendar drops plan work without changing deadlines | Moving the due date | Tenet: intentions and deadlines are separate. |
| Random flavor per task, a category's flavor taking precedence | One default flavor | No reason recorded. |
| Writing-first Ideas notebook with explicit *Make task* | A knowledge base with backlinks, graph, canvas or a connections sidebar | Early use asked for a more substantial notebook; a writing space was approved first. Ideas are not unfinished tasks. Expanding it needs the owner's agreement. |
| Refuse a write when another tab changed the document | Merging | No reason recorded. |

## Visual direction

Follow [the brand](brand.md) and its [motion rules](brand.md#motion). The pastry
uses the 80×56 motif of `src/shared/logos/MacaronIcon.tsx` and
[the original mark](brand/marks.md); macarons carry most of the color.
Shared motion helpers are in `src/shared/motion/`. Detailed pastry geometry
and timing are not frozen.
