import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { profileFields, educationFields, workFields, newEntry, profileDraft, profilePayload, profileRequest } from '@/lib/profile';

const control = 'w-full rounded-md border border-input bg-transparent px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50';
const titleCase = value => value.replaceAll('_', ' ').replace(/^./, c => c.toUpperCase());

// The only profile page component: name onboarding and the editable background form.
export default function Profile({ session }) {
  const [draft, setDraft] = useState(() => profileDraft());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [retry, setRetry] = useState(0);
  const [step, setStep] = useState('name');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [dirty, setDirty] = useState(false);
  const loadedUser = useRef(null);
  const token = session.access_token;

  useEffect(() => {
    // Token refreshes must not overwrite a form the user is editing.
    if (loadedUser.current === session.user.id) return;
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');
    profileRequest(token, { signal: controller.signal }).then(data => {
      if (controller.signal.aborted) return;
      setDraft(profileDraft(data || {}));
      setStep(data?.display_name ? 'details' : 'name');
      loadedUser.current = session.user.id;
      setLoading(false);
    }).catch(error => {
      if (controller.signal.aborted) return;
      setLoadError(error.message || 'Could not load your profile.');
      setLoading(false);
    });
    return () => controller.abort();
  }, [token, session.user.id, retry]);

  useEffect(() => {
    if (!dirty) return;
    const warn = event => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function change(update) {
    setDraft(current => ({ ...current, ...update }));
    setDirty(true);
    setFeedback(null);
  }

  function updateEntry(section, key, name, value) {
    setDraft(current => ({ ...current, [section]: current[section].map(row => row._key === key
      ? { ...row, [name]: value, ...(name === 'is_current' && value === 'true' ? { end_date: '' } : {}) }
      : row) }));
    setDirty(true);
    setFeedback(null);
  }

  function addEntry(section, fields) {
    change({ [section]: [...draft[section], newEntry(fields)] });
  }

  function removeEntry(section, key) {
    const row = draft[section].find(row => row._key === key);
    if (row.id && !window.confirm('Remove this saved entry when you save your profile?')) return;
    change({ [section]: draft[section].filter(row => row._key !== key) });
  }

  async function save(event) {
    event.preventDefault();
    if (!draft.display_name.trim()) {
      setFeedback({ type: 'error', text: 'Please enter your name.' });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const data = await profileRequest(token, { method: 'PUT', body: profilePayload(draft) });
      setDraft(profileDraft(data));
      setDirty(false);
      setFeedback({ type: 'success', text: 'Profile saved. You can come back and update it any time.' });
    } catch (error) {
      setFeedback({ type: 'error', text: error.message || 'Could not save your profile.' });
    } finally {
      setSaving(false);
    }
  }

  // One renderer for onboarding, basics, education, and work fields.
  function renderFields(fields, values, prefix, onChange, autoFocus = false) {
    return fields.map(({ name, label, type = 'text', options, help, ...attributes }) => {
      const id = `${prefix}-${name}`;
      const disabled = name === 'end_date' && values.is_current === 'true';
      const props = {
        ...attributes, id, disabled, value: values[name] ?? '',
        autoFocus, 'aria-describedby': help ? `${id}-help` : undefined,
        onChange: event => onChange(name, event.target.value),
      };
      if (name === 'end_date') props.min = values.start_date || undefined;
      return (
        <div key={name} className={type === 'textarea' ? 'space-y-2 sm:col-span-2' : 'space-y-2'}>
          <Label htmlFor={id}>{label}</Label>
          {type === 'select' ? (
            <select {...props} className={control}>
              <option value="">Not provided</option>
              {options.map(option => {
                const [value, text] = Array.isArray(option) ? option : [option, titleCase(option)];
                return <option key={value} value={value}>{text}</option>;
              })}
            </select>
          ) : type === 'textarea' ? (
            <textarea {...props} rows={2} className={control} />
          ) : (
            <Input {...props} type={type} className={`h-10 text-base md:text-base ${attributes.readOnly ? 'bg-secondary' : ''}`} />
          )}
          {help && <p id={`${id}-help`} className="text-sm text-muted-foreground">{help}</p>}
        </div>
      );
    });
  }

  const sections = [
    { name: 'education', title: 'Education', entryLabel: 'Education', fields: educationFields,
      description: 'Add each degree separately, including those still in progress. Keep grades in their original scale.', addLabel: 'Add education' },
    { name: 'work_experience', title: 'Work experience', entryLabel: 'Role', fields: workFields,
      description: 'One entry per role. Add internships, contract work, or volunteering if relevant.', addLabel: 'Add role' },
  ];

  return (
    <main className="mx-auto min-h-svh max-w-3xl px-5 py-8 sm:py-12">
      <header className="mb-10 flex flex-wrap items-center justify-between gap-3 border-b pb-5">
        <span className="font-semibold tracking-tight">Grad Digest</span>
        <span className="text-sm text-muted-foreground">Your profile</span>
      </header>
      {loading ? <p role="status">Loading your profile…</p> : loadError ? (
        <section className="space-y-4">
          <h1 className="text-2xl font-semibold">Let’s get your profile ready</h1>
          <p role="alert" className="text-destructive">{loadError}</p>
          <Button variant="outline" onClick={() => setRetry(value => value + 1)}>Try again</Button>
        </section>
      ) : step === 'name' ? (
        <form className="mx-auto max-w-md space-y-6 py-8" onSubmit={event => {
          event.preventDefault();
          if (draft.display_name.trim()) setStep('details');
        }}>
          <div className="space-y-3">
            <p className="text-sm font-medium text-primary">Welcome to Grad Digest</p>
            <h1 className="text-3xl font-semibold tracking-tight">What should we call you?</h1>
            <p className="text-muted-foreground">Next, add a little background so application requirements can be put in context for you.</p>
          </div>
          {renderFields(profileFields.filter(field => field.name === 'display_name'), draft, 'welcome',
            (name, value) => change({ [name]: value }), true)}
          <div className="space-y-1 text-sm text-muted-foreground">
            <p className="break-all">Signed in as {session.user.email}</p>
            <p>Digests will use your verified account email.</p>
          </div>
          <Button type="submit" className="h-11 w-full text-base" disabled={!draft.display_name.trim()}>Continue</Button>
          <p className="text-sm text-muted-foreground">You’ll save everything together on the next page.</p>
        </form>
      ) : (
        <form onSubmit={save} className="space-y-7">
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold tracking-tight">A little about you</h1>
            <p className="text-muted-foreground">Add what you know. Everything below your name is optional and can be updated later.</p>
          </div>
          <fieldset disabled={saving} className="space-y-7 disabled:opacity-70">
            <section className="space-y-5 rounded-xl border bg-card p-5 sm:p-6" aria-labelledby="about-heading">
              <h2 id="about-heading" className="text-lg font-semibold">The basics</h2>
              <div className="grid gap-5 sm:grid-cols-2">
                {renderFields(profileFields, { ...draft, account_email: session.user.email }, 'profile',
                  (name, value) => change({ [name]: value }))}
              </div>
            </section>
            {sections.map(section => (
              <details key={section.name} className="rounded-xl border bg-card p-5 sm:p-6">
                <summary className="cursor-pointer text-lg font-semibold">
                  {section.title} <span className="ml-2 text-sm font-normal text-muted-foreground">{draft[section.name].length} added · optional</span>
                </summary>
                <div className="mt-5 space-y-5">
                  <p className="text-sm text-muted-foreground">{section.description}</p>
                  {draft[section.name].map((row, index) => (
                    <fieldset key={row._key} className="space-y-4 border-t pt-4">
                      <legend className="font-medium">{section.entryLabel} {index + 1}</legend>
                      <div className="grid gap-4 sm:grid-cols-2">
                        {renderFields(section.fields, row, row._key,
                          (name, value) => updateEntry(section.name, row._key, name, value))}
                      </div>
                      <Button type="button" variant="ghost" onClick={() => removeEntry(section.name, row._key)}>
                        Remove {section.entryLabel.toLowerCase()} {index + 1}
                      </Button>
                    </fieldset>
                  ))}
                  <Button type="button" variant="outline" onClick={() => addEntry(section.name, section.fields)}>{section.addLabel}</Button>
                </div>
              </details>
            ))}
            <footer className="flex flex-wrap items-center justify-between gap-4 border-t py-5">
              <p className="text-sm text-muted-foreground">{dirty ? 'You have unsaved changes.' : 'Your details are up to date.'}</p>
              <Button type="submit" className="h-11 px-6 text-base">{saving ? 'Saving…' : 'Save profile'}</Button>
            </footer>
          </fieldset>
          {feedback && <p role={feedback.type === 'error' ? 'alert' : 'status'} className={feedback.type === 'error' ? 'text-destructive' : 'text-primary'}>{feedback.text}</p>}
        </form>
      )}
    </main>
  );
}
