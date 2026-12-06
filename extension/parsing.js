// Pure helpers for resume import: local contact extraction + redaction, and output validation.

export function extractAndRedact(raw) {
  let text = raw.replace(/[ \t]+/g, ' ');
  const contact = { email: '', phone: '', linkedin: '', github: '', portfolio: '' };

  const email = text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/);
  if (email) contact.email = email[0];

  const li = text.match(/(?:https?:\/\/)?(?:[\w]+\.)?linkedin\.com\/in\/[\w\-%]+\/?/i);
  if (li) contact.linkedin = li[0];
  const gh = text.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[\w\-]+/i);
  if (gh) contact.github = gh[0];
  const other = [...text.matchAll(/https?:\/\/[^\s)|,]+/gi)].map((m) => m[0])
    .find((u) => !/linkedin\.com|github\.com/i.test(u));
  if (other) contact.portfolio = other;

  // phone: a run of digits/spaces/dashes/brackets containing 10-13 digits
  for (const m of text.matchAll(/\+?\(?\d[\d\s().-]{8,16}\d/g)) {
    const digits = m[0].replace(/\D/g, '');
    if (digits.length >= 10 && digits.length <= 13 && !/^(19|20)\d{2}\s*[-–]\s*(19|20)\d{2}/.test(m[0])) {
      contact.phone = m[0].trim();
      break;
    }
  }

  const redact = (s, v) => (v ? s.split(v).join('[REMOVED]') : s);
  for (const v of [contact.email, contact.phone, contact.linkedin, contact.github, contact.portfolio]) text = redact(text, v);
  text = text.replace(/https?:\/\/[^\s)|,]+/gi, '[REMOVED]');
  return { text, contact };
}

const arr = (a) => (Array.isArray(a) ? a : []);
const str = (x) => (x == null ? '' : typeof x === 'object' ? Object.values(x).filter(Boolean).join(', ') : String(x));

export function normalizeProfile(p, track) {
  const yrs = Number(p.total_years_experience);
  return {
    track,
    name: str(p.name),
    headline: str(p.headline),
    skills: arr(p.skills).map(str).filter(Boolean),
    experience: arr(p.experience).map((e) => ({
      company: str(e.company), title: str(e.title), start: str(e.start), end: str(e.end),
      bullets: arr(e.bullets).map(str).filter(Boolean),
    })),
    projects: arr(p.projects).map((x) => ({
      name: str(x.name), description: str(x.description), tech: arr(x.tech).map(str).filter(Boolean),
    })),
    education: arr(p.education).map(str).filter(Boolean),
    certifications: arr(p.certifications).map(str).filter(Boolean),
    total_years_experience: Number.isFinite(yrs) && yrs > 0 ? yrs : null,
  };
}

export function splitName(full) {
  const parts = str(full).trim().split(/\s+/).filter(Boolean);
  return { first: parts[0] || '', last: parts.slice(1).join(' ') };
}
