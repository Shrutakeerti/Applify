import { $, store, busy } from './util.js';
import { initAI, initAddResume, renderProfile, renderResumes, renderBank, updateSetup } from './setup.js';
import { analyze, fill, renderTrackSelect, refreshTailoredRow } from './apply.js';
import { renderTracker, refreshBadge } from './tracker.js';

function showTab(name) {
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
  for (const t of ['apply', 'tracker', 'setup']) $('tab-' + t).hidden = t !== name;
  if (name === 'tracker') renderTracker();
}

async function init() {
  document.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));
  $('goSetup').onclick = () => showTab('setup');
  $('analyze').onclick = () => busy($('analyze'), 'Reading the job...', analyze);
  $('fill').onclick = () => busy($('fill'), 'Filling...', fill);

  chrome.storage.onChanged.addListener((c) => {
    if (c.bank) renderBank();
    if (c.ai || c.groq || c.tprofiles || c.profile) updateSetup();
    if (c.tprofiles) renderTrackSelect();
    if (c.jobs) { refreshBadge(); if (!$('tab-tracker').hidden) renderTracker(); }
  });

  await initAI();
  initAddResume();
  await renderProfile();
  await renderResumes();
  await renderTrackSelect();
  await renderBank();
  await refreshTailoredRow();
  await refreshBadge();
  const ready = await updateSetup();
  showTab(ready ? 'apply' : 'setup');
}

init();
