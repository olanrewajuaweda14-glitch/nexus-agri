import { useState } from 'react';
import type { Farm } from '../lib/types';
import type { OwnTask, Repeat } from '../lib/tasks';
import { localToday } from '../lib/dates';
import { newId } from '../lib/stock';
import { useHub } from '../lib/hub';

/** A task of the farmer's own: what, when, how often and for which field or group. */
export function TaskForm({ farms, onDone }: { farms: Farm[]; onDone: () => void }) {
  const hub = useHub();
  const today = localToday();
  const [title, setTitle] = useState('');
  const [due, setDue] = useState(today);
  const [repeat, setRepeat] = useState<Repeat | ''>('');
  const [link, setLink] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError('Say what needs doing.');
    if (!due) return setError('Pick the day it is due.');
    const t: OwnTask = {
      id: newId('t'),
      title: title.trim().slice(0, 120),
      due,
      repeat: repeat || undefined,
      fieldId: link.startsWith('f:') ? link.slice(2) : undefined,
      groupId: link.startsWith('g:') ? link.slice(2) : undefined,
      note: note.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    hub.saveTask(t);
    onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-card border border-line bg-paper p-4" aria-label="New task">
      <label className="block">
        <span className="mb-1 block font-medium">What needs doing?</span>
        <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Fix the pen door, pay the labourers" maxLength={120} autoFocus />
      </label>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block">
          <span className="mb-1 block font-medium">Due</span>
          <input className="field num" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block font-medium">Repeat</span>
          <select className="field" value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat | '')}>
            <option value="">Just once</option>
            <option value="daily">Every day</option>
            <option value="weekly">Every week</option>
            <option value="monthly">Every month</option>
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block font-medium">For</span>
          <select className="field" value={link} onChange={(e) => setLink(e.target.value)}>
            <option value="">The whole farm</option>
            {farms.map((f) => <option key={f.id} value={`f:${f.id}`}>{f.name}</option>)}
            {hub.groups.filter((g) => !g.closed).map((g) => <option key={g.id} value={`g:${g.id}`}>{g.name}</option>)}
          </select>
        </label>
      </div>
      <label className="block">
        <span className="mb-1 block font-medium">Note <span className="font-normal text-ink-3">(optional)</span></span>
        <input className="field" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
      </label>
      {error && <p role="alert" className="text-danger">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary press">Save task</button>
        <button type="button" className="btn btn-secondary press" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}
