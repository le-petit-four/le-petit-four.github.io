import { useEffect, useRef, useState } from 'react';
import { chooseNewFlavour, emptyDocument, localDate, rollDay, updateDocument } from '../model/day';
import type { Action, MacaronDocument, StoredDocument } from '../model/day';
import { addChanges, compareDocuments, type Change } from '../model/compare';
import { ConflictError, loadDocument, saveDocument, StorageError, watchStore, type StorageProblem } from '../model/storage';
import { readDocument } from '../model/validate';

export function useMacaron() {
  const [doc, setDoc] = useState<MacaronDocument | null>(null);
  const [error, setError] = useState<StorageProblem | null>(null);
  const [saving, setSaving] = useState(false);
  /** The stored document needed a repair before it could be shown. */
  const [repaired, setRepaired] = useState(false);
  /** What other tabs changed on this page since the person last dismissed it. */
  const [updates, setUpdates] = useState<Change[]>([]);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const writes = useRef<Promise<void>>(Promise.resolve());
  const revision = useRef(0);
  /** The last revision that reached storage; behind `revision` while work is unsaved. */
  const savedRevision = useRef(0);
  /** The unsaved work includes a change the user made, not only the move to a new day. */
  const edited = useRef(false);
  const latest = useRef<MacaronDocument | null>(null);
  const savedDocument = useRef<StoredDocument | null>(null);

  useEffect(() => {
    let active = true;
    setError(null);
    loadDocument().then(saved => {
      if (active) adopt(saved);
    }).catch(reason => {
      if (active) setError(reason instanceof StorageError ? reason.problem : 'load');
    });
    return () => { active = false; };
  }, [loadAttempt]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Shows the stored document in place of this page's, moved to today, and says what that changed. */
  function adopt(stored: StoredDocument | null) {
    const read = stored ? readDocument(stored) : null;
    // Nothing of this page's is given up for a document that cannot be used.
    if (stored && !read) { setError('unreadable'); return; }
    savedDocument.current = stored;
    savedRevision.current = ++revision.current;
    edited.current = false;
    const date = localDate();
    const next = read ? rollDay(read.doc, date) : emptyDocument(date);
    const before = latest.current;
    latest.current = next;
    if (before) {
      const found = compareDocuments(before, next);
      if (found.length) setUpdates(list => addChanges(list, found));
    }
    setError(null);
    setSaving(false);
    if (read?.repaired) setRepaired(true);
    if (stored && next !== stored) void persist(next);
    else setDoc(next);
  }

  /** Resolves to whether this document reached storage. `overwrite` saves over whatever is stored. */
  function persist(next: MacaronDocument, overwrite = false): Promise<boolean> {
    latest.current = next;
    setDoc(next);
    setSaving(true);
    const current = ++revision.current;
    // Serialize writes, including after a failed write, so older saves cannot win.
    writes.current = writes.current.catch(() => {}).then(async () => {
      await saveDocument(next, savedDocument.current, overwrite);
      savedDocument.current = next;
    });
    return writes.current.then(() => {
      if (current !== revision.current) return true;
      savedRevision.current = current;
      edited.current = false;
      setError(null);
      setSaving(false);
      return true;
    }, async reason => {
      if (current !== revision.current) return false;
      const conflict = reason instanceof ConflictError;
      // Every open tab starts the new day. With nothing of the user's to lose, take the other tab's.
      if (conflict && !edited.current && await loadSaved()) return false;
      if (current !== revision.current) return false;
      setError(conflict ? 'conflict' : 'save');
      setSaving(false);
      return false;
    });
  }

  /** Takes the stored document, discarding this page's, unless the page changes meanwhile. */
  async function loadSaved(): Promise<boolean> {
    const started = revision.current;
    try {
      const stored = await loadDocument();
      // An emptied store has nothing to take: this page may hold the only copy.
      if (!stored || started !== revision.current) return false;
      adopt(stored);
      return true;
    } catch { return false; }
  }

  useEffect(() => {
    const roll = () => {
      const current = latest.current;
      if (!current) return;
      const next = rollDay(current, localDate());
      if (next !== current) void persist(next);
    };
    /** Catches up with other tabs while this one has nothing unsaved. */
    const catchUp = async () => {
      const started = revision.current;
      if (latest.current && started === savedRevision.current) {
        try {
          const stored = await loadDocument();
          if (stored && started === revision.current && JSON.stringify(stored) !== JSON.stringify(savedDocument.current)) {
            adopt(stored);
            return;
          }
        } catch { /* The next save reports a storage problem. */ }
      }
      roll();
    };
    let running = false, again = false;
    /** One at a time: of two reads that overlap, the older could win. */
    const sync = async () => {
      again = true;
      if (running) return;
      running = true;
      while (again) { again = false; await catchUp(); }
      running = false;
    };
    // Told at once, a window in the background is up to date before it is clicked.
    const unwatch = watchStore(() => void sync());
    const onFocus = () => void sync();
    const onVisible = () => { if (document.visibilityState === 'visible') void sync(); };
    const timer = window.setInterval(() => {
      if (latest.current && latest.current.day.date !== localDate()) void sync();
    }, 30_000);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      unwatch();
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function dispatch(action: Action) {
    const current = latest.current;
    if (!current) return false;
    const today = rollDay(current, localDate());
    const next = updateDocument(today, action.type === "add" || action.type === "already" || action.type === "promoteIdea" ? { ...action, flavour: action.flavour ?? chooseNewFlavour(today, Math.random()) } : action);
    if (next !== today) edited.current = true;
    if (next !== current) void persist(next);
    return next !== today;
  }

  return {
    doc, error, conflict: error === 'conflict', saving, repaired, dispatch, updates,
    currentDocument: () => latest.current,
    dismissUpdates: () => setUpdates([]),
    /** Replaces everything with a restored backup, whatever another tab stored meanwhile. Resolves to whether it was saved. */
    replace: (next: MacaronDocument) => {
      edited.current = true;
      setUpdates([]);
      return persist(rollDay(next, localDate()), true);
    },
    retry: () => {
      if (latest.current) void persist(latest.current);
      else setLoadAttempt(attempt => attempt + 1);
    },
    /** Settles a conflict with the version another tab saved. */
    takeSaved: async () => {
      await writes.current.catch(() => {});
      const loaded = await loadSaved();
      // The person asked for that version: it is not news.
      if (loaded) setUpdates([]);
      return loaded;
    },
  };
}
