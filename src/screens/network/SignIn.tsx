import { useState, type FormEvent } from 'react';
import { ROLE_IDS, ROLES, type Role } from '../../lib/net/shared';
import { useAct, useNet, type Me } from '../../lib/net/client';
import { Segmented } from '../../components/ui';
import { Field, StateSelect } from './parts';

/** Joining and signing in. Farmers' name and state come from what the phone already knows. */
export function SignIn({ name: knownName, state: knownState }: { name?: string; state?: string | null }) {
  const net = useNet();
  const { run, busy, error, setError } = useAct();
  const [mode, setMode] = useState<'in' | 'join'>('join');
  const [role, setRole] = useState<Role>('farmer');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState(knownName ?? '');
  const [org, setOrg] = useState('');
  const [state, setState] = useState(knownState ?? 'Oyo');
  const [place, setPlace] = useState('');
  const [idNumber, setIdNumber] = useState('');
  const [adminCode, setAdminCode] = useState('');
  const info = ROLES[role];
  const needsOrg = info.checked && role !== 'investor' && role !== 'admin';

  const done = (r: { me: Me } | null) => r && net.setMe(r.me);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!phone.trim()) return setError('Enter your phone number.');
    if (mode === 'in') return done(await run<{ me: Me }>('me.signIn', { phone, password }));
    if (name.trim().length < 2) return setError('Enter your name.');
    if (needsOrg && !org.trim()) return setError('Enter the name of your business or organisation.');
    if (password.length < 8) return setError('Choose a password of at least 8 characters.');
    done(await run<{ me: Me }>('me.join', { phone, password, name, org, role, state, place, idNumber, adminCode: role === 'admin' ? adminCode : undefined }));
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr] lg:grid-rows-[auto_1fr]">
      <div>
        <h1 className="text-[32px] font-bold leading-tight">Agromoni</h1>
        <p className="mt-2 max-w-prose text-lg text-ink-2">
          Connecting farmers with buyers, input suppliers, transport, storage, lenders, investors and government programmes, in one place.
        </p>
      </div>

      {/* Below the form on a phone, beside it on a computer. */}
      <section className="order-last lg:order-none lg:col-start-1 lg:row-start-2" aria-label="Who is on Agromoni">
        <ul className="space-y-3">
          {ROLE_IDS.filter((r) => r !== 'admin').map((r) => (
            <li key={r}>
              <p className="font-bold">{ROLES[r].label}</p>
              <p className="text-[15px] text-ink-2">{ROLES[r].does}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="space-y-6 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        {net.demo && (
          <section className="rounded-xl border border-sun/30 bg-sun-soft/60 p-4" aria-label="Demo accounts">
            <h2 className="font-bold">Try it with a demo account</h2>
            <p className="mt-1 text-[15px] text-ink-2">These only exist on this development computer. Open one to see Agromoni as that person does.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {ROLE_IDS.map((r) => (
                <button key={r} type="button" disabled={busy} className="btn btn-ghost press px-3 py-1.5 text-sm" onClick={async () => done(await run<{ me: Me }>('me.demo', { role: r }))}>
                  {ROLES[r].label}
                </button>
              ))}
            </div>
          </section>
        )}

        <form onSubmit={submit} className="card space-y-4 p-5" aria-label={mode === 'join' ? 'Join Agromoni' : 'Sign in to Agromoni'} noValidate>
          <Segmented label="Join or sign in" value={mode} onChange={(m) => { setMode(m); setError(null); }} options={[{ value: 'join', label: 'Join' }, { value: 'in', label: 'Sign in' }]} />
          {mode === 'join' && (
            <Field label="I am a" hint={info.checked && role !== 'admin' ? `${info.does} An administrator checks your account before you can post.` : info.does}>
              <select className="field" value={role} onChange={(e) => setRole(e.target.value as Role)} aria-label="I am a">
                {ROLE_IDS.filter((r) => r !== 'admin' || net.adminSignup).map((r) => <option key={r} value={r}>{ROLES[r].label}</option>)}
              </select>
            </Field>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Phone number"><input className="field" type="tel" inputMode="tel" autoComplete="username" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0803 123 4567" /></Field>
            <Field label="Password" hint={mode === 'join' ? 'At least 8 characters.' : undefined}>
              <input className="field" type="password" autoComplete={mode === 'join' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
          </div>
          {mode === 'join' && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Your name"><input className="field" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></Field>
                <Field label={needsOrg ? 'Business or organisation' : 'Farm or business name'} optional={!needsOrg}><input className="field" value={org} onChange={(e) => setOrg(e.target.value)} maxLength={100} /></Field>
                <Field label="State"><StateSelect value={state} onChange={setState} /></Field>
                <Field label="Town or area" optional><input className="field" value={place} onChange={(e) => setPlace(e.target.value)} maxLength={80} /></Field>
              </div>
              {info.checked && role !== 'admin' && (
                <Field label="Registration number" optional hint="CAC, licence or office reference. Only administrators see it, and it helps them check you faster."><input className="field" value={idNumber} onChange={(e) => setIdNumber(e.target.value)} maxLength={60} /></Field>
              )}
              {role === 'admin' && <Field label="Administrator code"><input className="field" type="password" autoComplete="off" value={adminCode} onChange={(e) => setAdminCode(e.target.value)} /></Field>}
            </>
          )}
          {error && <p role="alert" className="font-bold text-clay">{error}</p>}
          <button type="submit" disabled={busy} className="btn btn-primary press w-full py-3">{busy ? 'One moment…' : mode === 'join' ? 'Join Agromoni' : 'Sign in'}</button>
          <p className="text-sm text-ink-3">
            {mode === 'join'
              ? 'Other members see your name, state and what you post. Your phone number is shared only with someone you make a deal with, apply to or pledge to. Your farm records stay on this phone unless you choose to share them.'
              : 'Forgotten your password? An Agromoni administrator can give you a new one.'}
          </p>
        </form>
      </div>
    </div>
  );
}
