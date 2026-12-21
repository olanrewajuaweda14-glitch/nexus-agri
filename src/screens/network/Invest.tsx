import { useState } from 'react';
import { Plus, ShieldAlert } from 'lucide-react';
import { PRODUCE } from '../../lib/net/shared';
import { useAct, useList, useMe, type Pledge, type Project } from '../../lib/net/client';
import { naira } from '../../lib/format';
import { NumberInput } from '../../components/ui';
import { ActForm, Contact, dayOf, Empty, Field, Loading, MoneyField, Pill, StateSelect, StatusPill, Steps, ViewHead } from './parts';

export function Invest() {
  const me = useMe();
  const [adding, setAdding] = useState(false);
  const { data, error, reload } = useList<{ projects: Project[] }>('project.list');
  const mine = data?.projects.filter((p) => p.ownerId === me.id) ?? [];
  const backed = data?.projects.filter((p) => p.ownerId !== me.id && p.pledges.length > 0) ?? [];
  const others = data?.projects.filter((p) => p.ownerId !== me.id && !p.pledges.length) ?? [];
  const list = (title: string, projects: Project[]) => projects.length > 0 && (
    <section className="space-y-3" aria-label={title}>
      <h3 className="text-[19px] font-bold">{title}</h3>
      <ul className="space-y-3">{projects.map((p) => <ProjectCard key={p.id} p={p} />)}</ul>
    </section>
  );
  return (
    <div className="space-y-8">
      <ViewHead title="Investment" aside={me.role === 'farmer' && !adding && <button type="button" className="btn btn-primary press" onClick={() => setAdding(true)}><Plus className="h-4 w-4" aria-hidden /> Raise money for a project</button>}>
        {me.role === 'farmer' ? 'Write up what you want to do. An administrator checks it, then investors can pledge.' : 'Farm projects an administrator has looked at. A pledge is a promise: you pay the farmer directly.'}
      </ViewHead>
      <p className="flex items-start gap-3 rounded-xl bg-sun-soft px-4 py-3 text-[15px]">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-sun" aria-hidden />
        <span>Farming can fail, and money put in can be lost. Agromoni does not hold money, promise a return or give investment advice. Agree the terms in writing before any money moves.</span>
      </p>
      {adding && <ProjectForm onDone={() => setAdding(false)} />}
      {me.role === 'admin' && <Review />}
      {!data ? <Loading error={error} reload={reload} /> : (
        <>
          {list('My projects', mine)}
          {list('Projects you back', backed)}
          {list(me.role === 'farmer' ? 'Other farmers’ projects' : 'Projects', others)}
          {!data.projects.length && <Empty>No projects yet.</Empty>}
        </>
      )}
    </div>
  );
}

function ProjectForm({ onDone }: { onDone: () => void }) {
  const me = useMe();
  const [title, setTitle] = useState('');
  const [item, setItem] = useState(PRODUCE[0]);
  const [state, setState] = useState(me.state);
  const [goal, setGoal] = useState(0);
  const [minPledge, setMin] = useState(50_000);
  const [sharePct, setShare] = useState(0);
  const [months, setMonths] = useState(6);
  const [plan, setPlan] = useState('');
  const [risks, setRisks] = useState('');
  return (
    <ActForm label="New project" action="project.add" submit="Send it to be checked" data={() => ({ title, item, state, goal, minPledge, sharePct, months: Math.round(months), plan, risks })}
      check={() => (title.trim().length < 5 ? 'Give the project a name.' : goal <= 0 ? 'Enter how much you need.' : minPledge <= 0 || minPledge > goal ? 'The smallest pledge must be more than nothing and not above the goal.' : sharePct > 100 ? 'The share cannot be more than 100%.' : months < 1 || months > 60 ? 'Choose 1 to 60 months.' : plan.trim().length < 40 ? 'Say more about your plan: what, where, how and when you sell.' : risks.trim().length < 20 ? 'Say what could go wrong and what you will do about it.' : null)}
      onDone={onDone} onCancel={onDone}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name of the project"><input className="field" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="e.g. Dry-season tomato under drip" /></Field>
        <Field label="What you will produce"><select className="field" value={item} onChange={(e) => setItem(e.target.value)}>{PRODUCE.map((i) => <option key={i}>{i}</option>)}</select></Field>
        <MoneyField label="How much you need" value={goal} onChange={setGoal} />
        <MoneyField label="Smallest pledge" value={minPledge} onChange={setMin} />
        <Field label="Investors’ share of the profit, %" hint="Shared between all investors. No profit means nothing to share."><NumberInput className="field num" value={sharePct} onChange={setShare} aria-label="Investors’ share of the profit, %" /></Field>
        <Field label="How many months"><NumberInput className="field num" value={months} onChange={setMonths} aria-label="How many months" /></Field>
        <Field label="State"><StateSelect value={state} onChange={setState} /></Field>
      </div>
      <Field label="Your plan"><textarea className="field" rows={4} value={plan} onChange={(e) => setPlan(e.target.value)} maxLength={2000} placeholder="What you will do, where, what the money buys, and who will buy the harvest" /></Field>
      <Field label="What could go wrong"><textarea className="field" rows={3} value={risks} onChange={(e) => setRisks(e.target.value)} maxLength={1000} placeholder="Pests, rain, prices, and what you will do about each" /></Field>
    </ActForm>
  );
}

function Facts({ p }: { p: Project }) {
  return (
    <>
      <p className="num text-[15px] text-ink-2">{p.item}, {p.state}. {p.months} months. Investors share {p.sharePct}% of the profit. Smallest pledge {naira(p.minPledge)}.</p>
      <p className="whitespace-pre-line">{p.plan}</p>
      <p className="whitespace-pre-line text-[15px] text-ink-2"><strong className="text-ink">What could go wrong:</strong> {p.risks}</p>
    </>
  );
}

function ProjectCard({ p }: { p: Project }) {
  const me = useMe();
  const { run, busy, error } = useAct();
  const [form, setForm] = useState<'pledge' | 'update' | 'finish' | null>(null);
  const [amount, setAmount] = useState(p.minPledge);
  const [text, setText] = useState('');
  const mine = p.ownerId === me.id;
  const left = Math.max(0, p.goal - p.pledged);
  const anyReceived = p.received > 0;
  const act = (action: string, ask?: string) => (!ask || confirm(ask)) && run(action, { id: p.id });
  return (
    <li className="card space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="text-lg font-bold leading-snug">{p.title}</h4>
          {!mine && <p className="text-ink-2">{p.ownerName}</p>}
        </div>
        <StatusPill kind="project" status={p.status} />
      </div>
      {p.statusNote && mine && <p className="rounded-xl bg-clay-soft px-3 py-2 text-[15px]">From the administrator: {p.statusNote}</p>}
      <Facts p={p} />
      {!['review', 'rejected', 'closed'].includes(p.status) && (
        <div className="space-y-1.5">
          <div className="h-2.5 overflow-hidden rounded-full bg-line-2" role="img" aria-label={`${Math.round((p.pledged / p.goal) * 100)}% pledged`}><div className="h-full rounded-full bg-leaf" style={{ width: `${Math.min(100, (p.pledged / p.goal) * 100)}%` }} /></div>
          <p className="num">{naira(p.pledged)} pledged of {naira(p.goal)}, {naira(p.received)} paid</p>
        </div>
      )}
      {p.result && <p className="whitespace-pre-line rounded-xl bg-leaf-soft px-3 py-2"><strong>How it went:</strong> {p.result}</p>}
      {p.updates.length > 0 && <ul className="space-y-1 text-[15px]" aria-label="News">{p.updates.map((u, i) => <li key={i} className="whitespace-pre-line"><span className="text-ink-3">{dayOf(u.at)}:</span> {u.text}</li>)}</ul>}
      {p.pledges.length > 0 && <ul className="divide-y divide-line-2 border-y border-line-2" aria-label={mine ? 'Pledges' : 'My pledges'}>{p.pledges.map((x) => <PledgeRow key={x.id} x={x} mine={mine} />)}</ul>}

      {form === 'pledge' ? (
        <ActForm label={`Pledge to ${p.title}`} action="pledge.make" submit="Make the pledge" data={() => ({ projectId: p.id, amount })} check={() => (amount > left ? `Only ${naira(left)} is still needed.` : null)} onDone={() => setForm(null)} onCancel={() => setForm(null)}>
          <MoneyField label="How much" value={amount} onChange={setAmount} hint={`${naira(left)} is still needed. You and the farmer will see each other’s phone number.`} />
        </ActForm>
      ) : form ? (
        <ActForm label={form === 'finish' ? 'How it went' : 'News for investors'} action="project.update" submit={form === 'finish' ? 'Finish the project' : 'Send the news'} data={() => ({ id: p.id, text, finish: form === 'finish' })} check={() => (text.trim().length < 3 ? 'Write something first.' : null)} onDone={() => { setForm(null); setText(''); }} onCancel={() => setForm(null)}>
          <Field label={form === 'finish' ? 'What was harvested and sold, and what investors were paid' : 'What has happened'}><textarea className="field" rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} /></Field>
        </ActForm>
      ) : (
        <div className="flex flex-wrap gap-2">
          {me.role === 'investor' && p.status === 'open' && <button type="button" className="btn btn-primary press px-4 py-2" onClick={() => { setAmount(Math.min(p.minPledge, left)); setForm('pledge'); }}>Pledge money</button>}
          {mine && ['open', 'funded'].includes(p.status) && anyReceived && <button type="button" disabled={busy} className="btn btn-primary press px-4 py-2" onClick={() => act('project.start', 'Start the project? No more pledges can come in, and pledges you have not received are released.')}>Start the project</button>}
          {mine && p.status === 'running' && <button type="button" className="btn btn-primary press px-4 py-2" onClick={() => setForm('update')}>Send news</button>}
          {mine && p.status === 'running' && <button type="button" className="btn btn-ghost press px-4 py-2" onClick={() => setForm('finish')}>Finish the project</button>}
          {mine && ['review', 'open', 'funded'].includes(p.status) && !anyReceived && <button type="button" disabled={busy} className="btn btn-ghost press px-4 py-2" onClick={() => act('project.close', 'Close this project? Every pledge is released.')}>Close the project</button>}
        </div>
      )}
      {error && <p role="alert" className="font-bold text-clay">{error}</p>}
    </li>
  );
}

function PledgeRow({ x, mine }: { x: Pledge; mine: boolean }) {
  return (
    <li className="space-y-2 py-3">
      <p className="flex flex-wrap items-center gap-2"><strong className="num">{naira(x.amount)}</strong> {mine ? `from ${x.otherName}` : 'from you'} <StatusPill kind="pledge" status={x.status} /></p>
      <Contact name={x.otherName} phone={x.otherPhone} />
      {x.status === 'pledged' && (
        <Steps steps={mine ? ['received', 'drop'] : ['withdraw']} labels={{ received: 'The money has arrived', drop: 'Release the pledge', withdraw: 'Withdraw' }} action="pledge.step" id={x.id}
          ask={{ received: `Mark ${naira(x.amount)} as received? Do this only when the money has reached you.`, drop: 'Release this pledge?', withdraw: 'Withdraw this pledge?' }} />
      )}
    </li>
  );
}

function Review() {
  const { data, error, reload } = useList<{ projects: Project[] }>('admin.projects');
  if (!data) return <Loading error={error} reload={reload} />;
  if (!data.projects.length) return <Empty>No projects are waiting to be checked.</Empty>;
  return (
    <section className="space-y-3" aria-label="Projects to check">
      <h3 className="text-[19px] font-bold">To check</h3>
      <ul className="space-y-3">{data.projects.map((p) => <ReviewCard key={p.id} p={p} />)}</ul>
    </section>
  );
}
function ReviewCard({ p }: { p: Project }) {
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  return (
    <li className="card space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2"><h4 className="text-lg font-bold">{p.title}</h4><Pill tone="wait">{naira(p.goal)}</Pill></div>
      <p className="text-ink-2">{p.ownerName}</p>
      <Contact name={p.ownerName} phone={p.ownerPhone ?? null} />
      <Facts p={p} />
      {rejecting ? (
        <ActForm label={`Turn down ${p.title}`} action="admin.project" submit="Turn it down" data={() => ({ id: p.id, step: 'reject', note })} onCancel={() => setRejecting(false)}>
          <Field label="Reason" hint="The farmer will see this."><input className="field" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} autoFocus /></Field>
        </ActForm>
      ) : <Steps steps={['approve', 'decline']} labels={{ approve: 'Approve', decline: 'Turn it down' }} action="admin.project" id={p.id} ask={{ approve: 'Approve this project? Investors will be able to pledge money.' }} onForm={{ decline: () => setRejecting(true) }} />}
    </li>
  );
}
