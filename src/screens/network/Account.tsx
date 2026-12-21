import { useState } from 'react';
import { ROLES, showPhone } from '../../lib/net/shared';
import { useAct, useMe, useNet, type Me } from '../../lib/net/client';
import { ActForm, Field, StateSelect, StatusPill, ViewHead } from './parts';

export function Account() {
  const me = useMe();
  const net = useNet();
  const { run, busy, error } = useAct();
  const [name, setName] = useState(me.name);
  const [state, setState] = useState(me.state);
  const [place, setPlace] = useState(me.place ?? '');
  const [about, setAbout] = useState(me.about ?? '');
  const [saved, setSaved] = useState(false);
  const [closing, setClosing] = useState(false);
  const [password, setPassword] = useState('');
  return (
    <div className="space-y-8">
      <ViewHead title="My account" aside={<button type="button" disabled={busy} className="btn btn-ghost press" onClick={async () => (await run('me.signOut')) && net.setMe(null)}>Sign out</button>} />
      {error && <p role="alert" className="font-bold text-clay">{error}</p>}
      <p className="flex flex-wrap items-center gap-2">{ROLES[me.role].label}{me.org ? `, ${me.org}` : ''}, <span className="num">{showPhone(me.phone)}</span> <StatusPill kind="member" status={me.status} /></p>
      <ActForm label="My details" action="me.update" submit="Save" data={() => ({ name, state, place, about })} check={() => (name.trim().length < 2 ? 'Enter your name.' : null)} onDone={(r: { me: Me }) => { net.setMe(r.me); setSaved(true); }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Your name"><input className="field" value={name} onChange={(e) => { setName(e.target.value); setSaved(false); }} maxLength={80} /></Field>
          <Field label="State" hint={me.role === 'farmer' ? 'Programmes are shown for this state.' : undefined}><StateSelect value={state} onChange={(s) => { setState(s); setSaved(false); }} /></Field>
          <Field label="Town or area" optional><input className="field" value={place} onChange={(e) => { setPlace(e.target.value); setSaved(false); }} maxLength={80} /></Field>
        </div>
        <Field label="About you" optional><textarea className="field" rows={2} value={about} onChange={(e) => { setAbout(e.target.value); setSaved(false); }} maxLength={500} /></Field>
        {saved && <p role="status" className="font-bold text-leaf">Saved.</p>}
      </ActForm>
      <section className="space-y-3"><h3 className="text-[19px] font-bold">Change your password</h3><PasswordForm /></section>
      <section className="space-y-3 border-t border-line pt-6">
        {closing ? (
          <ActForm label="Close my account" action="me.close" submit="Close my account for good" data={() => ({ password })} onDone={() => net.setMe(null)} onCancel={() => setClosing(false)}>
            <p>Your name, phone number and details are removed and your listings close. Finished deals stay in the other person’s records without your name. The farm records on this phone are not touched. This cannot be undone.</p>
            <Field label="Your password"><input className="field max-w-xs" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          </ActForm>
        ) : <button type="button" className="btn text-clay" onClick={() => setClosing(true)}>Close my Agromoni account</button>}
      </section>
    </div>
  );
}

export function PasswordForm() {
  const me = useMe();
  const net = useNet();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [saved, setSaved] = useState(false);
  return (
    <ActForm label="Change password" action="me.password" submit="Change password" data={() => ({ current, next })} check={() => (next.length < 8 ? 'Choose a new password of at least 8 characters.' : null)}
      onDone={() => { setCurrent(''); setNext(''); setSaved(true); if (me.mustChange) net.setMe({ ...me, mustChange: false }); }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={me.mustChange ? 'The password you were given' : 'Current password'}><input className="field" type="password" autoComplete="current-password" value={current} onChange={(e) => { setCurrent(e.target.value); setSaved(false); }} /></Field>
        <Field label="New password" hint="At least 8 characters."><input className="field" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} /></Field>
      </div>
      {saved && <p role="status" className="font-bold text-leaf">Changed. Other phones have been signed out.</p>}
    </ActForm>
  );
}
