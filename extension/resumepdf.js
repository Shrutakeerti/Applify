// Builds a clean, single-column, ATS-friendly resume PDF from a structured profile.
// jsPDF is passed in so this runs in the browser (window.jspdf.jsPDF) and in Node tests.
export function buildPdf(jsPDF, d) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 44;
  let y = M;

  const clean = (s) =>
    String(s ?? '')
      .replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...')
      .replace(/[\u2022\u25CF\u25AA\u25E6]/g, '').replace(/\u00a0/g, ' ')
      .replace(/[^\x20-\x7E\u00A1-\u00FF]/g, '').replace(/\s+/g, ' ').trim();

  const ensure = (h) => { if (y + h > H - M) { doc.addPage(); y = M; } };

  function para(str, { size = 10, bold = false, italic = false, indent = 0, gap = 2 } = {}) {
    const s = clean(str);
    if (!s) return;
    doc.setFont('helvetica', bold ? 'bold' : italic ? 'italic' : 'normal');
    doc.setFontSize(size);
    for (const line of doc.splitTextToSize(s, W - 2 * M - indent)) {
      ensure(size * 1.3);
      y += size;
      doc.text(line, M + indent, y - size * 0.15);
      y += size * 0.3;
    }
    y += gap;
  }

  function bullet(str) {
    const s = clean(str);
    if (!s) return;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const lines = doc.splitTextToSize(s, W - 2 * M - 14);
    lines.forEach((line, i) => {
      ensure(13);
      y += 10;
      if (i === 0) doc.circle(M + 4, y - 3.2, 1.1, 'F');
      doc.text(line, M + 14, y - 1.5);
      y += 3;
    });
    y += 1;
  }

  function section(title) {
    y += 8;
    ensure(30);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    y += 11;
    doc.text(title.toUpperCase(), M, y);
    y += 3;
    doc.setLineWidth(0.6);
    doc.line(M, y, W - M, y);
    y += 5;
  }

  function titleRow(left, right) {
    ensure(15);
    y += 11;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(clean(left), M, y - 1);
    if (clean(right)) {
      doc.setFont('helvetica', 'normal');
      doc.text(clean(right), W - M, y - 1, { align: 'right' });
    }
    y += 4;
  }

  // Header
  const c = d.contact || {};
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  y += 20;
  doc.text(clean(d.name) || 'Your Name', M, y);
  y += 6;
  const contactLine = [c.location, c.phone, c.email, c.linkedin, c.github, c.portfolio].map(clean).filter(Boolean).join(' | ');
  para(contactLine, { size: 9, gap: 1 });
  if (d.headline) para(d.headline, { size: 10.5, bold: true, gap: 2 });

  if ((d.skills || []).length) {
    section('Skills');
    para(d.skills.join(', '), { size: 10 });
  }

  if ((d.experience || []).length) {
    section('Experience');
    for (const e of d.experience) {
      titleRow([e.title, e.company].filter(Boolean).join(' - '), [e.start, e.end].filter(Boolean).join(' - '));
      (e.bullets || []).forEach(bullet);
      y += 3;
    }
  }

  if ((d.projects || []).length) {
    section('Projects');
    for (const p of d.projects) {
      titleRow(p.name, '');
      if ((p.tech || []).length) para('Tech: ' + p.tech.join(', '), { size: 9, italic: true, gap: 1 });
      if (p.description) bullet(p.description);
      y += 3;
    }
  }

  if ((d.highlights || []).length) {
    section('Additional Highlights');
    d.highlights.forEach(bullet);
  }

  if ((d.education || []).length) {
    section('Education');
    d.education.forEach((e) => para(e, { size: 10, gap: 1 }));
  }

  if ((d.certifications || []).length) {
    section('Certifications');
    d.certifications.forEach((e) => para(e, { size: 10, gap: 1 }));
  }

  return doc;
}

// Plain, professional cover letter PDF.
export function buildLetterPdf(jsPDF, name, text) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 60;
  let y = M;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  const clean = (s) => String(s ?? '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/[^\x09\x0A\x20-\x7E\u00A1-\u00FF]/g, '');
  for (const para of clean(text).split(/\n/)) {
    const lines = para.trim() ? doc.splitTextToSize(para, W - 2 * M) : [''];
    for (const line of lines) {
      if (y + 16 > H - M) { doc.addPage(); y = M; }
      doc.text(line, M, y);
      y += 16;
    }
  }
  return doc;
}
