import { useEffect, useRef, useState } from 'react';
import { chooseNewFlavour, emptyDocument, localDate, migrateDocument, rollDay, updateDocument } from '../model/day';
import type { Action, MacaronDocument, StoredDocument } from '../model/day';
import { ConflictError, loadDocument, saveDocument } from '../model/storage';

export function useMacaron() {
  const [doc, setDoc] = useState<MacaronDocument | null>(null);
  const [error, setError] = useState<{ text: string; conflict: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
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
      if (active) setError({ text: reason instanceof Error ? reason.message : 'Could not load storage.', conflict: false });
    });
    return () => { active = false; };
  }, [loadAttempt]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Shows the stored document in place of this page's, moved to today. */
  function adopt(stored: StoredDocument | null) {
    savedDocument.current = stored;
    savedRevision.current = ++revision.current;
    edited.current = false;
    const date = localDate();
    const next = stored ? rollDay(migrateDocument(stored), date) : emptyDocument(date);
    latest.current = next;
    setError(null);
    setSaving(false);
    if (stored && next !== stored) persist(next);
    else setDoc(next);
  }

  function persist(next: MacaronDocument) {
    latest.current = next;
    setDoc(next);
    setSaving(true);
    const current = ++revision.current;
    // Serialize writes, including after a failed write, so older saves cannot win.
    writes.current = writes.current.catch(() => {}).then(async () => {
      await saveDocument(next, savedDocument.current);
      savedDocument.current = next;
    });
    writes.current.then(() => {
      if (current !== revision.current) return;
      savedRevision.current = current;
      edited.current = false;
      setError(null);
      setSaving(false);
    }).catch(async reason => {
      if (current !== revision.current) return;
      const conflict = reason instanceof ConflictError;
      // Every open tab starts the new day. With nothing of the user's to lose, take the other tab's.
      if (conflict && !edited.current && await loadSaved()) return;
      if (current !== revision.current) return;
      setError({ text: conflict ? reason.message : 'Changes could not be saved on this device. Keep this page open and retry.', conflict });
      setSaving(false);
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
      if (next !== current) persist(next);
    };
    /** Catches up with other tabs while this one has nothing unsaved. */
    const sync = async () => {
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
    const onFocus = () => void sync();
    const onVisible = () => { if (document.visibilityState === 'visible') void sync(); };
    const timer = window.setInterval(() => {
      if (latest.current && latest.current.day.date !== localDate()) void sync();
    }, 30_000);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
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
    if (next !== current) persist(next);
    return next !== today;
  }

  return {
    doc, error: error?.text ?? null, conflict: !!error?.conflict, saving, dispatch,
    replace: (next: StoredDocument) => {
      edited.current = true;
      persist(rollDay(migrateDocument(next), localDate()));
    },
    retry: () => {
      if (latest.current) persist(latest.current);
      else setLoadAttempt(attempt => attempt + 1);
    },
    /** Settles a conflict with the version another tab saved. */
    takeSaved: async () => {
      await writes.current.catch(() => {});
      return loadSaved();
    },
  };
}
