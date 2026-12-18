import { describe, expect, it } from 'vitest';
import { collectionDays, chooseNewFlavour, emptyDocument, getDay, localDate, rollDay, taskFlavour, updateDocument } from '../../src/apps/macaron/model/day';

describe('Macaron daily workflow', () => {
  it('reopens today without duplicating its snapshot and retains task details', () => {
    let doc = emptyDocument('2026-12-14');
    doc = updateDocument(doc, { type: 'add', id: 'a', title: 'Prepare' });
    doc = updateDocument(doc, { type: 'edit', id: 'a', title: 'Prepare', notes: 'Bring notes', dueDate: '2026-12-20', estimateMinutes: 30 });
    doc = updateDocument(doc, { type: 'plan', id: 'a', slot: 0 });
    doc = updateDocument(doc, { type: 'complete', id: 'a', completionId: 'c' });
    doc = updateDocument(doc, { type: 'close' });
    doc = updateDocument(doc, { type: 'reopen' });
    expect(doc.collection).toHaveLength(0);
    doc = updateDocument(doc, { type: 'undo', completionId: 'c' });
    expect(doc.tasks[0]).toMatchObject({ done: false, notes: 'Bring notes', dueDate: '2026-12-20', estimateMinutes: 30 });
    doc = updateDocument(doc, { type: 'close' });
    expect(doc.collection).toHaveLength(1);
  });

  it('moves places without losing either task or a completion', () => {
    let doc = emptyDocument('2026-12-14');
    doc = updateDocument(doc, { type: 'add', id: 'a', title: 'First' });
    doc = updateDocument(doc, { type: 'add', id: 'b', title: 'Second' });
    doc = updateDocument(doc, { type: 'plan', id: 'a', slot: 0 });
    doc = updateDocument(doc, { type: 'plan', id: 'b', slot: 1 });
    doc = updateDocument(doc, { type: 'complete', id: 'a', completionId: 'c' });
    doc = updateDocument(doc, { type: 'move', from: 0, to: 1 });
    expect(doc.day.slots).toEqual(['b', 'a', null]);
    expect(doc.day.completions[0].taskId).toBe('a');
  });
  it('keeps task identity when planning, returning and making a smaller step', () => {
    let doc = emptyDocument('2026-12-14');
    doc = updateDocument(doc, { type: 'add', id: 'goal', title: 'Improve vector fields' });
    doc = updateDocument(doc, { type: 'plan', id: 'goal', slot: 0 });
    doc = updateDocument(doc, { type: 'step', id: 'step', parentId: 'goal', title: 'Sketch arrows' });
    doc = updateDocument(doc, { type: 'plan', id: 'step', slot: 1 });
    expect(doc.day.slots).toEqual(['goal', 'step', null]);
    expect(doc.tasks.find(t => t.id === 'step')?.parentId).toBe('goal');
    doc = updateDocument(doc, { type: 'complete', id: 'step', completionId: 'c1' });
    expect(doc.tasks.find(t => t.id === 'goal')?.done).toBe(false);
    expect(doc.day.completions).toHaveLength(1);
    doc = updateDocument(doc, { type: 'undo', completionId: 'c1' });
    expect(doc.tasks.find(t => t.id === 'step')?.done).toBe(false);
    expect(doc.day.completions).toHaveLength(0);
    doc = updateDocument(doc, { type: 'return', id: 'step' });
    expect(doc.day.slots).toEqual(['goal', null, null]);
    expect(doc.tasks).toHaveLength(2);
  });

  it('records unplanned work with a full box and prevents duplicate completion', () => {
    let doc = emptyDocument('2026-12-14');
    for (let i = 0; i < 3; i++) {
      doc = updateDocument(doc, { type: 'add', id: String(i), title: `Task ${i}` });
      doc = updateDocument(doc, { type: 'plan', id: String(i), slot: i });
    }
    doc = updateDocument(doc, { type: 'already', id: 'extra', completionId: 'c', title: 'Helped a friend' });
    expect(doc.day.completions[0].planned).toBe(false);
    expect(updateDocument(doc, { type: 'complete', id: 'extra', completionId: 'c2' })).toBe(doc);
    expect(updateDocument(doc, { type: 'plan', id: 'extra', slot: 0 })).toBe(doc);
  });

  it('preserves dated snapshots through edits, closing and rollover', () => {
    let doc = emptyDocument('2026-12-14');
    doc = updateDocument(doc, { type: 'add', id: 'a', title: 'Original' });
    doc = updateDocument(doc, { type: 'add', id: 'b', title: 'Unfinished' });
    doc = updateDocument(doc, { type: 'plan', id: 'a', slot: 0 });
    doc = updateDocument(doc, { type: 'plan', id: 'b', slot: 1 });
    doc = updateDocument(doc, { type: 'complete', id: 'a', completionId: 'c' });
    doc = updateDocument(doc, { type: 'close' });
    expect(updateDocument(doc, { type: 'close' })).toBe(doc);
    doc = updateDocument(doc, { type: 'edit', id: 'a', title: 'Changed' });
    doc = rollDay(doc, '2026-12-17');
    expect(doc.collection).toHaveLength(1);
    expect(doc.collection[0].completions[0].title).toBe('Original');
    expect(doc.day.slots).toEqual([null, null, null]);
    expect(doc.tasks.find(t => t.id === 'b')?.done).toBe(false);
    expect(rollDay(doc, '2026-12-17')).toBe(doc);
  });

  it('archives an unclosed day under its original date', () => {
    let doc = emptyDocument('2026-12-14');
    doc = updateDocument(doc, { type: 'already', id: 'a', completionId: 'c', title: 'Errand' });
    doc = rollDay(doc, '2026-12-15');
    expect(doc.collection[0].date).toBe('2026-12-14');
    expect(doc.collection[0].completions).toHaveLength(1);
    expect(doc.day.completions).toHaveLength(0);
  });

  it('uses local calendar dates and ignores blank titles', () => {
    expect(localDate(new Date(2026, 0, 2, 23, 59))).toBe('2026-01-02');
    const doc = emptyDocument('2026-01-02');
    expect(updateDocument(doc, { type: 'add', id: 'a', title: '   ' })).toBe(doc);
  });
});

describe('Flexible daily planning', () => {
  it('allows peripheral tasks with a full box and moves them without duplication', () => {
    let doc = emptyDocument('2026-12-14');
    for (let i = 0; i < 8; i++) {
      doc = updateDocument(doc, { type: 'add', id: String(i), title: `Task ${i}` });
      doc = i < 3 ? updateDocument(doc, { type: 'plan', id: String(i), slot: i }) : updateDocument(doc, { type: 'other', id: String(i) });
    }
    expect(doc.day.other).toHaveLength(5);
    doc = updateDocument(doc, { type: 'capacity', size: 6 });
    doc = updateDocument(doc, { type: 'plan', id: '3', slot: 3 });
    expect(doc.day.other).not.toContain('3');
    doc = updateDocument(doc, { type: 'capacity', size: 3 });
    expect(doc.day.other).toContain('3');
    doc = updateDocument(doc, { type: 'complete', id: '3', completionId: 'c' });
    expect(doc.day.completions[0]).toMatchObject({ area: 'other', planned: true });
    doc = updateDocument(doc, { type: 'edit', id: '3', title: 'Corrected' });
    expect(doc.day.completions[0].title).toBe('Corrected');
    doc = rollDay(doc, '2026-12-15');
    expect(doc.day.other).toEqual([]);
    expect(doc.collection[0].completions[0].title).toBe('Corrected');
    expect(doc.tasks.filter(t => !t.done)).toHaveLength(7);
  });

  it('schedules future tasks separately from deadlines', () => {
    let doc = emptyDocument('2026-12-14');
    doc = updateDocument(doc, { type:'add', id:'a', title:'Future task' });
    doc = updateDocument(doc, { type:'plan', id:'a', slot:0 });
    doc = updateDocument(doc, { type:'edit', id:'a', title:'Future task', plannedDate:'2026-12-15', dueDate:'2026-12-20' });
    expect(doc.day.slots[0]).toBeNull();
    doc = rollDay(doc, '2026-12-15');
    expect(doc.day.other).toEqual(['a']);
    expect(doc.tasks[0].dueDate).toBe('2026-12-20');
  });

  it('keeps brainstorm ideas independent until explicitly promoted', () => {
    let doc = emptyDocument('2026-12-14');
    doc = updateDocument(doc, { type:'idea', id:'i', title:'Explore' });
    expect(doc.tasks).toHaveLength(0);
    doc = updateDocument(doc, { type:'promoteIdea', id:'i', taskId:'a' });
    expect(doc.tasks[0].title).toBe('Explore');
    expect(doc.ideas[0].taskId).toBe('a');
    expect(updateDocument(doc, { type:'promoteIdea', id:'i', taskId:'b' })).toBe(doc);
  });
});

describe('Assembly and dated trays', () => {
  it('keeps a parent in its place when a step starts it, and snapshots category color', () => {
    let doc = emptyDocument('2026-12-14');
    doc = updateDocument(doc,{type:'add',id:'parent',title:'Research'});
    doc = updateDocument(doc,{type:'edit',id:'parent',title:'Research',category:'Research',flavour:'lavande'});
    doc = updateDocument(doc,{type:'plan',id:'parent',slot:0});
    doc = updateDocument(doc,{type:'step',id:'step',parentId:'parent',title:'Read'});
    doc = updateDocument(doc,{type:'complete',id:'step',completionId:'c1'});
    expect(doc.day.slots[0]).toBe('parent');
    expect(doc.tasks[0]).toMatchObject({started:true,done:false});
    doc = updateDocument(doc,{type:'complete',id:'parent',completionId:'c2'});
    expect(doc.day.completions[1]).toMatchObject({flavour:'lavande',category:'Research'});
    doc = updateDocument(doc,{type:'close'});
    doc = updateDocument(doc,{type:'edit',id:'parent',title:'Research',category:'Research',flavour:'pistache'});
    expect(doc.collection[0].completions[1].flavour).toBe('lavande');
  });

  it('edits a future tray without rolling today and retains focus slots on rollover', () => {
    let doc = emptyDocument('2026-12-14');
    doc = updateDocument(doc,{type:'add',id:'a',title:'Future'});
    doc = updateDocument(doc,{type:'plan',id:'a',slot:0});
    doc = updateDocument(doc,{type:'forDay',date:'2026-12-15',action:{type:'capacity',size:6}});
    doc = updateDocument(doc,{type:'forDay',date:'2026-12-15',action:{type:'plan',id:'a',slot:4}});
    expect(doc.day.date).toBe('2026-12-14');
    expect(doc.day.slots[0]).toBeNull();
    expect(doc.plans?.[0].slots[4]).toBe('a');
    expect(doc.tasks[0].plannedDate).toBe('2026-12-15');
    doc = rollDay(doc,'2026-12-15');
    expect(doc.day.slots[4]).toBe('a');
    expect(doc.day.other).not.toContain('a');
    expect(doc.plans).toEqual([]);
    expect(doc.collection[0].date).toBe('2026-12-14');
    expect(updateDocument(doc,{type:'forDay',date:'2026-12-14',action:{type:'capacity',size:6}})).toBe(doc);
  });
});

it('returns and reschedules unfinished tasks without changing deadlines', () => {
  let doc=emptyDocument('2026-12-14');
  doc=updateDocument(doc,{type:'add',id:'a',title:'Task'});
  doc=updateDocument(doc,{type:'edit',id:'a',title:'Task',dueDate:'2026-12-20'});
  doc=updateDocument(doc,{type:'plan',id:'a',slot:0});
  doc=updateDocument(doc,{type:'return',id:'a'});
  expect(doc.day.slots[0]).toBeNull();
  expect(doc.tasks[0].plannedDate).toBeUndefined();
  doc=updateDocument(doc,{type:'forDay',date:'2026-12-16',action:{type:'other',id:'a'}});
  expect(doc.tasks[0]).toMatchObject({plannedDate:'2026-12-16',dueDate:'2026-12-20'});
  doc=updateDocument(doc,{type:'forDay',date:'2026-12-16',action:{type:'return',id:'a'}});
  expect(doc.tasks[0].plannedDate).toBeUndefined();
});

it('manages shared category flavors independently of individual task edits', () => {
  let doc=emptyDocument('2026-12-14');
  doc=updateDocument(doc,{type:'categoryFlavour',category:' Study ',flavour:'citron'});
  expect(doc.categories).toEqual({Study:'citron'});
  doc=updateDocument(doc,{type:'add',id:'a',title:'Study'});
  doc=updateDocument(doc,{type:'edit',id:'a',title:'Study',category:'Study'});
  doc=updateDocument(doc,{type:'complete',id:'a',completionId:'c'});
  doc=updateDocument(doc,{type:'categoryFlavour',category:'Study',flavour:'lavande'});
  expect(doc.categories?.Study).toBe('lavande');
  expect(doc.day.completions[0].flavour).toBe('citron');
});

it('gives uncategorized macarons durable individual flavors without repeating the previous creation', ()=>{
  let doc=emptyDocument('2026-12-14');
  const chosen=chooseNewFlavour(doc,.6);
  doc=updateDocument(doc,{type:'add',id:'a',title:'A',flavour:chosen});
  expect(taskFlavour(doc,doc.tasks[0])).toBe(chosen);
  for(const sample of [0,.1,.3,.5,.9,.999]) expect(chooseNewFlavour(doc,sample)).not.toBe(chosen);
  const second=chooseNewFlavour(doc,.6);
  doc=updateDocument(doc,{type:'add',id:'b',title:'B',flavour:second});
  expect(doc.tasks.map(t=>t.flavour)).toEqual([chosen,second]);
  doc=updateDocument(doc,{type:'edit',id:'b',title:'B',flavour:'citron'});
  expect(taskFlavour(doc,doc.tasks[1])).toBe('citron');
  for(const sample of [0,.5,.999]) expect(chooseNewFlavour(doc,sample)).not.toBe('citron');
  doc=updateDocument(doc,{type:'edit',id:'b',title:'B',category:'Study',flavour:'lavande'});
  doc=updateDocument(doc,{type:'categoryFlavour',category:'Study',flavour:'pistache'});
  expect(taskFlavour(doc,doc.tasks[1])).toBe('pistache');
  expect(taskFlavour(doc,doc.tasks[0])).toBe(chosen);
  doc=updateDocument(doc,{type:'complete',id:'b',completionId:'c'});
  doc=updateDocument(doc,{type:'categoryFlavour',category:'Study',flavour:'citron'});
  expect(doc.day.completions[0].flavour).toBe('pistache');
});

it('updates the explicitly edited current completion color without recoloring a closed collection',()=>{
  let doc=emptyDocument('2026-12-14');
  doc=updateDocument(doc,{type:'add',id:'a',title:'A',flavour:'chocolat'});
  doc=updateDocument(doc,{type:'plan',id:'a',slot:0});
  doc=updateDocument(doc,{type:'complete',id:'a',completionId:'c'});
  doc=updateDocument(doc,{type:'edit',id:'a',title:'A',flavour:'citron'});
  expect(doc.day.completions[0].flavour).toBe('citron');
  doc=updateDocument(doc,{type:'close'});
  doc=updateDocument(doc,{type:'edit',id:'a',title:'A',flavour:'lavande'});
  expect(doc.collection[0].completions[0].flavour).toBe('citron');
});

it('projects a single live current collection box, and leaves prior snapshots unchanged',()=>{
  let doc=emptyDocument('2026-12-14');
  doc=updateDocument(doc,{type:'add',id:'a',title:'A'});
  doc=updateDocument(doc,{type:'complete',id:'a',completionId:'c'});
  expect(collectionDays(doc)).toEqual([doc.day]);
  expect(doc.collection).toHaveLength(0);
  doc=updateDocument(doc,{type:'close'});
  expect(collectionDays(doc)).toHaveLength(1);
  doc=updateDocument(doc,{type:'reopen'});
  doc=updateDocument(doc,{type:'undo',completionId:'c'});
  expect(collectionDays(doc)[0].completions).toHaveLength(0);
  doc=updateDocument(doc,{type:'complete',id:'a',completionId:'c2'});
  doc=rollDay(doc,'2026-12-15');
  expect(collectionDays(doc).map(box=>box.date)).toEqual(['2026-12-15','2026-12-14']);
  expect(collectionDays(doc)[1].completions[0].title).toBe('A');
  doc=updateDocument(doc,{type:'edit',id:'a',title:'Changed later'});
  expect(collectionDays(doc)[1].completions[0].title).toBe('A');
});

it('allows planning steps for an unfinished macaron independently of whether today is closed',()=>{
  let doc=emptyDocument('2026-12-14');
  doc=updateDocument(doc,{type:'add',id:'a',title:'Future task'});
  doc=updateDocument(doc,{type:'close'});
  doc=updateDocument(doc,{type:'step',id:'s',parentId:'a',title:'Start here'});
  expect(doc.tasks.find(t=>t.id==='s')).toMatchObject({title:'Start here',parentId:'a',done:false});
  expect(doc.day.closed).toBe(true);
  expect(updateDocument(doc,{type:'complete',id:'s',completionId:'c'})).toBe(doc);
});

describe('Review regressions', () => {
  it('resumes an archived box when the date goes backwards, keeping one record per date', () => {
    let doc = emptyDocument('2026-12-14');
    doc = updateDocument(doc, { type: 'add', id: 'a', title: 'Fourteenth' });
    doc = updateDocument(doc, { type: 'plan', id: 'a', slot: 0 });
    doc = updateDocument(doc, { type: 'complete', id: 'a', completionId: 'c14' });
    doc = updateDocument(doc, { type: 'capacity', size: 4 });
    doc = rollDay(doc, '2026-12-15');
    doc = updateDocument(doc, { type: 'already', id: 'b', completionId: 'c15', title: 'Fifteenth' });
    doc = rollDay(doc, '2026-12-14');
    expect(doc.day).toMatchObject({ date: '2026-12-14', closed: false, slots: ['a', null, null, null] });
    expect(doc.day.snapshot).toBeUndefined();
    expect(doc.day.completions.map(c => c.id)).toEqual(['c14']);
    expect(doc.collection.map(box => box.date)).toEqual(['2026-12-15']);
    doc = rollDay(doc, '2026-12-15');
    expect(doc.day.completions.map(c => c.id)).toEqual(['c15']);
    doc = rollDay(doc, '2026-12-16');
    const boxes = collectionDays(doc);
    expect(boxes.map(box => box.date)).toEqual(['2026-12-16', '2026-12-15', '2026-12-14']);
    expect(boxes[1].completions.map(c => c.id)).toEqual(['c15']);
    expect(boxes[2].completions.map(c => c.id)).toEqual(['c14']);
  });

  it('drops tasks rescheduled away when resuming an archived box', () => {
    let doc = emptyDocument('2026-12-14');
    doc = updateDocument(doc, { type: 'add', id: 'a', title: 'Moved on' });
    doc = updateDocument(doc, { type: 'plan', id: 'a', slot: 0 });
    doc = rollDay(doc, '2026-12-15');
    doc = updateDocument(doc, { type: 'plan', id: 'a', slot: 1 });
    doc = rollDay(doc, '2026-12-14');
    expect(doc.day.slots).toEqual([null, null, null]);
    expect(doc.day.other).toEqual([]);
  });

  it('reopens without stale places and with tasks planned for today', () => {
    let doc = emptyDocument('2026-12-14');
    for (const id of ['gone', 'moved', 'done', 'legacy', 'later']) doc = updateDocument(doc, { type: 'add', id, title: id });
    doc = updateDocument(doc, { type: 'plan', id: 'gone', slot: 0 });
    doc = updateDocument(doc, { type: 'other', id: 'moved' });
    doc = updateDocument(doc, { type: 'plan', id: 'done', slot: 1 });
    doc = updateDocument(doc, { type: 'complete', id: 'done', completionId: 'c' });
    doc = { ...doc, day: { ...doc.day, slots: [...doc.day.slots.slice(0, 2), 'legacy'] } };
    doc = updateDocument(doc, { type: 'close' });
    doc = updateDocument(doc, { type: 'delete', id: 'gone' });
    doc = updateDocument(doc, { type: 'forDay', date: '2026-12-16', action: { type: 'other', id: 'moved' } });
    doc = updateDocument(doc, { type: 'edit', id: 'later', title: 'later', plannedDate: '2026-12-14' });
    const archived = doc.collection[0];
    doc = updateDocument(doc, { type: 'reopen' });
    expect(doc.day).toMatchObject({ closed: false, slots: [null, 'done', 'legacy'], other: ['later'] });
    expect(doc.day.snapshot).toBeUndefined();
    expect(archived.snapshot?.map(t => t.id)).toEqual(['gone', 'moved', 'done', 'legacy']);
    expect(updateDocument(doc, { type: 'plan', id: 'later', slot: 0 }).day.slots[0]).toBe('later');
  });

  it('undoing the step that started a parent restores the parent, unless something else justifies it', () => {
    let doc = emptyDocument('2026-12-14');
    doc = updateDocument(doc, { type: 'add', id: 'p', title: 'Parent' });
    doc = updateDocument(doc, { type: 'step', id: 's1', parentId: 'p', title: 'One' });
    doc = updateDocument(doc, { type: 'step', id: 's2', parentId: 'p', title: 'Two' });
    const parent = (d: typeof doc) => d.tasks.find(t => t.id === 'p')?.started;
    const one = updateDocument(doc, { type: 'complete', id: 's1', completionId: 'c1' });
    expect(one.day.completions[0].startedParent).toBe(true);
    expect(parent(updateDocument(one, { type: 'undo', completionId: 'c1' }))).toBe(false);
    // A second finished step keeps it started, and undoing that one later resets it.
    let both = updateDocument(one, { type: 'complete', id: 's2', completionId: 'c2' });
    expect(both.day.completions[1].startedParent).toBeUndefined();
    both = updateDocument(both, { type: 'undo', completionId: 'c1' });
    expect(parent(both)).toBe(true);
    expect(parent(updateDocument(both, { type: 'undo', completionId: 'c2' }))).toBe(false);
    // An explicit start since the completion decides.
    let explicit = updateDocument(one, { type: 'start', id: 'p', started: true });
    explicit = updateDocument(explicit, { type: 'undo', completionId: 'c1' });
    expect(parent(explicit)).toBe(true);
    // A parent started beforehand stays started.
    let before = updateDocument(doc, { type: 'start', id: 'p', started: true });
    before = updateDocument(before, { type: 'complete', id: 's1', completionId: 'c1' });
    expect(before.day.completions[0].startedParent).toBeUndefined();
    expect(parent(updateDocument(before, { type: 'undo', completionId: 'c1' }))).toBe(true);
  });
});

it('leaves a task in one box when it was moved to another day while done, then undone', () => {
  const places = (area: 'plan' | 'other') => {
    let doc = updateDocument(emptyDocument('2026-12-15'), { type: 'add', id: 'a', title: 'A' });
    doc = updateDocument(doc, area === 'plan' ? { type: 'plan', id: 'a', slot: 0 } : { type: 'other', id: 'a' });
    doc = updateDocument(doc, { type: 'complete', id: 'a', completionId: 'c' });
    doc = updateDocument(doc, { type: 'edit', id: 'a', title: 'A', plannedDate: '2026-12-18' });
    expect([...doc.day.slots, ...doc.day.other]).toContain('a');
    doc = updateDocument(doc, { type: 'undo', completionId: 'c' });
    expect([...doc.day.slots, ...doc.day.other]).not.toContain('a');
    expect(getDay(doc, '2026-12-18').other).toEqual(['a']);
  };
  places('plan');
  places('other');
});

it('keeps a past box’s plan when its record is taken back and the task is now planned elsewhere', () => {
  let doc = updateDocument(emptyDocument('2026-12-15'), { type: 'add', id: 'a', title: 'A' });
  doc = updateDocument(doc, { type: 'plan', id: 'a', slot: 0 });
  doc = updateDocument(doc, { type: 'complete', id: 'a', completionId: 'c' });
  doc = updateDocument(doc, { type: 'roll', date: '2026-12-16' });
  doc = updateDocument(doc, { type: 'edit', id: 'a', title: 'A', plannedDate: '2026-12-18' });
  doc = updateDocument(doc, { type: 'amend', date: '2026-12-15', action: { type: 'undo', completionId: 'c' } });
  expect(getDay(doc, '2026-12-15').slots[0]).toBe('a');
  expect(getDay(doc, '2026-12-18').other).toEqual(['a']);
});
