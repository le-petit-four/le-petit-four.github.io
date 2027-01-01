# Accounts and sync

**Agreed with the owner 2027-01-01. Built so far: steps 1 to 4 of the
[build order](#build-order). Nothing is sent anywhere yet.** The same Macaron on two devices, through an
optional account on Supabase; Croissant's saved graphs use the same parts
later. What is still open is under [To decide](#to-decide).

## Principles

- **Local first.** Every change is saved on the device before anything is
  sent. Signed out, offline, or with the service down, Macaron works as today.
- **Nothing changes unseen** (owner, 2027-01-01). Whatever sync changes on
  the page is said and can be looked at. When in doubt, show more.
- **Nothing is dropped unseen.** A change that cannot be combined is kept and
  shown, never discarded.
- **Never claim more than is true.** "Synced" means the server confirmed it.

## Decided

| Question | Answer |
|---|---|
| Conflicts between devices | Replay changes shown to be safe, and say what was merged. Show the rest. |
| Two devices fill the same place while apart | The one that arrives second takes the next free place, and the notice says so (2027-01-01). |
| Work on both sides at first sign-in | The person keeps one and exports the other first; never settled silently (2027-01-01). See [First sign-in](#first-sign-in). |
| Sign-in | Google first, GitHub as the second button. No email links. |
| Linking the two | Not built for now; see [Sign-in](#sign-in). |
| Mainland China | Not a target for accounts. |
| Supabase's pause after a quiet week | Accepted; the owner's daily use should prevent it. No keep-awake job. |
| Encryption | Plain documents while sync is tried out by the owner. End-to-end encryption is looked at again before others sign in; see [Privacy](#privacy-and-deletion). |
| How long an update notice stays | Until dismissed (2027-01-01). |
| A day this device has not reached | Editable, with a label saying why it has a record (2027-01-01). Built. |
| Privacy policy and account deletion | Both ready before sign-in opens to others. |
| Order | The open items in [Build order](#build-order) come before any sync code. |

## What the person sees

**Status.** Signed in, the header always shows one of these, in words as well
as an icon. Selecting it opens the sync panel.

| State | Text |
|---|---|
| Everything confirmed | Synced · 14:32 |
| Sending or reading | Syncing… |
| No connection | Offline · 3 changes waiting |
| Service not answering | Saved on this device · can't reach sync |
| A change needs a choice | 1 change needs you |
| Work on both sides, not yet chosen | Not syncing · choose which Macaron to keep |
| Page older than the saved document | Reload to keep syncing |
| Session ended | Sign in again to sync |

**Changes arriving from another device.** The page updates and a notice says
"Updated from MacBook: 2 tasks added, 1 completed", with *Show*. It stays until
dismissed, and so does a small mark on the changed cards. Nothing moves during a drag or a hold; the update waits for it to end.
An open editor keeps its draft. If the same task changed elsewhere, the editor
says so before saving.

**Changes combined from two devices.** The notice says "Combined with changes
from iPhone". *Show* lists what came from each device, by task title.
The copy from before the merge stays on this device until the next merge, and
the list offers *Export the version before*.

**A change that needs a choice.** Each one is listed with both sides:

> **Call the bank** · title changed on both devices
> This device: *Call the bank about the card*
> MacBook: *Call the bank on Monday*
> [Use this one] [Keep MacBook's]

Until it is answered the synced version shows on the page, and this device's
version waits in the list, across reloads. Other work carries on.

**Sync panel.** The account (email and provider), this device's name
(editable), the last sync, recent changes by device, *Sync now*, *Sign out*
and *Delete account*.

## Combining two devices

Each device keeps three things: the last document the server confirmed (the
*base*), its revision, and the actions made since (the *pending* list). When
the server refuses a write because another device wrote first:

1. Fetch the newer document and read it through `readDocument`. Check its
   generation before considering any pending action.
2. Replay the pending actions on it, in order, by the rules below.
3. Check the result (below). If it fails, merge nothing and ask about the
   whole document, as the banner between tabs does.
4. Save it on this device, send it, and show what was combined.

### Whole-document replacement

Creation, restoring a backup and explicitly replacing the account copy each
allocate a fresh generation ID. Ordinary writes preserve it. Compare both
generation and revision atomically on write. Persist them alongside the base
and scope write receipts to the generation. A stale response or a lost reply
must never cause a replacement to be retried against a new generation.

On a different generation, stop replay. Keep the local copy, pending and held
actions, and the incoming copy separately. Report the replacement. With local
work, use the first-sign-in choice and export safeguards before switching.
Without local work, adopt the new generation and reset the old base and queues.
Test an offline device returning after replacement, including reused task IDs.

### Which actions are safe

"Unchanged" means the newer document has the same value as the base, or
already has the value this device wants.

| Action | Replayed when | Otherwise |
|---|---|---|
| `add`, `already`, `idea`, `recover` | New IDs are free and any shared category change is safe | Ask on collision or conflicting shared color |
| `step` | The main task exists and is open | Ask |
| `complete` | The task is open | Done on both: keep the first record and say so. Deleted elsewhere: ask |
| `undo` | That completion exists | Nothing to do |
| `edit`, `ideaEdit`, `start`, `categoryFlavour` | Every field this device changed is unchanged | Ask about those fields; replay the others |
| `delete`, `removeIdea` | The item is unchanged | Ask |
| `promoteIdea` | The idea is unchanged and has no task | Ask |
| `plan`, `other`, `return` | The task's placement is unchanged | Ask |
| `plan` into a place now taken | Always: it takes the next free place, adding a row if the box is full, and the notice says so | At the largest size: a small bite, and say so |
| `move`, `stepMove`, `capacity`, `close`, `reopen` | That box, or that list of steps, is unchanged | Keep the other device's arrangement and say so |

- Once an action on a task is held for a choice, later actions on that task
  are held with it. Track dependencies across IDs too. Deleting a parent
  detaches its steps and unlinks ideas. Promotion creates a task and links
  its idea. Completing a step can start its parent. Color edits can affect
  a shared category, and moves affect both source and destination boxes.
  For each case test a conflicting dependency and an unrelated action that
  should still proceed. Hold dependent actions together until resolved.
- `edit` always includes the title and may include other fields. Derive
  actual changes against the document immediately before each action.
- Typing in Ideas makes an action per keystroke. Consecutive `ideaEdit`
  actions on one idea are stored as one.

### Dates

An action such as `complete` means "on the current day", and two devices can
be on different days. So each pending action is stored with its date:

- **The newer document is on the same date:** replay as it is.
- **It is on an earlier date:** roll it forward first, then replay.
- **It is on a later date:** `complete`, `already` and `undo` become `amend`
  on the earlier date, which already corrects a past box. Placements for a
  day that has passed are left out and listed; the task itself remains.

**Moving to a new day is never sent by itself**, only with a change the person
made. Otherwise two open devices in different time zones would each roll the
document to their own date and send it back, without end.

### Checking a merge

Build notices with `compareDocuments`. Verify a merge separately, before
saving, using raw IDs and explicit effects of accepted actions. For the base,
local and incoming documents, account for every task, idea and completion by
its own ID. Require an accepted deletion, undo or explicitly resolved duplicate
for each omission. A completion on the same task with a different ID cannot
silently satisfy this check. Verify parent and idea links, completion dates,
placements and uniqueness, accounting for closed-day snapshots and the live
copy of today. Require `readDocument` to succeed without repair. If any check
fails, keep both versions and request a whole-document choice. Test each
failure even when the notice would show no difference.

### A lost reply

A write can succeed and its reply get lost. Sending again is refused as out of
date, and replaying would then apply the changes twice, or redo something
another device has since undone. Each write therefore has an id, and the
server keeps the recent ones with the document. If this device's id is among
them, those actions are already in and leave the pending list. A device away
long enough for its id to drop off the list asks instead of replaying.

## Parts

```text
src/shared/sync/        knows no app and no backend
  engine                when to read, write, retry and merge; the status
  remote                the interface below, and an in-memory one for tests
  supabase              the same interface on Supabase, loaded on demand
src/apps/macaron/model/
  compare               differences between two documents
  replay                the rules above
```

```ts
interface Revision { generation: string; rev: number }
interface RemoteCopy extends Revision { body: unknown; device: string; savedAt: string; recentWrites: string[] }

interface RemoteStore {
  read(app: string, docId: string): Promise<RemoteCopy | null>;
  /** Refused as 'stale' unless the stored generation and revision match `expected` (null: none stored). */
  write(app: string, docId: string, body: unknown, expected: Revision | null, generation: string, writeId: string, device: string): Promise<Revision | 'stale'>;
}
```

- **On the device.** A second IndexedDB store holds the account id, base,
  revision, pending and held actions. The document and its pending list are
  written in one transaction, so a crash cannot separate them. This raises the
  database version; the document's own shape does not change.
- **One tab syncs at a time** (Web Locks). The others follow through the
  stored document, as they do today.
- **When.** On opening, on focus, on reconnecting, about 2 s after the last
  change, and every minute while visible. Failures retry with growing delays.
  Live updates (Supabase Realtime) can come later behind the same interface.
- **A newer document version** than this page knows is not damaged: stop
  syncing, keep saving locally, and ask for a reload. Never write over it.
- `supabase-js` loads only when signed in or signing in.

## Supabase

One table for all apps, one row per document:

```sql
create table documents (
  owner         uuid not null default auth.uid() references auth.users on delete cascade,
  app           text not null check (app in ('macaron', 'croissant')),
  doc_id        text not null,
  generation    uuid not null,
  rev           bigint not null,
  body          jsonb not null check (octet_length(body::text) < 2000000),
  recent_writes text[] not null default '{}',
  device        text not null,
  saved_at      timestamptz not null default now(),
  primary key (owner, app, doc_id)
);
alter table documents enable row level security;
```

- **Access.** Row-level security lets a signed-in person read and write only
  rows where `owner = auth.uid()`; nobody signed out reaches the table. This
  is the real protection: the publishable key in the site's code is public by
  design. The secret key never enters this repository or the site.
- **Writing** goes through one database function that compares the generation and
  revision, raises the revision and records the write id in one step. It runs with the caller's
  rights, so row-level security still applies.
- **Comparing.** `jsonb` does not keep the order of keys, so a document from
  the server is compared by revision or by content, never by its JSON text as
  `saveDocument` does between tabs.
- The schema and its policies are SQL files in this repository.

## Sign-in

- Two buttons, *Continue with Google* and *Continue with GitHub*. The one last
  used on this device is marked.
- Signing in leaves the page, so it first waits for the save to finish and
  asks about unsaved drafts. It returns to the same page and language.
- **Linking is mostly automatic.** Supabase joins sign-ins that share an email
  address into one account, so trying one and then the other usually works.
  With different addresses they are two accounts. The page then says "Nothing
  is saved in this account yet", names the account, and says which provider
  was used here before. Linking by hand exists in Supabase as a beta and can
  come later.
- Without a custom domain Google's screen names `<project>.supabase.co`, not
  Petit Four. Brand verification takes some days and needs checking.

### First sign-in

What happens the first time a device signs in to an account:

| This device | Account | What happens |
|---|---|---|
| Empty | Empty | Nothing to ask |
| Has work | Empty | Ask before uploading: "Save this Macaron to your account?" |
| Empty | Has work | Load it, and say so |
| Has work | Has work | Stop and ask; see below |

**Work on both sides needs care.** Someone uses Macaron separately on a phone
and a laptop. They sign in on the phone, whose tasks become the account's.
Then they sign in on the laptop, which has its own. The two share no base, so
they cannot be replayed, and a person who expects "sync" to mean "combine"
could lose a whole notebook without understanding why. So:

- Nothing is uploaded, loaded or replaced until they choose. Closing the
  question leaves both as they were, with sync off and the status saying why.
- The question says first that the two will **not** be combined. It shows both
  side by side: where each is, how many tasks and days it has, when it last
  changed, and a few task titles to recognize it by.
- The buttons name the result, "Keep this device's" and "Keep the account's",
  and neither is preselected.
- The one not kept is exported before it is replaced. If the export fails,
  nothing is replaced. A copy also stays on this device, and the sync panel
  offers it until the person removes it.
- If the account's is replaced, the other devices say so when they next sync,
  rather than showing it as many small changes.

Combining the two could come later, but would show a task typed on both
devices twice.

### Signing out

Signing out keeps the copy on the device and stops syncing. With changes
waiting it says so first. *Remove from this device* is a separate choice, for
a shared computer. The copy remembers its account: another account signing in
never receives it without asking.

## Privacy and deletion

- A `/privacy` page in the three languages, linked from sign-in and the
  footer: what is stored (email, name and picture from the provider,
  documents, device names), where, why, and how to export or delete it.
- It says plainly who can read the documents. Without end-to-end encryption
  that includes whoever runs the project.
- **End-to-end encryption** (noted by the owner, 2027-01-01): people may not
  want to trust a stranger's site with their tasks, and a privacy policy only
  promises what encryption would ensure. It is left out of the first version
  and decided before sign-in opens to others. The design leaves room for it:
  merging happens on the device and the server never looks inside `body`, so
  an encrypted body can take its place. What it costs: signing in with Google
  gives no secret to make a key from, so a person would need a recovery phrase
  or a second device to approve a new one, and losing both loses the synced
  copy. Dates, sizes and device names would stay visible.
- *Delete account* asks first, offers an export, then removes the account and
  every document in it. The copy on the device stays unless chosen otherwise.
- Supabase's documented way to delete a user needs the secret key, so the
  browser cannot do it. This needs a small server function that deletes only
  the caller. An issued access token stays valid until it expires, so the
  save function also has to fail for a deleted user; the reference to
  `auth.users` does that.

## Build order

Each step is useful or testable alone and passes all four checks.

**First, the open items** (built 2027-01-01, described in
[macaron.md](macaron.md)):

1. **Stale window.** A tab tells the others when it has saved, so an idle
   window catches up before it is clicked. The banner stays for the rest.
2. **A day this device has not reached** shows its record and can be planned.
3. **Sharing the backup file** through the system share sheet.

**Then sync:**

4. `compare`, with its notices used between tabs first (built 2027-01-01,
   `model/compare.ts` and `components/UpdateNotice.tsx`). Left for step 6:
   naming the device, and holding an update back during a drag or a hold.
5. `replay`, with its tests. No interface.
6. The engine against the in-memory remote, and the status and sync panel.
7. Supabase: schema, policies, sign-in. Only for the owner at first.
8. Privacy page and account deletion, then open to everyone.

## Tests

- **Replay:** every row of the two tables above, and the three date cases.
- **Random runs:** two simulated devices make random actions, go offline, lose
  replies and sit on different dates. Afterward both hold the same document,
  and nothing is missing that nobody removed.
- **Time zones:** two open devices on different dates stop writing.
- **First sign-in with work on both sides:** closing the question, a failed
  export and each choice; neither document is ever lost.
- **Access:** two real accounts against a test project; neither can read or
  write the other's rows, nor can a signed-out visitor.
- **By hand:** a phone and a laptop, including airplane mode and a reload with
  changes waiting.

## To decide

- **End-to-end encryption**, before sign-in opens to others. See
  [Privacy](#privacy-and-deletion).

## To check while building

- Sign-in without a server using the PKCE flow. Supabase documents PKCE for
  server-side use, though its browser client has the option.
- The return address on GitHub Pages for each language, with its query kept.
- Whether the server function for deletion can be a database function, which
  is less to run than an Edge Function.
- The Supabase region. It decides where data is stored and is hard to change.

Supabase facts were read in its documentation on 2027-01-01: [identity
linking](https://supabase.com/docs/guides/auth/auth-identity-linking),
[Google sign-in](https://supabase.com/docs/guides/auth/social-login/auth-google),
[user data](https://supabase.com/docs/guides/auth/managing-user-data) and
[API keys](https://supabase.com/docs/guides/api/api-keys).
