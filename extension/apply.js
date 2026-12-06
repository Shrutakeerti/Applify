import { $, esc, store, save, list, same, box, SPIN, TAILORED, toast, busy, copyText, avatar } from './util.js';
import { llm } from './ai.js';
import { buildPdf, buildLetterPdf } from './resumepdf.js';
import { findDup, addJob, renderTracker } from './tracker.js';

let tailor = { track: '', skills: [], highlights: [] };
let job = null; // the job found by "Check this job"
let jd = '';    // its text

const slim = (p) => ({
  headline: p.headline, skills: p.skills,
  experience: list(p.experience).map((e) => ({ title: e.title, company: e.company, bullets: e.bullets })),
  projects: p.projects, education: p.education, certifications: p.certifications, years: p.total_years_experience,
});

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab;
}

async function pageText() {
  const tab = await activeTab();
  const res = await chrome.scripting.executeScript({
    target: { tabId: tab.id, allFrames: true },
    func: () => (document.body ? document.body.innerText : ''),
  });
  return res.map((r) => r.result || '').sort((a, b) => b.length - a.length)[0].slice(0, 12000);
}

export async function renderTrackSelect() {
  const names = Object.keys((await store('tprofiles')) || {});
  const cur = await store('track');
  $('track').innerHTML = names.length ? names.map((n) => `<option>${esc(n)}</option>`).join('') : '<option value="">Add a resume in Setup first</option>';
  if (cur && names.includes(cur)) $('track').value = cur;
  $('track').onchange = () => save({ track: $('track').value });
}

/* ---------- check this job ---------- */
function ring(score) {
  const r = 34, c = 2 * Math.PI * r, off = c * (1 - Math.min(100, Math.max(0, score)) / 100);
  return `<svg class="ring" viewBox="0 0 80 80"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b5cf6"/><stop offset="1" stop-color="#ec4899"/></linearGradient></defs>
    <circle cx="40" cy="40" r="${r}" class="ring-bg"/><circle cx="40" cy="40" r="${r}" class="ring-fg" stroke="url(#rg)" stroke-dasharray="${c}" stroke-dashoffset="${off}" transform="rotate(-90 40 40)"/>
    <text x="40" y="46" text-anchor="middle" class="ring-t">${score}</text></svg>`;
}

const tapChips = (a, kind) => (list(a).length
  ? `<div class="chips">${list(a).map((x) => `<button class="chip ${kind}" data-kind="${kind}" data-kw="${esc(x)}">+ ${esc(x)}</button>`).join('')}</div>`
  : '<p class="muted">Nothing here.</p>');

export async function analyze() {
  const out = $('analysis');
  $('gapform').innerHTML = '';
  $('extras').innerHTML = '';
  out.innerHTML = '';
  try {
    jd = await pageText();
    if (jd.length < 300) throw new Error('I can not see much text on this page. Open the full job description first, then try again.');
    const tp = (await store('tprofiles')) || {};
    const names = Object.keys(tp);
    if (!names.length) throw new Error('Add at least one resume in Setup first.');

    let best = names[0], scores = {}, reason = 'This is the only resume you have added.';
    if (names.length > 1) {
      const r = await llm(
        'Return ONLY JSON: {"scores":{"<resume name>":0-100},"best_resume":"<resume name>","reason":"one sentence"}. ' +
        'Each candidate resume has a name chosen by the user. Score how well each fits the job. Be strict; only use the listed names.',
        `CANDIDATE RESUMES:\n${JSON.stringify(Object.fromEntries(names.map((t) => [t, slim(tp[t])])))}\n\nJOB:\n${jd}`);
      scores = r.scores || {};
      if (names.includes(r.best_resume)) best = r.best_resume;
      reason = r.reason || '';
    }

    const g = await llm(
      'Return ONLY JSON: {"job_title":"","company":"","matched":[],"missing_but_in_profile":[],"missing_not_in_profile":[],"required_gaps":[],"match_score":0,"notes":""}. ' +
      'This works for any profession. Compare the profile to the job. Treat synonyms and abbreviations as matches. ' +
      'matched only if the profile truly supports it. missing_but_in_profile = evidenced in experience/projects but absent from the skills list. ' +
      'missing_not_in_profile = no evidence at all. required_gaps = must-have skills or qualifications the job demands that the profile lacks. Never invent. ' +
      'Each keyword item must be short (1-4 words). job_title and company come from the job text; use "" if not stated.',
      `PROFILE:\n${JSON.stringify(slim(tp[best]))}\n\nJOB:\n${jd}`);

    const tab = await activeTab();
    const score = Math.round(Number(g.match_score) || 0);
    job = { title: g.job_title || tab.title || 'Untitled job', company: g.company || '', url: tab.url || '', role: best, score };

    $('track').value = best;
    await save({ track: best });
    tailor = { track: best, skills: [], highlights: [] };
    renderTailor();

    const dup = await findDup(job);
    const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
    const close = ranked.length > 1 && ranked[0][1] - ranked[1][1] < 10;
    const verdict = score >= 70 ? 'Strong match' : score >= 40 ? 'Decent match' : 'Weak match';
    out.innerHTML = `
      ${job.title ? `<p><b>${esc(job.title)}</b>${job.company ? ` <span class="muted">at ${esc(job.company)}</span>` : ''}</p>` : ''}
      ${dup ? box('info', `<b>Already in your tracker</b> (${esc(dup.status)}). Check before you apply twice.`) : ''}
      <div class="scorewrap">${ring(score)}
        <div><span class="pill">${esc(best)}</span>
        <div class="verdict">${verdict}${score < 40 ? ' - maybe skip' : ''}</div>
        <p class="muted">${esc(reason)}</p></div></div>
      ${close ? box('warn', `<b>Close call</b> with ${esc(ranked[1][0])}. Double-check which resume to use.`) : ''}
      ${g.notes ? `<p class="muted">${esc(g.notes)}</p>` : ''}
      <div class="sect"><h3>You already have these</h3><p class="hint">Not on this resume yet. Tap to add them.</p>${tapChips(g.missing_but_in_profile, 'safe')}</div>
      <div class="sect"><h3>The job also asks for</h3><p class="hint">Tap only if it is truly part of your experience.</p>${tapChips([...list(g.required_gaps), ...list(g.missing_not_in_profile).filter((x) => !list(g.required_gaps).some((y) => same(x, y)))], 'gap')}</div>
      ${list(g.matched).length ? `<details class="more sect"><summary>Already matching (${list(g.matched).length})</summary><div class="chips" style="margin-top:6px">${list(g.matched).map((x) => `<span class="chip plain">${esc(x)}</span>`).join('')}</div></details>` : ''}
      <div class="actions">
        <button id="saveJob" class="btn small">📋 Save to tracker</button>
        <button id="coverBtn" class="btn small">✍️ Cover letter</button>
        <button id="prepBtn" class="btn small">🎤 Interview prep</button>
      </div>`;

    out.querySelectorAll('button.chip').forEach((b) => {
      b.onclick = () => (b.dataset.kind === 'safe' ? toggleSafe(b) : openGapForm(b.dataset.kw));
    });
    $('saveJob').onclick = async () => {
      const r = await addJob(job, 'Saved');
      toast(r.existed ? 'Already in your tracker' : 'Saved to tracker');
      renderTracker();
    };
    $('coverBtn').onclick = () => busy($('coverBtn'), 'Writing...', coverLetter);
    $('prepBtn').onclick = () => busy($('prepBtn'), 'Thinking...', interviewPrep);
  } catch (e) {
    out.innerHTML = box('bad', esc(e.message));
  }
}

/* ---------- cover letter + interview prep ---------- */
const who = async () => {
  const p = (await store('profile')) || {};
  return [p.firstName, p.lastName].filter(Boolean).join(' ');
};

async function coverLetter() {
  const host = $('extras');
  try {
    const prof = ((await store('tprofiles')) || {})[job.role];
    const name = await who();
    const r = await llm(
      'Return ONLY JSON {"letter":""}. Write a warm, professional cover letter (170 to 230 words) in first person for this job. Use ONLY facts from the profile; never invent employers, numbers, skills or achievements. ' +
      'Start with "Dear Hiring Team,". Mention the company and job title if given. End with the applicant name. Plain text, no markdown.',
      `APPLICANT: ${name}\nJOB TITLE: ${job.title}\nCOMPANY: ${job.company}\nPROFILE:\n${JSON.stringify(slim(prof))}\n\nJOB:\n${jd}`);
    host.innerHTML = `<div class="card"><h2 style="font-size:16px">Your cover letter</h2>
      <p class="sub">A first draft from your real experience. Read it and edit before you use it.</p>
      <textarea id="letter" style="min-height:260px">${esc(r.letter || '')}</textarea>
      <div class="actions"><button id="letCopy" class="btn small primary">Copy</button><button id="letPdf" class="btn small">Download PDF</button></div></div>`;
    $('letCopy').onclick = () => copyText($('letter').value);
    $('letPdf').onclick = () => {
      const doc = buildLetterPdf(window.jspdf.jsPDF, name, $('letter').value);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(doc.output('blob'));
      a.download = `${(name || 'cover_letter').replace(/\s+/g, '_')}_cover_letter.pdf`;
      a.click();
    };
    host.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (e) { host.innerHTML = box('bad', esc(e.message)); }
}

async function interviewPrep() {
  const host = $('extras');
  try {
    const prof = ((await store('tprofiles')) || {})[job.role];
    const r = await llm(
      'Return ONLY JSON {"questions":[{"q":"","tip":""}],"prepare":[""]}. Give 8 likely interview questions for this job, mixing role-specific and behavioural ones. ' +
      'For each, give a one-sentence tip on how to answer using the candidate\'s REAL experience from the profile. "prepare" lists up to 4 topics to study because the job needs them and the profile is weak there. Never invent facts.',
      `PROFILE:\n${JSON.stringify(slim(prof))}\n\nJOB:\n${jd}`);
    host.innerHTML = `<div class="card"><h2 style="font-size:16px">Interview prep</h2>
      <p class="sub">Practise these out loud.</p>
      ${list(r.questions).map((x, i) => `<div class="q"><b>${i + 1}. ${esc(x.q)}</b><span class="muted">${esc(x.tip)}</span></div>`).join('')}
      ${list(r.prepare).length ? `<div class="sect"><h3>Brush up on</h3><div class="chips" style="margin-top:6px">${list(r.prepare).map((x) => `<span class="chip gap">${esc(x)}</span>`).join('')}</div></div>` : ''}</div>`;
    host.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (e) { host.innerHTML = box('bad', esc(e.message)); }
}

/* ---------- tap to add + tailored resume ---------- */
function toggleSafe(btn) {
  const kw = btn.dataset.kw;
  const i = tailor.skills.findIndex((s) => same(s, kw));
  if (i >= 0) { tailor.skills.splice(i, 1); btn.classList.remove('sel'); btn.textContent = '+ ' + kw; }
  else { tailor.skills.push(kw); btn.classList.add('sel'); btn.textContent = '✓ ' + kw; }
  renderTailor();
}

function openGapForm(kw) {
  $('gapform').innerHTML = `<div class="card">
    <h2 style="font-size:16px">Do you really have "${esc(kw)}"?</h2>
    <p class="sub">Only add it if it is true. Tell me in one line what you did. It goes into an "Additional Highlights" section.</p>
    <textarea id="gline" placeholder="Describe a real example from your work, study or volunteering"></textarea>
    <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
      <button id="gadd" class="btn primary">Yes, add it</button>
      <button id="gpolish" class="btn ghost">Make it sound better</button>
      <button id="gcancel" class="btn">Cancel</button></div>
    <div id="gmsg2"></div></div>`;
  $('gcancel').onclick = () => ($('gapform').innerHTML = '');
  $('gpolish').onclick = () => busy($('gpolish'), 'Polishing...', async () => {
    const line = $('gline').value.trim();
    if (!line) return ($('gmsg2').innerHTML = box('warn', 'Write what you did first.'));
    try {
      const r = await llm('Return ONLY JSON {"bullet":""}. Rewrite the user\'s line as one concise resume bullet starting with an action verb. Do NOT add any fact, number, tool, or result that is not in the original line.', line);
      if (r.bullet) $('gline').value = String(r.bullet);
      $('gmsg2').innerHTML = box('ok', 'Edit it if you like, then tap "Yes, add it".');
    } catch (e) { $('gmsg2').innerHTML = box('bad', esc(e.message)); }
  });
  $('gadd').onclick = () => {
    const line = $('gline').value.trim();
    if (!line) return ($('gmsg2').innerHTML = box('warn', 'Write what you did first.'));
    if (!tailor.skills.some((s) => same(s, kw))) tailor.skills.push(kw);
    tailor.highlights.push(line);
    $('gapform').innerHTML = '';
    renderTailor();
    toast('Added');
  };
  $('gapform').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function renderTailor() {
  const t = $('tailor');
  if (!tailor.skills.length && !tailor.highlights.length) { t.innerHTML = ''; return; }
  t.innerHTML = `<div class="card">
    <h2 style="font-size:16px">Your tailored resume</h2>
    <p class="sub">Based on your "${esc(tailor.track)}" resume, plus:</p>
    <div class="chips">${tailor.skills.map((s, i) => `<span class="chip safe">${esc(s)}<span class="x" data-s="${i}">×</span></span>`).join('')}</div>
    ${tailor.highlights.length ? `<ul class="rv-list" style="margin-top:10px">${tailor.highlights.map((h, i) => `<li>${esc(h)} <span class="x chip plain" style="padding:0 6px;cursor:pointer" data-h="${i}">×</span></li>`).join('')}</ul>` : ''}
    <button id="genpdf" class="btn primary block" style="margin-top:12px">Create tailored PDF</button><div id="tout"></div></div>`;
  t.querySelectorAll('[data-s]').forEach((x) => (x.onclick = () => { tailor.skills.splice(+x.dataset.s, 1); renderTailor(); }));
  t.querySelectorAll('[data-h]').forEach((x) => (x.onclick = () => { tailor.highlights.splice(+x.dataset.h, 1); renderTailor(); }));
  $('genpdf').onclick = () => busy($('genpdf'), 'Creating...', generatePdf);
}

async function generatePdf() {
  const out = $('tout');
  try {
    const base = ((await store('tprofiles')) || {})[tailor.track];
    if (!base) throw new Error('I can not find that resume any more.');
    const c = (await store('profile')) || {};
    const skills = [...base.skills];
    tailor.skills.forEach((s) => { if (!skills.some((x) => same(x, s))) skills.push(s); });
    const doc = buildPdf(window.jspdf.jsPDF, { ...base, skills, highlights: tailor.highlights, contact: c });
    const b64 = doc.output('datauristring').split(',')[1];
    const name = `${(base.name || 'resume').replace(/\s+/g, '_')}_${tailor.track.replace(/\W+/g, '') || 'resume'}_tailored.pdf`;
    const resumes = (await store('resumes')) || {};
    resumes[TAILORED] = { name, type: 'application/pdf', b64, track: tailor.track };
    await save({ resumes });
    const url = URL.createObjectURL(doc.output('blob'));
    out.innerHTML = box('ok', `<b>Ready.</b> It will be uploaded when you fill the application. <a href="${url}" download="${esc(name)}">Download to check it</a>`);
    await refreshTailoredRow(true);
  } catch (e) { out.innerHTML = box('bad', esc(e.message)); }
}

export async function refreshTailoredRow(check) {
  const r = ((await store('resumes')) || {})[TAILORED];
  $('tailoredRow').hidden = !r;
  if (r) {
    $('tailoredLabel').textContent = `Use my tailored resume (${r.track})`;
    if (check) $('useTailored').checked = true;
  }
}

/* ---------- fill ---------- */
const draftable = (u) => u.kind === 'long' || (u.kind === 'text' && u.label.length > 40);

async function jobForTab(tab) {
  if (job && job.url === tab.url) return job;
  let host = '';
  try { host = new URL(tab.url).hostname.replace(/^www\./, ''); } catch { /* ignore */ }
  return { title: tab.title || 'Untitled job', company: host, url: tab.url || '', role: $('track').value, score: null };
}

async function draftAnswer(question, host) {
  try {
    const prof = ((await store('tprofiles')) || {})[$('track').value];
    if (!prof) throw new Error('Add a resume in Setup first.');
    if (!jd) jd = await pageText();
    const r = await llm(
      'Return ONLY JSON {"answer":""}. Answer this job application question in first person, 60 to 140 words, using ONLY facts from the profile. ' +
      'If the profile does not support something, do not invent it; keep that part general. Plain text, no markdown.',
      `QUESTION: ${question}\nJOB TITLE: ${job?.title || ''}\nCOMPANY: ${job?.company || ''}\nPROFILE:\n${JSON.stringify(slim(prof))}\n\nJOB:\n${jd.slice(0, 6000)}`);
    host.innerHTML = `<div class="draft"><b>Draft (edit before using)</b><textarea>${esc(r.answer || '')}</textarea>
      <div class="actions" style="margin-top:0"><button class="btn small primary" data-put>Put in the form</button><button class="btn small" data-copy>Copy</button></div></div>`;
    host.querySelector('[data-copy]').onclick = () => copyText(host.querySelector('textarea').value);
    host.querySelector('[data-put]').onclick = async () => {
      const tab = await activeTab();
      const res = await chrome.scripting.executeScript({
        target: { tabId: tab.id, allFrames: true },
        func: (l, t) => window.__jobmatch.insert(l, t),
        args: [question, host.querySelector('textarea').value],
      });
      toast(res.some((r) => r.result) ? 'Added to the form' : 'Could not find the box. Copy it instead.');
    };
  } catch (e) { host.innerHTML = box('bad', esc(e.message)); }
}

export async function fill() {
  const report = $('report');
  report.innerHTML = '';
  const tab = await activeTab();
  try {
    const resumes = (await store('resumes')) || {};
    const key = $('useTailored').checked && resumes[TAILORED] ? TAILORED : $('track').value;
    const target = { tabId: tab.id, allFrames: true };
    await chrome.scripting.executeScript({ target, files: ['content.js'] });
    const res = await chrome.scripting.executeScript({ target, func: (k) => window.__jobmatch.run(k), args: [key] });
    const r = res.map((x) => x.result).filter(Boolean);
    const filled = r.flatMap((x) => x.filled);
    const unknown = r.flatMap((x) => x.unknown);
    const uploaded = r.some((x) => x.resumeUploaded);
    const noResume = r.every((x) => x.resumeMissing);
    report.innerHTML = `
      <div class="tiles">
        <div class="tile ok"><b>${filled.length}</b><small>filled</small></div>
        <div class="tile ${unknown.length ? 'warn' : 'ok'}"><b>${unknown.length}</b><small>need you</small></div>
        <div class="tile ${uploaded ? 'ok' : 'warn'}"><b>${uploaded ? '✓' : '–'}</b><small>resume</small></div>
      </div>
      ${noResume ? box('warn', 'You have not added a resume yet. Add one in Setup.') : ''}
      ${!noResume && !uploaded ? box('info', 'I could not find a resume upload box on this page. Upload it yourself.') : ''}
      ${unknown.length ? `<div class="alert warn"><b>Please check these.</b> They are highlighted in orange on the page. Answer them once and I will remember.
        <div id="unk">${unknown.map((u, i) => `<div class="q" data-i="${i}"><span>${esc(u.label)}</span>${draftable(u) ? ` <button class="linklike" data-draft="${i}">✍️ Draft an answer</button>` : ''}<div data-out></div></div>`).join('')}</div></div>`
        : box('ok', 'Everything I could find is filled.')}
      <div class="actions"><button id="appliedBtn" class="btn small primary">✓ I applied</button></div>
      <p class="muted" style="margin-top:10px">Read through everything, then press Submit yourself. Tap "I applied" afterwards to log it.</p>
      ${filled.length ? `<details class="more" style="margin-top:6px"><summary>What I filled</summary><ul class="checklist">${filled.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></details>` : ''}`;

    report.querySelectorAll('[data-draft]').forEach((b) => {
      const q = unknown[+b.dataset.draft];
      b.onclick = () => busy(b, 'Writing...', () => draftAnswer(q.label, b.closest('.q').querySelector('[data-out]')));
    });
    $('appliedBtn').onclick = async () => {
      const j = await jobForTab(tab);
      const out = await addJob(j, 'Applied');
      toast(out.existed ? 'Already in your tracker' : 'Logged in your tracker');
      renderTracker();
    };
  } catch (e) {
    report.innerHTML = box('bad', `I can not work on this page. Open a normal website tab (not a Chrome settings page) and try again.<br><span class="muted">${esc(e.message)}</span>`);
  }
}
