import { useState } from 'react';
import { ROLES, type MemberStatus, type Role } from '../../lib/net/shared';
import { useAct, useList, useMe } from '../../lib/net/client';
import { Segmented } from '../../components/ui';
import { ActForm, Contact, dayOf, Empty, Field, Loading, StatusPill, Steps, ViewHead } from './parts';

interface MemberRow {
  id: string; name: string; org: string | null; role: Role; state: string; place: string | null; about: string | null; phone: string; idNumber: string | null; status: MemberStatus; statusNote: string | null; createdAt: string;
}
type Filter = 'pending' | 'active' | 'suspended' | 'rejected' | 'log';

export function Members() {
  const [filter, setFilter] = useState<Filter>('pending');
  const [search, setSearch] = useState('');
  return (
    <div className="space-y-6">
      <ViewHead title="Members">Check that businesses and agencies are who they say before you approve them: call the number, and look up the registration.</ViewHead>
      <Segmented wrap label="Show" value={filter} onChange={setFilter} options={[{ value: 'pending', label: 'To check' }, { value: 'active', label: 'Checked' }, { value: 'suspended', label: 'Suspended' }, { value: 'rejected', label: 'Not approved' }, { value: 'log', label: 'Decisions' }]} />
      {filter === 'log' ? <Log /> : (
        <>
          <input className="field max-w-sm" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or phone number" aria-label="Search members" maxLength={60} />
          <List status={filter} search={search} />
        </>
      )}
    </div>
  );
}

function List({ status, search }: { status: MemberStatus; search: string }) {
  // A phone number typed with spaces should still be found.
  const q = /^[\d\s+-]+$/.test(search) ? search.replace(/\D/g, '') : search;
  const { data, error, reload } = useList<{ members: MemberRow[] }>('admin.members', { status, search: q });
  if (!data) return <Loading error={error} reload={reload} />;
  if (!data.members.length) return <Empty>{search ? 'Nobody matches.' : status === 'pending' ? 'Nobody is waiting to be checked.' : 'Nobody here.'}</Empty>;
  return <ul className="space-y-3" aria-label="Members">{data.members.map((m) => <Row key={m.id} m={m} />)}</ul>;
}

function Row({ m }: { m: MemberRow }) {
  const me = useMe();
  const { run, busy, error } = useAct();
  const [form, setForm] = useState<'reject' | 'suspend' | null>(null);
  const [note, setNote] = useState('');
  const [password, setPassword] = useState<string | null>(null);
  const steps = m.id === me.id ? [] : ({ pending: ['approve', 'reject'], active: ['suspend'], suspended: ['restore'], rejected: ['approve'], closed: [] } as const)[m.status];
  return (
    <li className="card space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-bold leading-snug">{m.org ?? m.name}</h3>
          <p className="text-ink-2">{ROLES[m.role].label}{m.org ? `, ${m.name}` : ''}. {[m.place, m.state].filter(Boolean).join(', ')}. Joined {dayOf(m.createdAt)}.</p>
        </div>
        <StatusPill kind="member" status={m.status} />
      </div>
      {m.idNumber && <p>Registration number: <strong>{m.idNumber}</strong></p>}
      {m.about && <p className="text-[15px] text-ink-2">{m.about}</p>}
      {m.statusNote && <p className="text-[15px] text-ink-2">Reason: {m.statusNote}</p>}
      <Contact name={m.name} phone={m.phone} />
      {form ? (
        <ActForm label={form === 'reject' ? `Do not approve ${m.name}` : `Suspend ${m.name}`} action="admin.member" submit={form === 'reject' ? 'Do not approve' : 'Suspend'} data={() => ({ id: m.id, step: form, note })} onCancel={() => setForm(null)}>
          <Field label="Reason" hint="They will see this."><input className="field" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} autoFocus /></Field>
        </ActForm>
      ) : (
        <div className="flex flex-wrap items-start gap-2">
          <Steps steps={[...steps]} labels={{ approve: 'Approve', reject: 'Do not approve', suspend: 'Suspend', restore: 'Open the account again' }} action="admin.member" id={m.id} onForm={{ reject: () => setForm('reject'), suspend: () => setForm('suspend') }} />
          {m.status === 'active' && m.role !== 'admin' && !password && (
            <button type="button" disabled={busy} className="btn btn-ghost px-4 py-2 text-[15px]" onClick={async () => {
              if (!confirm(`Give ${m.name} a new password? Call them first to be sure they asked. Their old one stops working.`)) return;
              const r = await run<{ password: string }>('admin.resetPassword', { id: m.id });
              if (r) setPassword(r.password);
            }}>New password</button>
          )}
        </div>
      )}
      {password && <p role="status" className="rounded-xl bg-sun-soft px-3 py-2">Read this to them: <strong className="num select-all text-lg">{password}</strong>. It is shown once, and they must change it when they sign in.</p>}
      {error && <p role="alert" className="font-bold text-clay">{error}</p>}
    </li>
  );
}

function Log() {
  const { data, error, reload } = useList<{ log: { id: number; action: string; note: string | null; at: string; actor: string; about: string | null }[] }>('admin.log');
  if (!data) return <Loading error={error} reload={reload} />;
  if (!data.log.length) return <Empty>No decisions yet.</Empty>;
  return (
    <ul className="card divide-y divide-line-2" aria-label="Decisions">
      {data.log.map((l) => <li key={l.id} className="px-4 py-3"><p><strong>{l.actor}</strong>: {l.action}{l.about ? `, ${l.about}` : ''}</p><p className="text-sm text-ink-3">{dayOf(l.at)}{l.note ? `. ${l.note}` : ''}</p></li>)}
    </ul>
  );
}
