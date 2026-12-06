import * as pdfjsLib from './lib/pdf.min.mjs';
import { $, esc, store, save, list, same, box, SPIN, TAILORED, toast, busy, avatar } from './util.js';
import { PROVIDERS, getAI, llm } from './ai.js';
import { extractAndRedact, normalizeProfile, splitName } from './parsing.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL('lib/pdf.worker.min.mjs');

const GROUPS = [
  ['About you', [['firstName', 'First name'], ['lastName', 'Last name'], ['email', 'Email', 'email', 1], ['phone', 'Phone', 'tel'], ['location', 'City'], ['country', 'Country', 'text', 1]]],
  ['Links', [['linkedin', 'LinkedIn', 'text', 1], ['website', 'Portfolio or website', 'text', 1], ['github', 'GitHub (optional)', 'text', 1]]],
  ['Current work', [['currentCompany', 'Company', 'text', 1], ['currentTitle', 'Job title'], ['yearsExperience', 'Years of experience'], ['highestEducation', 'Highest education', 'text', 1, "e.g. Bachelor's in Nursing"]]],
  ['Common application answers', [
    ['noticePeriod', 'Notice period', 'text', 1, 'e.g. 30 days'], ['currentCTC', 'Current salary'], ['expectedCTC', 'Expected salary'],
    ['workAuth', 'Allowed to work in the country you apply to?', 'yn', 1], ['sponsorship', 'Need visa sponsorship?', 'yn', 1], ['relocate', 'Open to relocating?', 'yn', 1],
  ]],
];
// content.js looks for "portfolio" and "github"; "website" feeds the portfolio rule
const PROFILE_ALIAS = { website: 'portfolio' };

/* ---------- 1. AI connection ---------- */
function providerUI() {
  const key = $('provider').value;
  const p = PROVIDERS[key];
  $('baseRow').hidden = key !== 'custom';
  $('keyHelp').hidden = !p.keyUrl;
  if (p.keyUrl) $('keyHelp').href = p.keyUrl;
  $('modelHelp').style.display = p.modelsUrl ? '' : 'none';
  if (p.modelsUrl) $('modelHelp').href = p.modelsUrl;
  $('gmodel').placeholder = p.model || "model name from the provider's list";
}

export async function initAI() {
  $('provider').innerHTML = Object.entries(PROVIDERS).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('');
  const a = (await getAI()) || { provider: 'groq', model: PROVIDERS.groq.model, base: PROVIDERS.groq.base };
  $('provider').value = a.provider || 'groq';
  $('gkey').value = a.key || '';
  $('gmodel').value = a.model || '';
  $('gbase').value = a.base || '';
  providerUI();
  $('provider').onchange = () => {
    const p = PROVIDERS[$('provider').value];
    $('gmodel').value = p.model;
    $('gbase').value = p.base;
    providerUI();
  };
  $('saveGroq').onclick = () => busy($('saveGroq'), 'Testing...', async () => {
    const provider = $('provider').value;
    const key = $('gkey').value.trim();
    const model = $('gmodel').value.trim();
    const base = provider === 'custom' ? $('gbase').value.trim() : PROVIDERS[provider].base;
    if (!key) return ($('gmsg').innerHTML = box('warn', 'Paste your key first.'));
    if (!model) return ($('gmsg').innerHTML = box('warn', "Paste a model name from the provider's list."));
    if (!base) return ($('gmsg').innerHTML = box('warn', 'Add the service web address.'));
    await save({ ai: { provider, key, model, base } });
    try {
      await llm('Return ONLY JSON {"ok":true}', 'ping');
      $('gmsg').innerHTML = box('ok', '<b>Connected.</b> The AI is ready.');
    } catch (e) {
      $('gmsg').innerHTML = box('bad', esc(e.message));
    }
  });
}

/* ---------- 3. details form (auto-saves) ---------- */
export async function renderProfile() {
  const p = (await store('profile')) || {};
  const get = (k) => p[PROFILE_ALIAS[k] || k] || '';
  const yn = (k) => `<select data-k="${k}"><option value="">Choose...</option>${['Yes', 'No'].map((o) => `<option ${p[k] === o ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
  $('profile').innerHTML = GROUPS.map(([title, fields]) => `
    <div class="grp"><h4>${esc(title)}</h4><div class="grid">
    ${fields.map(([k, label, type = 'text', wide = 0, ph = '']) => `
      <label class="f ${wide ? 'wide' : ''}"><span>${esc(label)}</span>
      ${type === 'yn' ? yn(k) : `<input type="${type}" data-k="${k}" value="${esc(get(k))}" placeholder="${esc(ph)}">`}
      </label>`).join('')}
    </div></div>`).join('');
  $('profile').onchange = async () => {
    const old = (await store('profile')) || {};
    document.querySelectorAll('#profile [data-k]').forEach((i) => { old[PROFILE_ALIAS[i.dataset.k] || i.dataset.k] = i.value.trim(); });
    await save({ profile: old });
    toast('Saved');
  };
}

/* ---------- 2. resumes ---------- */
async function pdfToText(buf) {
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
  let out = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const tc = await (await pdf.getPage(i)).getTextContent();
    for (const it of tc.items) out += it.str + (it.hasEOL ? '\n' : ' ');
    out += '\n';
  }
  return out;
}

const fileB64 = (f) => new Promise((res) => {
  const r = new FileReader();
  r.onload = () => res(r.result.split(',')[1]);
  r.readAsDataURL(f);
});

async function importResume(name, f, msgEl) {
  const say = (html) => { if (msgEl) msgEl.innerHTML = html; };
  try {
    say(box('info', `${SPIN} Reading your PDF...`));
    const raw = await pdfToText(await f.arrayBuffer());
    if (raw.trim().length < 200) throw new Error('I could not find any text in this PDF. It may be a scanned image. Please use a PDF where you can select the text.');
    const { text, contact } = extractAndRedact(raw);

    say(box('info', `${SPIN} Understanding your experience...`));
    const p = await llm(
      'Return ONLY a JSON object: {"name":"","headline":"","skills":[],"experience":[{"company":"","title":"","start":"","end":"","bullets":[]}],' +
      '"projects":[{"name":"","description":"","tech":[]}],"education":[],"certifications":[],"total_years_experience":0}. ' +
      'This works for any profession. Copy facts exactly as written in the resume. Never infer or invent employers, dates, skills, tools or numbers. ' +
      'Put job-relevant skills, tools, software, languages and methods in "skills". Use "" or [] if absent. Contact details were removed on purpose; ignore the [REMOVED] markers.',
      text.slice(0, 15000));
    const prof = normalizeProfile(p, name);
    if (!prof.skills.length && !prof.experience.length) throw new Error('I could not find skills or experience in that PDF. Try a different file or a larger model.');

    const tp = (await store('tprofiles')) || {};
    tp[name] = prof;
    const resumes = (await store('resumes')) || {};
    resumes[name] = { name: f.name, type: 'application/pdf', b64: await fileB64(f) };

    const profile = (await store('profile')) || {};
    const { first, last } = splitName(prof.name);
    const found = { firstName: first, lastName: last, email: contact.email, phone: contact.phone, linkedin: contact.linkedin, github: contact.github, portfolio: contact.portfolio };
    for (const [k, v] of Object.entries(found)) if (v && !profile[k]) profile[k] = v;
    if (prof.total_years_experience && !profile.yearsExperience) profile.yearsExperience = String(prof.total_years_experience);
    const latest = prof.experience[0];
    if (latest) {
      if (!profile.currentCompany) profile.currentCompany = latest.company;
      if (!profile.currentTitle) profile.currentTitle = latest.title;
    }
    await save({ tprofiles: tp, resumes, profile });
    await renderProfile();
    await renderResumes(name);
    toast('Resume added');
    return true;
  } catch (e) {
    say(box('bad', esc(e.message)));
    return false;
  }
}

const skillChips = (name, p) => list(p.skills).map((s, i) =>
  `<span class="chip plain">${esc(s)}<span class="x" data-rm="${i}" data-role="${esc(name)}">×</span></span>`).join('') || '<span class="muted">No skills found</span>';

async function renameResume(oldN, raw) {
  const newN = raw.trim();
  if (!newN || newN.length > 40 || newN === TAILORED) return toast('Pick a short name');
  const tp = (await store('tprofiles')) || {};
  if (newN !== oldN && Object.keys(tp).some((k) => same(k, newN))) return toast('You already have a resume with that name');
  const resumes = (await store('resumes')) || {};
  tp[newN] = { ...tp[oldN], track: newN };
  if (newN !== oldN) delete tp[oldN];
  if (resumes[oldN]) { resumes[newN] = resumes[oldN]; if (newN !== oldN) delete resumes[oldN]; }
  if (resumes[TAILORED]?.track === oldN) resumes[TAILORED].track = newN;
  const patch = { tprofiles: tp, resumes };
  if ((await store('track')) === oldN) patch.track = newN;
  await save(patch);
  await renderResumes(newN);
  toast('Renamed');
}

async function deleteResume(name) {
  const tp = (await store('tprofiles')) || {};
  const resumes = (await store('resumes')) || {};
  delete tp[name];
  delete resumes[name];
  if (resumes[TAILORED]?.track === name) delete resumes[TAILORED];
  const patch = { tprofiles: tp, resumes };
  if ((await store('track')) === name) patch.track = Object.keys(tp)[0] || '';
  await save(patch);
  await renderResumes();
  toast('Deleted');
}

export async function renderResumes(openName) {
  const tp = (await store('tprofiles')) || {};
  const names = Object.keys(tp);
  $('roles').innerHTML = names.map((n) => {
    const p = tp[n];
    return `<div class="role done">
      <div class="role-main">
        ${avatar(n)}
        <div class="role-txt"><b>${esc(n)}</b><small>${esc(p.headline || 'Resume added')}</small></div>
        <label class="btn small">Replace<input type="file" accept=".pdf" hidden data-file="${esc(n)}"></label>
      </div>
      <div data-msg="${esc(n)}"></div>
      <details class="review" ${n === openName ? 'open' : ''}><summary>Check what I read</summary>
        <p class="hint">Fix anything that looks wrong. Remove a skill with ×, or add one below.</p>
        <div class="rv-label">Skills</div>
        <div class="chips" data-skills="${esc(n)}">${skillChips(n, p)}</div>
        <div class="addrow"><input type="text" data-addin="${esc(n)}" placeholder="Add a skill"><button class="btn small ghost" data-addbtn="${esc(n)}">Add</button></div>
        <div class="rv-label">Experience</div>
        <ul class="rv-list">${list(p.experience).map((e) => `<li><b>${esc(e.title)}</b> at ${esc(e.company)} <span class="muted">${esc([e.start, e.end].filter(Boolean).join(' - '))}</span></li>`).join('') || '<li class="muted">None found</li>'}</ul>
        ${list(p.projects).length ? `<div class="rv-label">Projects</div><ul class="rv-list">${list(p.projects).map((x) => `<li>${esc(x.name)}</li>`).join('')}</ul>` : ''}
        <div class="rv-label">Name</div>
        <div class="addrow"><input type="text" maxlength="40" data-renin="${esc(n)}" value="${esc(n)}"><button class="btn small ghost" data-renbtn="${esc(n)}">Rename</button></div>
        <details class="adv"><summary>Advanced: edit everything</summary>
          <textarea data-raw="${esc(n)}" style="min-height:150px;font-family:ui-monospace,monospace;font-size:11.5px">${esc(JSON.stringify(p, null, 2))}</textarea>
          <button class="btn small" data-saveraw="${esc(n)}" style="margin-top:6px">Save changes</button>
        </details>
        <button class="btn small danger" data-del="${esc(n)}" style="margin-top:10px">Delete this resume</button>
      </details>
    </div>`;
  }).join('');

  const q = (attr, v) => document.querySelector(`[${attr}="${CSS.escape(v)}"]`);
  document.querySelectorAll('[data-file]').forEach((inp) => {
    inp.onchange = () => { const f = inp.files[0]; if (f) importResume(inp.dataset.file, f, q('data-msg', inp.dataset.file)); };
  });

  const writeSkills = async (n, skills) => {
    const all = (await store('tprofiles')) || {};
    all[n].skills = skills;
    await save({ tprofiles: all });
    q('data-skills', n).innerHTML = skillChips(n, all[n]);
    bindRemove();
  };
  const bindRemove = () => document.querySelectorAll('[data-rm]').forEach((x) => {
    x.onclick = async () => {
      const n = x.dataset.role;
      const all = (await store('tprofiles')) || {};
      all[n].skills.splice(+x.dataset.rm, 1);
      await writeSkills(n, all[n].skills);
    };
  });
  bindRemove();

  document.querySelectorAll('[data-addbtn]').forEach((b) => {
    const n = b.dataset.addbtn;
    const add = async () => {
      const inp = q('data-addin', n);
      const v = inp.value.trim();
      if (!v) return;
      const all = (await store('tprofiles')) || {};
      if (!all[n].skills.some((s) => same(s, v))) all[n].skills.push(v);
      inp.value = '';
      await writeSkills(n, all[n].skills);
    };
    b.onclick = add;
    q('data-addin', n).onkeydown = (e) => { if (e.key === 'Enter') add(); };
  });

  document.querySelectorAll('[data-renbtn]').forEach((b) => { b.onclick = () => renameResume(b.dataset.renbtn, q('data-renin', b.dataset.renbtn).value); });
  document.querySelectorAll('[data-saveraw]').forEach((b) => {
    b.onclick = async () => {
      const n = b.dataset.saveraw;
      try {
        const data = JSON.parse(q('data-raw', n).value);
        const all = (await store('tprofiles')) || {};
        all[n] = normalizeProfile(data, n);
        await save({ tprofiles: all });
        toast('Saved');
      } catch { toast('That is not valid. Check the commas and quotes.'); }
    };
  });
  document.querySelectorAll('[data-del]').forEach((b) => {
    b.onclick = () => {
      if (b.dataset.arm) return deleteResume(b.dataset.del);
      b.dataset.arm = '1';
      b.textContent = 'Tap again to delete';
      setTimeout(() => { b.dataset.arm = ''; b.textContent = 'Delete this resume'; }, 3000);
    };
  });
}

export function initAddResume() {
  $('addToggle').onclick = () => {
    $('addToggleRow').hidden = true;
    $('addForm').hidden = false;
    $('newName').focus();
  };
  $('newFile').onchange = async () => {
    const f = $('newFile').files[0];
    if (!f) return;
    const name = $('newName').value.trim();
    const tp = (await store('tprofiles')) || {};
    if (!name) { $('addMsg').innerHTML = box('warn', 'Give this resume a name first, then choose the PDF.'); $('newFile').value = ''; return; }
    if (name === TAILORED) { $('addMsg').innerHTML = box('warn', 'Please pick a different name.'); $('newFile').value = ''; return; }
    if (Object.keys(tp).some((k) => same(k, name))) { $('addMsg').innerHTML = box('warn', 'You already have a resume with that name. Pick another, or use Replace on it.'); $('newFile').value = ''; return; }
    const ok = await importResume(name, f, $('addMsg'));
    $('newFile').value = '';
    if (ok) {
      $('newName').value = '';
      $('addMsg').innerHTML = '';
      $('addForm').hidden = true;
      $('addToggleRow').hidden = false;
    }
  };
}

/* ---------- learned answers ---------- */
export async function renderBank() {
  const bank = (await store('bank')) || {};
  const keys = Object.keys(bank);
  $('bank').innerHTML = keys.length
    ? keys.map((k) => `<div class="answer"><span title="${esc(k)}">${esc(k)} → <b>${esc(bank[k])}</b></span><button class="btn small" data-k="${esc(k)}">Forget</button></div>`).join('')
    : '<p class="muted">Nothing yet.</p>';
  document.querySelectorAll('#bank button').forEach((b) => {
    b.onclick = async () => {
      const all = (await store('bank')) || {};
      delete all[b.dataset.k];
      await save({ bank: all });
    };
  });
}

/* ---------- progress ---------- */
export async function updateSetup() {
  const a = await getAI();
  const tp = (await store('tprofiles')) || {};
  const p = (await store('profile')) || {};
  const done = [!!(a && a.key && a.model), Object.keys(tp).length > 0, !!(p.firstName && p.email && p.phone)];
  done.forEach((d, i) => {
    const n = $('n' + (i + 1));
    n.textContent = d ? '✓' : String(i + 1);
    n.classList.toggle('done', d);
  });
  const count = done.filter(Boolean).length;
  $('setupBar').style.width = `${(count / 3) * 100}%`;
  $('setupText').textContent = count === 3 ? 'All set. You are ready to apply.' : `${count} of 3 steps done.`;
  $('setupDot').hidden = count === 3;
  $('setupBanner').hidden = count === 3;
  return count === 3;
}
