import { useEffect, useRef, useState } from 'react';
import { chooseNewFlavour, emptyDocument, localDate, migrateDocument, rollDay, updateDocument } from '../model/day';
import type { Action, MacaronDocument, StoredDocument } from '../model/day';
import { loadDocument, saveDocument } from '../model/storage';

export function useMacaron() {
  const [doc, setDoc] = useState<MacaronDocument | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const writes = useRef<Promise<void>>(Promise.resolve());
  const revision = useRef(0);
  const latest = useRef<MacaronDocument | null>(null);
  const savedDocument = useRef<StoredDocument | null>(null);

  useEffect(() => {
    let active = true;
    setError(null);
    loadDocument().then(saved => {
      if (!active) return;
      const date = localDate();
      savedDocument.current = saved;
      const initial = saved ? rollDay(migrateDocument(saved), date) : emptyDocument(date);
      latest.current = initial;
      if (saved && initial !== saved) persist(initial);
      else setDoc(initial);
    }).catch(reason => {
      if (active) setError(reason instanceof Error ? reason.message : 'Could not load storage.');
    });
    return () => { active = false; };
  }, [loadAttempt]);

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
      if (current === revision.current) { setError(null); setSaving(false); }
    }).catch(reason => {
      if (current === revision.current) {
        setError(reason instanceof Error && reason.message.startsWith('Macaron changed') ? reason.message : 'Changes could not be saved on this device. Keep this page open and retry.');
        setSaving(false);
      }
    });
  }

  useEffect(() => {
    const checkDate = () => {
      const current = latest.current;
      if (current && current.day.date !== localDate()) persist(rollDay(current, localDate()));
    };
    const timer = window.setInterval(checkDate, 30_000);
    window.addEventListener('focus', checkDate);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', checkDate); };
  });

  function dispatch(action: Action) {
    const current = latest.current;
    if (!current) return false;
    const today = rollDay(current, localDate());
    const next = updateDocument(today, action.type === "add" || action.type === "already" || action.type === "promoteIdea" ? { ...action, flavour: action.flavour ?? chooseNewFlavour(today, Math.random()) } : action);
    if (next !== current) persist(next);
    return next !== today;
  }

  return { doc, error, saving, dispatch, replace: (next: StoredDocument) => persist(rollDay(migrateDocument(next), localDate())), retry: () => {
    if (latest.current) persist(latest.current);
    else setLoadAttempt(attempt => attempt + 1);
  } };
}
