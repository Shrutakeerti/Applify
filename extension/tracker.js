import { $, esc, store, save, list, box, toast, busy, copyText, ago } from './util.js';
import { llm } from './ai.js';

export const STATUSES = ['Saved', 'Applied', 'Interview', 'Offer', 'Rejected'];
let filter = 'All';
let query = '';

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const normUrl = (u) => { try { const x = new URL(u); return x.origin + x.pathname.replace(/\/+$/, ''); } catch { return u || ''; } };
const DAY = 86400000;

export const getJobs = async () => list(await store('jobs'));

export async function findDup(job) {
  const jobs = await getJobs();
  return jobs.find((j) =>
    (job.url && normUrl(j.url) === normUrl(job.url)) ||
    (norm(j.company) && norm(j.company) === norm(job.company) && norm(j.title) && norm(j.title) === norm(job.title)));
}

export async function addJob(job, status) {
  const jobs = await getJobs();
  const dup = await findDup(job);
  if (dup) {
    if (status === 'Applied' && dup.status === 'Saved') {
      dup.status = 'Applied';
      dup.applied = Date.now();
      dup.updated = Date.now();
      await save({ jobs });
    }
    return { job: dup, existed: true };
  }
  const j = {
    id: crypto.randomUUID(), title: job.title || 'Untitled job', company: job.company || '', url: job.url || '',
    role: job.role || '', score: job.score ?? null, status, added: Date.now(), updated: Date.now(),
    applied: status === 'Applied' ? Date.now() : null, notes: '',
  };
  jobs.unshift(j);
  await save({ jobs });
  return { job: j, existed: false };
}

const needsFollowUp = (j) => j.status === 'Applied' && j.applied && Date.now() - j.applied >= 7 * DAY;

export async function refreshBadge() {
  const n = (await getJobs()).filter(needsFollowUp).length;
  const b = $('trackDot');
  b.hidden = !n;
  b.textContent = n;
}

function csv(jobs) {
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const d = (t) => (t ? new Date(t).toLocaleDateString() : '');
  const rows = [['Job title', 'Company', 'Status', 'Resume used', 'Match score', 'Date added', 'Date applied', 'Link', 'Notes']];
  jobs.forEach((j) => rows.push([j.title, j.company, j.status, j.role, j.score ?? '', d(j.added), d(j.applied), j.url, j.notes]));
  return rows.map((r) => r.map(cell).join(',')).join('\n');
}

function jobCard(j) {
  const when = j.applied ? `Applied ${ago(j.applied)}` : `Saved ${ago(j.added)}`;
  const meta = [j.company, when, j.role && `Resume: ${j.role}`, j.score != null && `${j.score}% match`].filter(Boolean).map(esc).join(' · ');
  return `<div class="job" data-id="${esc(j.id)}">
    <h3>${esc(j.title)}</h3><div class="meta">${meta}</div>
    <div class="row">
      <select data-status class="s-${esc(j.status)}">${STATUSES.map((s) => `<option ${s === j.status ? 'selected' : ''}>${s}</option>`).join('')}</select>
      ${j.url ? `<a class="btn small" href="${esc(j.url)}" target="_blank">Open</a>` : ''}
      <button class="btn small" data-notes>Notes${j.notes ? ' •' : ''}</button>
      <button class="btn small danger" data-del>Delete</button>
    </div>
    ${needsFollowUp(j) ? `<div class="alert warn nudge"><b>Time to follow up.</b> It has been ${esc(ago(j.applied).replace(' ago', ''))} since you applied. <button class="linklike" data-follow>Draft a message</button></div>` : ''}
    <div data-notebox hidden><textarea data-note placeholder="Interview dates, contacts, salary talk...">${esc(j.notes)}</textarea></div>
    <div data-draft></div>
  </div>`;
}

function visible(jobs) {
  const q = norm(query);
  return jobs.filter((j) => (filter === 'All' || j.status === filter) && (!q || norm(j.title + ' ' + j.company + ' ' + j.role).includes(q)));
}

async function paintList() {
  const jobs = await getJobs();
  const shown = visible(jobs);
  const host = $('tjList');
  host.innerHTML = shown.length
    ? shown.map(jobCard).join('')
    : `<div class="empty"><div class="big">📋</div><p><b>${jobs.length ? 'No matches' : 'Nothing here yet'}</b></p>
       <p>${jobs.length ? 'Try another filter or search.' : 'Check a job and tap "Save to tracker", or tap "I applied" after filling a form.'}</p></div>`;

  host.querySelectorAll('.job').forEach((card) => {
    const id = card.dataset.id;
    const update = async (fn) => {
      const all = await getJobs();
      const j = all.find((x) => x.id === id);
      if (j) { fn(j); j.updated = Date.now(); await save({ jobs: all }); }
    };
    card.querySelector('[data-status]').onchange = (e) => update((j) => {
      j.status = e.target.value;
      if (j.status !== 'Saved' && !j.applied) j.applied = Date.now();
    });
    card.querySelector('[data-notes]').onclick = () => { const b = card.querySelector('[data-notebox]'); b.hidden = !b.hidden; };
    card.querySelector('[data-note]').onchange = (e) => update((j) => { j.notes = e.target.value; }).then(() => toast('Saved'));
    const del = card.querySelector('[data-del]');
    del.onclick = async () => {
      if (!del.dataset.arm) {
        del.dataset.arm = '1';
        del.textContent = 'Tap again';
        setTimeout(() => { del.dataset.arm = ''; del.textContent = 'Delete'; }, 3000);
        return;
      }
      const all = await getJobs();
      await save({ jobs: all.filter((x) => x.id !== id) });
    };
    const fu = card.querySelector('[data-follow]');
    if (fu) fu.onclick = () => busy(fu, 'Writing...', async () => {
      const all = await getJobs();
      const j = all.find((x) => x.id === id);
      const p = (await store('profile')) || {};
      const out = card.querySelector('[data-draft]');
      try {
        const r = await llm(
          'Return ONLY JSON {"subject":"","message":""}. Write a short, polite follow-up email (under 90 words) from a job applicant to a hiring team, asking for an update on their application. First person. Do not invent facts. Sign off with the given name.',
          JSON.stringify({ name: [p.firstName, p.lastName].filter(Boolean).join(' '), job_title: j.title, company: j.company, applied: ago(j.applied) }));
        const text = `Subject: ${r.subject || 'Following up on my application'}\n\n${r.message || ''}`;
        out.innerHTML = `<div class="draft"><b>Your draft</b><textarea>${esc(text)}</textarea><button class="btn small primary">Copy</button></div>`;
        out.querySelector('button').onclick = () => copyText(out.querySelector('textarea').value);
      } catch (e) { out.innerHTML = box('bad', esc(e.message)); }
    });
  });
}

export async function renderTracker() {
  const jobs = await getJobs();
  const count = (s) => jobs.filter((j) => j.status === s).length;
  const applied = jobs.filter((j) => j.status !== 'Saved').length;
  const good = count('Interview') + count('Offer');
  $('trackerBody').innerHTML = `
    <div class="card">
      <h2 style="font-size:16px">Your applications</h2>
      <div class="tiles four">
        ${['Saved', 'Applied', 'Interview', 'Offer'].map((s) => `<div class="tile"><b class="s-${s}">${count(s)}</b><small>${s}</small></div>`).join('')}
      </div>
      ${applied >= 3 ? `<p class="muted" style="margin-top:10px">${Math.round((good / applied) * 100)}% of your applications led to an interview or offer so far.</p>` : ''}
      <div class="chips" style="margin-top:12px">
        ${['All', ...STATUSES].map((s) => `<button class="chip ${s === filter ? 'safe sel' : 'plain'}" data-f="${s}">${s}${s === 'All' ? ` ${jobs.length}` : ` ${count(s)}`}</button>`).join('')}
      </div>
      <input type="text" class="search" id="tjSearch" placeholder="Search jobs or companies" value="${esc(query)}">
      ${jobs.length ? '<button id="tjExport" class="btn small">Download as spreadsheet (CSV)</button>' : ''}
    </div>
    <div id="tjList"></div>`;
  $('trackerBody').querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => { filter = b.dataset.f; renderTracker(); }; });
  $('tjSearch').oninput = (e) => { query = e.target.value; paintList(); };
  const ex = $('tjExport');
  if (ex) ex.onclick = () => {
    const url = URL.createObjectURL(new Blob([csv(jobs)], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'job-applications.csv';
    a.click();
    toast('Downloaded');
  };
  await paintList();
  refreshBadge();
}
