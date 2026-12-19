import { useState } from 'react';
import { Plus, BookOpen } from 'lucide-react';
import type { Idea } from '../model/day';
import { button, input, primary } from './controls';
import { useMessages } from '../messages';

function NoteEditor({ idea, onSave, onPromote, onRemove }: { idea: Idea; onSave: (title:string, body:string, topic:string)=>void; onPromote:()=>void; onRemove:()=>void }) {
  const m = useMessages();
  return <div className="min-w-0 space-y-4 rounded-xl border border-border bg-surface p-4 sm:p-6">
    <input aria-label={m.ideas.title} className="w-full rounded-lg border border-transparent bg-background/50 px-3 py-3 font-serif text-2xl focus-visible:border-primary focus-visible:outline-none" value={idea.title} onChange={e=>onSave(e.target.value,idea.body??'',idea.topic??'')} placeholder={m.ideas.untitled}/>
    <input aria-label={m.ideas.topic} value={idea.topic??''} onChange={e=>onSave(idea.title,idea.body??'',e.target.value)} className={`${input} w-full text-sm sm:max-w-xs`} placeholder={m.ideas.topicPlaceholder}/>
    <textarea aria-label={m.ideas.body} value={idea.body??''} onChange={e=>onSave(idea.title,e.target.value,idea.topic??'')} className="min-h-80 w-full resize-y rounded-lg border border-border bg-background/40 p-4 leading-relaxed focus-visible:outline-2 focus-visible:outline-primary" placeholder={m.ideas.bodyPlaceholder}/>
    <div className="flex flex-wrap gap-2">{idea.taskId ? <span className="text-sm text-text-secondary">{m.ideas.linked}</span> : <button className={primary} onClick={onPromote}>{m.ideas.makeTask}</button>}<button className={button} onClick={onRemove}>{m.ideas.remove}</button></div>
  </div>;
}
export function IdeasNotebook({ ideas, onAdd, onEdit, onPromote, onRemove }: {
  ideas: Idea[]; onAdd:()=>string; onEdit:(id:string,title:string,body:string,topic:string)=>void; onPromote:(id:string)=>void; onRemove:(note:Idea)=>void;
}) {
  const m = useMessages();
  const [selected,setSelected]=useState<string|null>(null);
  const [search,setSearch]=useState('');
  const note=ideas.find(i=>i.id===selected)??ideas[0];
  return <section className="grid items-start gap-4 md:grid-cols-[minmax(180px,0.65fr)_minmax(0,1.65fr)]">
    <aside className="rounded-xl border border-border bg-surface p-4"><h2 className="font-serif text-xl">{m.ideas.notes}</h2>
      <button className={`${primary} mt-3 flex w-full items-center justify-center gap-2`} onClick={()=>setSelected(onAdd())}><Plus size={18}/> {m.ideas.new}</button>
      <input aria-label={m.ideas.search} placeholder={m.ideas.searchPlaceholder} className={`${input} mt-3 w-full text-sm`} value={search} onChange={e=>setSearch(e.target.value)}/>
      <div className="mt-3 space-y-1">{ideas.filter(i=>[i.title,i.body,i.topic].some(x=>x?.toLowerCase().includes(search.toLowerCase()))).map(i=><button key={i.id} onClick={()=>setSelected(i.id)} className={`block w-full rounded-lg p-3 text-left ${note?.id===i.id?'bg-primary/10 text-primary':'hover:bg-surface-hover'}`}><span className="block truncate text-sm font-medium">{i.title || m.ideas.untitled}</span>{i.topic&&<span className="block truncate text-xs text-text-secondary">{i.topic}</span>}</button>)}</div>
    </aside>
    {note ? <NoteEditor key={note.id} idea={note} onSave={(t,b,g)=>onEdit(note.id,t,b,g)} onPromote={()=>onPromote(note.id)} onRemove={()=>onRemove(note)}/> : <div className="grid min-h-80 place-items-center rounded-xl border border-dashed border-border bg-surface p-6 text-center"><div><BookOpen className="mx-auto mb-3 text-primary" size={30}/><h2 className="font-serif text-2xl">{m.ideas.emptyHeading}</h2><p className="mt-2 text-sm text-text-secondary">{m.ideas.empty}</p></div></div>}
  </section>;
}
