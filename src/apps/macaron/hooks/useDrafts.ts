import { useLayoutEffect, useState } from 'react';
import { hasUnsavedEdits, trackDraft, type EditorDraft, type TrackedDraft } from '../components/editorDraft';
import { taskFlavour, type MacaronDocument, type Task } from '../model/day';

export function useDrafts(doc: MacaronDocument | null) {
  const [drafts, setDrafts] = useState(new Map<string, TrackedDraft>());

  // A matching incoming field is settled. A missing task keeps its last editable copy.
  useLayoutEffect(() => {
    if (!doc) return;
    setDrafts(current => {
      if (!current.size) return current;
      const next = new Map(current);
      for (const [id, draft] of current) {
        const task = doc.tasks.find(t => t.id === id);
        if (!task) continue;
        const tracked = trackDraft(task, draft.changes, taskFlavour(doc, task), draft);
        if (Object.keys(tracked.base).length) next.set(id, tracked);
        else next.delete(id);
      }
      return next;
    });
  }, [doc]);

  function changeDraft(task: Task, changes: EditorDraft) {
    if (!doc) return;
    setDrafts(current => {
      const next = new Map(current);
      const tracked = trackDraft(task, changes, taskFlavour(doc, task), current.get(task.id));
      // Even reverting the last keystroke must leave a deleted task recoverable.
      if (Object.keys(tracked.base).length || !doc.tasks.some(t => t.id === task.id)) next.set(task.id, tracked);
      else next.delete(task.id);
      return next;
    });
  }
  function discardDraft(id: string) {
    setDrafts(current => {
      const next = new Map(current);
      next.delete(id);
      return next;
    });
  }
  const unsavedFor = (task: Task) => !!doc && hasUnsavedEdits(task, drafts.get(task.id)?.changes, doc.categories ?? {}, taskFlavour(doc, task));
  const missing = [...drafts.values()].filter(d => !doc?.tasks.some(t => t.id === d.task.id));
  const unsavedTasks = [...(doc?.tasks.filter(unsavedFor) ?? []), ...missing.map(d => d.task)];
  return { drafts, missing, unsavedFor, unsavedTasks, changeDraft, discardDraft, clearDrafts: () => setDrafts(new Map()) };
}
