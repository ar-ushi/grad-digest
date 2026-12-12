import { demoSession } from '../supabase';

let demoProfile = null;

// UI field definitions; backend validation remains authoritative.
export const profileFields = [
  { name: 'display_name', label: 'Your name', autoComplete: 'name', required: true, maxLength: 100 },
  { name: 'account_email', label: 'Account email', type: 'email', readOnly: true, help: 'Your login and future digest address.' },
  { name: 'citizenship', label: 'Citizenship countries', type: 'textarea', help: 'One country per line. Leave blank if you’d rather add this later.' },
  { name: 'target_intake_year', label: 'Target intake year', type: 'number', min: 1900, max: 2200, step: 1 },
  { name: 'target_intake_term', label: 'Target intake term', placeholder: 'For example, Fall or Semester 1' },
];

// Only editable fields cross the API boundary. Ownership comes from the login token.
export const educationFields = [
  { name: 'degree_level', label: 'Degree level' },
  { name: 'degree_title', label: 'Degree title' },
  { name: 'subject', label: 'Subject' },
  { name: 'institution', label: 'Institution' },
  { name: 'country', label: 'Country' },
  { name: 'status', label: 'Status', type: 'select', options: ['completed', 'in_progress', 'discontinued'] },
  { name: 'graduation_date', label: 'Graduation date', type: 'date' },
  { name: 'expected_graduation_date', label: 'Expected graduation date', type: 'date' },
  { name: 'instruction_language', label: 'Language of instruction' },
  { name: 'grade_value', label: 'Grade / classification' },
  { name: 'grade_scale', label: 'Grading scale' },
  { name: 'notes', label: 'Additional academic context', type: 'textarea' },
];
export const workFields = [
  { name: 'job_title', label: 'Job title' },
  { name: 'organization', label: 'Organization' },
  { name: 'industry', label: 'Industry' },
  { name: 'country', label: 'Country' },
  { name: 'employment_type', label: 'Employment type', type: 'select', options: ['full_time', 'part_time', 'internship', 'contract', 'self_employed', 'volunteer'] },
  { name: 'is_current', label: 'Is this your current role?', type: 'select', options: [['true', 'Yes'], ['false', 'No']] },
  { name: 'start_date', label: 'Start date', type: 'date' },
  { name: 'end_date', label: 'End date', type: 'date' },
  { name: 'responsibilities', label: 'Responsibilities', type: 'textarea' },
];

export function newEntry(fields, row = {}) {
  return {
    ...Object.fromEntries(fields.map(({ name }) => [name, row[name] == null ? '' : String(row[name])])),
    ...(row.id ? { id: row.id } : {}),
    _key: row.id || crypto.randomUUID(),
  };
}

export function profileDraft(data = {}) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Unexpected profile response.');
  // Missing lists are unsafe: a later full save could otherwise erase existing entries.
  if (data.user_id && (!Array.isArray(data.education) || !Array.isArray(data.work_experience))) {
    throw new Error('The profile response must include education and work_experience arrays.');
  }
  return {
    display_name: data.display_name || '',
    citizenship: (data.citizenship_countries || []).join('\n'),
    target_intake_year: data.target_intake_year == null ? '' : String(data.target_intake_year),
    target_intake_term: data.target_intake_term || '',
    education: (data.education || []).map(row => newEntry(educationFields, row)),
    work_experience: (data.work_experience || []).map(row => newEntry(workFields, row)),
  };
}

export function profilePayload(draft) {
  function entryPayload(row, fields) {
    const result = Object.fromEntries(fields.map(({ name }) => [name, row[name]?.trim() || null]));
    if (row.id) result.id = row.id;
    return result;
  }
  const countries = [...new Set(draft.citizenship.split('\n').map(s => s.trim()).filter(Boolean))];
  return {
    display_name: draft.display_name.trim(),
    citizenship_countries: countries.length ? countries : null,
    target_intake_year: draft.target_intake_year ? Number(draft.target_intake_year) : null,
    target_intake_term: draft.target_intake_term.trim() || null,
    education: draft.education.map(row => entryPayload(row, educationFields)),
    work_experience: draft.work_experience.map(row => {
      const result = entryPayload(row, workFields);
      result.is_current = row.is_current === '' ? null : row.is_current === 'true';
      if (result.is_current) result.end_date = null;
      return result;
    }),
  };
}

export async function profileRequest(token, { method = 'GET', body, signal } = {}) {
  if (import.meta.env.DEV && demoSession && token === demoSession.access_token) {
    if (method === 'PUT') {
      demoProfile = { ...structuredClone(body), user_id: demoSession.user.id };
      for (const section of ['education', 'work_experience']) {
        demoProfile[section] = demoProfile[section].map(entry => ({ ...entry, id: entry.id || crypto.randomUUID() }));
      }
    }
    return structuredClone(demoProfile);
  }
  const response = await fetch('/api/profile', {
    method, signal,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (response.status === 404 && method === 'GET') {
    const data = await response.json().catch(() => null);
    if (data?.detail === 'Profile not found') return null;
  }
  if (response.status === 401) throw new Error('Your session has expired. Sign in again, then retry.');
  if (!response.ok) throw new Error(method === 'GET' ? 'Could not load your profile. Please try again.' : 'Your profile could not be saved. Your edits are still here; please try again.');
  const data = await response.json();
  return data;
}
