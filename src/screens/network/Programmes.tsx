import { useState } from 'react';
import { Megaphone, Plus } from 'lucide-react';
import { PROGRAMME_KINDS, STATES, type EnrolStatus, type ProgrammeKind } from '../../lib/net/shared';
import { useAct, useList, useMe, type Programme } from '../../lib/net/client';
import { localToday, shortDate } from '../../lib/dates';
import { naira } from '../../lib/format';
import { NumberInput } from '../../components/ui';
import { ActForm, Contact, dayOf, Empty, Field, Loading, Pill, StatesPicker, statesText, StatusPill, Steps, TakeDown, ViewHead } from './parts';

export function Programmes() {
  const me = useMe();
  const gov = me.role === 'government';
  const [adding, setAdding] = useState(false);
  const { data, error, reload } = useList<{ programmes: Programme[] }>('programme.list');
  const shown = data?.programmes.filter((p) => !gov || p.ownerId === me.id);
  return (
    <div className="space-y-8">
      <ViewHead title="Programmes" aside={gov && !adding && <button type="button" className="btn btn-primary press" onClick={() => setAdding(true)}><Plus className="h-4 w-4" aria-hidden /> New programme or notice</button>}>
        {gov ? 'Farmers in the states you choose are told as soon as you publish.' : me.role === 'farmer' ? `Subsidies, training, grants and notices for farmers in ${me.state}.` : 'What government agencies are offering farmers.'}
      </ViewHead>
      {adding && <ProgrammeForm onDone={() => setAdding(false)} />}
      {!shown ? <Loading error={error} reload={reload} /> : !shown.length ? <Empty>{gov ? 'You have not published anything yet.' : 'Nothing is open for you now. You will be told when something is.'}</Empty> : (
        <ul className="space-y-3" aria-label="Programmes">{shown.map((p) => <ProgrammeCard key={p.id} p={p} />)}</ul>
      )}
      {(gov || me.role === 'admin') && <ByState />}
    </div>
  );
}

function ProgrammeForm({ onDone }: { onDone: () => void }) {
  const me = useMe();
  const [kind, setKind] = useState<ProgrammeKind>('subsidy');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [states, setStates] = useState<string[]>([me.state]);
  const [closesOn, setCloses] = useState('');
  const [places, setPlaces] = useState(0);
  const notice = kind === 'notice';
  return (
    <ActForm label="New programme" action="programme.add" submit="Publish" data={() => ({ kind, title, details, states, closesOn: closesOn || null, places: !notice && places > 0 ? Math.round(places) : null })}
      check={() => (title.trim().length < 4 ? 'Give it a title.' : details.trim().length < 10 ? 'Explain it in a sentence or two.' : !states.length ? 'Choose at least one state.' : null)} onDone={onDone} onCancel={onDone}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Kind"><select className="field" value={kind} onChange={(e) => setKind(e.target.value as ProgrammeKind)}>{Object.entries(PROGRAMME_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Title"><input className="field" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} /></Field>
        <Field label={notice ? 'Show until' : 'Closes on'} optional><input className="field" type="date" min={localToday()} value={closesOn} onChange={(e) => setCloses(e.target.value)} /></Field>
        {!notice && <Field label="Places" optional hint="Leave at 0 for no limit."><NumberInput className="field num" grouped value={places} onChange={setPlaces} aria-label="Places" /></Field>}
      </div>
      <Field label="Details"><textarea className="field" rows={3} value={details} onChange={(e) => setDetails(e.target.value)} maxLength={2000} placeholder={notice ? 'What farmers should know and do' : 'Who can join, what they get and what to bring'} /></Field>
      <StatesPicker label="Farmers in" value={states} onChange={setStates} />
    </ActForm>
  );
}

function ProgrammeCard({ p }: { p: Programme }) {
  const me = useMe();
  const { run, busy, error } = useAct();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const mine = p.ownerId === me.id;
  const notice = p.kind === 'notice';
  const applied = p.myStatus && p.myStatus !== 'withdrawn';
  return (
    <li className={`card space-y-3 p-4 ${notice ? 'border-sun/40' : ''}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-start gap-2 text-lg font-bold leading-snug">{notice && <Megaphone className="mt-0.5 h-5 w-5 shrink-0 text-sun" aria-hidden />}{p.title}</h3>
          <p className="text-ink-2">{PROGRAMME_KINDS[p.kind]} from {p.ownerName}</p>
        </div>
        {applied ? <StatusPill kind="enrolment" status={p.myStatus!} /> : p.status === 'removed' ? <Pill tone="bad">Taken down</Pill> : p.status === 'closed' && <Pill>Closed</Pill>}
      </div>
      <p className="whitespace-pre-line">{p.details}</p>
      <p className="num text-[15px] text-ink-2">
        {statesText(p.states)}{p.closesOn ? `. ${notice ? 'Until' : 'Closes'} ${shortDate(p.closesOn)}` : ''}{p.places != null ? `. ${p.taken} of ${p.places.toLocaleString('en-NG')} places taken` : ''}
      </p>
      {me.role === 'farmer' && !notice && !applied && p.status === 'open' && (open ? (
        <ActForm label={`Apply for ${p.title}`} action="enrol.apply" submit="Send the application" data={() => ({ programmeId: p.id, note })} onDone={() => setOpen(false)} onCancel={() => setOpen(false)}>
          <Field label="Anything they should know" optional hint={`${p.ownerName} will see your name, area and phone number.`}><input className="field" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></Field>
        </ActForm>
      ) : <button type="button" className="btn btn-primary press px-4 py-2" onClick={() => setOpen(true)}>Apply</button>)}
      {me.role === 'farmer' && ['applied', 'approved'].includes(p.myStatus ?? '') && <button type="button" disabled={busy} className="btn btn-ghost px-3 py-1.5 text-sm" onClick={() => confirm('Withdraw your application?') && run('enrol.withdraw', { id: p.enrolmentId })}>Withdraw</button>}
      {mine && (
        <div className="flex flex-wrap gap-2">
          {!notice && <button type="button" className="btn btn-ghost px-3 py-1.5 text-sm" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide applications' : 'See applications'}</button>}
          {p.status === 'open' && <button type="button" disabled={busy} className="btn btn-ghost px-3 py-1.5 text-sm" onClick={() => confirm(notice ? 'Take this notice off?' : 'Close this programme to new applications?') && run('programme.close', { id: p.id })}>{notice ? 'Take it off' : 'Close to new applications'}</button>}
        </div>
      )}
      {mine && open && !notice && <Applications id={p.id} />}
      {me.role === 'admin' && p.status === 'open' && <TakeDown kind="programme" id={p.id} title={p.title} />}
      {error && <p role="alert" className="font-bold text-clay">{error}</p>}
    </li>
  );
}

interface Enrolment { id: string; status: EnrolStatus; note: string | null; createdAt: string; name: string; org: string | null; state: string; place: string | null; phone: string }

function Applications({ id }: { id: string }) {
  const { data, error, reload } = useList<{ enrolments: Enrolment[] }>('enrol.list', { id });
  if (!data) return <Loading error={error} reload={reload} />;
  if (!data.enrolments.length) return <Empty>No applications yet.</Empty>;
  return (
    <ul className="divide-y divide-line-2 border-t border-line-2" aria-label="Applications">
      {data.enrolments.map((e) => (
        <li key={e.id} className="space-y-2 py-3">
          <p className="flex flex-wrap items-center gap-2"><strong>{e.name}</strong>{e.org ? `, ${e.org}` : ''} <StatusPill kind="enrolment" status={e.status} /></p>
          <p className="text-[15px] text-ink-2">{[e.place, e.state].filter(Boolean).join(', ')}, applied {dayOf(e.createdAt)}</p>
          {e.note && <p className="text-[15px] text-ink-2">“{e.note}”</p>}
          <Contact name={e.name} phone={e.phone} />
          <Steps steps={e.status === 'applied' ? ['approve', 'decline'] : e.status === 'approved' ? ['give'] : []} labels={{ approve: 'Approve', decline: 'Decline', give: 'They have received it' }} action="enrol.decide" id={e.id} />
        </li>
      ))}
    </ul>
  );
}

function ByState() {
  const { data, error, reload } = useList<{ states: { state: string; farmers: number; partners: number; listings: number; traded: number }[] }>('stats.states');
  return (
    <section className="space-y-3" aria-label="Activity by state">
      <h3 className="text-[19px] font-bold">Activity by state</h3>
      <p className="text-[15px] text-ink-2">Totals only. Nobody’s name or number is shown here.</p>
      {!data ? <Loading error={error} reload={reload} /> : (
        <div className="card overflow-x-auto">
          <table className="num w-full text-left text-[15px]">
            <thead><tr className="border-b border-line text-ink-2"><th className="px-4 py-2">State</th><th className="px-4 py-2 text-right">Farmers</th><th className="px-4 py-2 text-right">Partners</th><th className="px-4 py-2 text-right">Produce listed</th><th className="px-4 py-2 text-right">Sold</th></tr></thead>
            <tbody>{data.states.map((s) => <tr key={s.state} className="border-b border-line-2 last:border-0"><th scope="row" className="px-4 py-2 font-bold">{s.state}</th><td className="px-4 py-2 text-right">{s.farmers}</td><td className="px-4 py-2 text-right">{s.partners}</td><td className="px-4 py-2 text-right">{s.listings}</td><td className="px-4 py-2 text-right">{naira(s.traded, true)}</td></tr>)}</tbody>
          </table>
        </div>
      )}
      {data && <p className="text-sm text-ink-3">{data.states.length} of {STATES.length} states and FCT have members.</p>}
    </section>
  );
}
