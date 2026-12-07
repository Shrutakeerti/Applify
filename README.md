<h3 align="center">See it in action</h3>

https://github.com/user-attachments/assets/44c2e760-0298-4fde-994b-b906791379d5

<p align="center"><sub>Demo with sample data. Applify also has a dark mode that follows your browser.</sub></p>

<h1 align="center">Applify</h1>

<p align="center">
  <b>Apply for jobs faster, in any field, with the right resume every time.</b><br>
  A Chrome extension that matches jobs to your resumes, shows what's missing, fills the application, drafts the writing, and tracks everything.
</p>

<p align="center">
  <a href="https://github.com/Shrutakeerti/Applify/actions/workflows/test.yml"><img src="https://github.com/Shrutakeerti/Applify/actions/workflows/test.yml/badge.svg" alt="tests"></a>
  <img src="https://img.shields.io/badge/license-MIT-8b5cf6" alt="MIT license">
  <img src="https://img.shields.io/badge/Chrome-Manifest%20V3-ec4899" alt="Manifest V3">
  <img src="https://img.shields.io/badge/data-stays%20in%20your%20browser-16a34a" alt="Data stays in your browser">
</p>

<p align="center">
  <a href="#-install">Install</a> ·
  <a href="#-how-it-works">How it works</a> ·
  <a href="#-features">Features</a> ·
  <a href="#-privacy-and-security">Privacy</a> ·
  <a href="#-faq">FAQ</a> ·
  <a href="#-development">Development</a>
</p>

<p align="center">
  <img src="docs/apply.png" width="270" alt="Check a job: match score, best resume and missing keywords">
  &nbsp;
  <img src="docs/tracker.png" width="270" alt="Application tracker with statuses and follow-up reminders">
  &nbsp;
  <img src="docs/setup.png" width="270" alt="Setup: add any number of named resumes">
</p>
<p align="center"><sub>Sample data. Applify also has a dark mode that follows your browser.</sub></p>

---

## Why Applify?

Job hunting means filling the same forms again and again, rewriting the same resume for each role, and losing track of where you applied. Applify takes care of the repetitive parts so you can spend your time on the parts that need *you*.

- You keep **full control**. Applify **never submits** an application. You read everything and press Submit yourself.
- It works for **any profession**: marketing, nursing, teaching, finance, engineering, design and more.
- It is **private by design**. There is no Applify server. Your data stays in your browser.

## ✨ Features

| | |
|---|---|
| 📄 **Any resume, any name** | Add as many resumes as you like and call them anything ("Marketing", "Nursing", "Accounting"). Each PDF is read into a profile you can check and fix. |
| 🎯 **Best-resume matching** | On a job page, Applify scores each of your resumes against the job and picks the best one, with a short reason. |
| 🔍 **Keyword gaps** | See the skills you already have but didn't show, and the requirements you don't have yet. |
| 🧵 **Honest tailoring** | Tap a keyword to add it to a tailored PDF. For anything not in your profile, Applify makes you confirm it's true and describe real experience first. Nothing is made up. |
| ⚡ **Smart autofill** | Fills names, contact details, links, work authorisation and more, including custom dropdowns, and uploads the right resume. Questions it isn't sure about are highlighted for you. |
| 🧠 **Learns from you** | Answer a highlighted question once and Applify remembers it. Essay answers are never reused automatically. |
| ✍️ **Drafts** | Cover letters, answers to "Why do you want to join us?", follow-up emails and interview prep, written only from facts in your resume. |
| 📋 **Application tracker** | Saved, Applied, Interview, Offer, Rejected. Notes, search, duplicate warnings, follow-up nudges after 7 days, and CSV export. |
| 🔌 **Bring your own AI** | Works with Groq, Google Gemini, OpenAI, OpenRouter or any OpenAI-compatible service. |

## 🔄 How it works

```mermaid
flowchart LR
  A[Add your resumes] --> B[Open a job page]
  B --> C[Check this job]
  C --> D[Best resume and match score]
  D --> E[Tap missing keywords]
  E --> F[Tailored PDF]
  F --> G[Fill the application]
  G --> H[You review and submit]
  H --> I[Log it in the tracker]
```

## 🚀 Install

Applify isn't on the Chrome Web Store yet, so you load it yourself. It takes about two minutes.

1. **Get the code.** Click **Code → Download ZIP** and unzip it, or run:
   ```bash
   git clone https://github.com/Shrutakeerti/Applify.git
   ```
2. Open `chrome://extensions` in Chrome and switch on **Developer mode** (top right).
3. Click **Load unpacked** and choose the **`extension`** folder (the one containing `manifest.json`).
4. Click the puzzle-piece icon in the toolbar and **pin Applify**. Click it to open the side panel.

> Use a normal website tab. Chrome doesn't allow extensions to open on its own `chrome://` pages.

## 🧭 Set up (once)

**1. Connect an AI service.** Applify uses an AI service to read your resumes and jobs. Pick one in *Setup → Connect the AI*, paste your key and a model name, then press **Save and test**.

| Service | Get a key | Model names |
|---|---|---|
| **Groq** (has a free plan, easiest start) | [console.groq.com/keys](https://console.groq.com/keys) | [list](https://console.groq.com/docs/models) |
| Google Gemini | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) | [list](https://ai.google.dev/gemini-api/docs/models) |
| OpenAI | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) | [list](https://platform.openai.com/docs/models) |
| OpenRouter | [openrouter.ai/keys](https://openrouter.ai/keys) | [list](https://openrouter.ai/models) |
| Anything else | Choose *Other* and enter its address | Any OpenAI-compatible service |

**2. Add your resumes.** Tap **＋ Add a resume**, name it, and choose a PDF. Open **Check what I read** to fix any skill that was read wrongly. Use text-based PDFs; scanned images can't be read.

**3. Check your details.** Most are filled from your resume. Add things like notice period, salary and work authorisation once, and every form gets them.

## 🧑‍💻 Using it on a job

1. **Check this job.** Open any job page and tap the button. You get a match score, the best resume, and keyword suggestions.
2. **Tailor (optional).** Tap the keywords that are truly yours, then **Create tailored PDF**.
3. **Cover letter or interview prep (optional).** One tap each from the same screen.
4. **Fill this application.** Applify fills what it knows, uploads the resume, and highlights the rest in orange. For essay questions, tap **Draft an answer**, edit it, then **Put in the form**.
5. **Submit it yourself**, then tap **I applied** to log it in the tracker.

## 🔒 Privacy and security

Applify has **no server and no analytics**.

| What | Where it goes |
|---|---|
| Resumes, profile, learned answers, tracker, API key | Stored only in your browser (`chrome.storage.local`) |
| Your **email, phone number and links** | Removed on your device **before** any resume text is sent to the AI |
| Your name, skills, experience and the job text | Sent to the AI service **you** chose, only when you press a button |
| Anything else | Never leaves your browser |

Good to know:

- Your API key is stored in your browser profile without extra encryption, as most extensions do. Use a key with a spending limit and don't share your browser profile.
- **Why "all websites" permission?** Applify needs to read a job page and fill a form on whichever site you use, and it can't know the site in advance. It only acts when you press a button in the side panel.
- Resumes and job pages are treated as untrusted text, and the AI is told to ignore any instructions hidden inside them.

<details>
<summary>All permissions explained</summary>

| Permission | Why |
|---|---|
| `storage`, `unlimitedStorage` | Save your profile, resume PDFs, answers and tracker in the browser |
| `sidePanel` | Show the Applify panel |
| `scripting`, `activeTab` | Read the job page and fill the form when you press a button |
| `https://*/*`, `http://*/*` | Work on whichever job site you use |

</details>

## ❓ FAQ

**Does it submit applications for me?** No. It fills the form and stops. You review and submit.

**Is it free?** Applify is free and open source. The AI service you connect may have its own free plan or charges. Groq has a free plan to start.

**Does it work outside tech?** Yes. Nothing is specific to one field. You name your resumes yourself.

**Will it invent experience on my resume?** No. Parsing copies what's written, the tailoring only adds skills you confirm, and drafts are told to use only facts from your resume. Still, **always read drafts and parsed details before using them**. AI can make mistakes.

**Which sites does it work on?** Standard application forms work best. See the limitations below, and please [open an issue](https://github.com/Shrutakeerti/Applify/issues) with the site name when a form doesn't fill.

**Why is my tailored PDF plain?** It's rebuilt from your parsed profile in a clean, ATS-friendly single-column layout. It won't match your original design.

## ⚠️ Status and limitations

Applify is early software (v0.5).

- It has automated tests on simulated pages, but real-world coverage is still growing.
- Multi-step flows (such as Workday) and some custom widgets, including LinkedIn Easy Apply, aren't fully supported yet.
- Parsed resumes and AI drafts can contain mistakes.
- Some sites don't allow automation. **You're responsible for following the terms of the sites you use.**

## 🛠 Development

There's no build step. The extension is plain JavaScript modules.

```bash
git clone https://github.com/Shrutakeerti/Applify.git
cd Applify
npm install
npm test        # 14 tests: parsing, PDF generation and form filling (Node 22+)
```

Then load the `extension` folder as shown above. After changing code, press the reload icon on Applify in `chrome://extensions`.

```
extension/
├─ manifest.json      Chrome extension manifest (V3)
├─ sidepanel.html/css The side panel UI
├─ sidepanel.js       Entry point and tabs
├─ setup.js           AI connection, resumes, profile
├─ apply.js           Check a job, tailor, drafts, fill
├─ tracker.js         Application tracker
├─ content.js         Reads and fills forms in the page
├─ ai.js              Talks to any OpenAI-compatible service
├─ parsing.js         Local contact removal and output cleaning
├─ resumepdf.js       Builds resume and cover letter PDFs
└─ lib/               PDF.js and jsPDF (see THIRD_PARTY_NOTICES.md)
tests/                Node tests (parsing, PDFs, form filling)
```

```mermaid
flowchart TB
  subgraph Browser
    SP[Side panel] -->|runs on button press| CS[content.js on the job page]
    SP <--> ST[(chrome.storage.local)]
    CS <--> ST
  end
  SP -->|redacted resume text and job text| AI[Your chosen AI service]
```

## 🗺 Roadmap

- [ ] Multi-step forms (Workday and similar)
- [ ] Tests on more real application sites
- [ ] Firefox and Edge support
- [ ] Backup and restore of your data
- [ ] Chrome Web Store release

## 🤝 Contributing

Issues and pull requests are welcome. The most useful thing you can do is report a site where a form didn't fill correctly: include the site name and which question was missed (please don't share personal data). Run `npm test` before opening a pull request.

## 📄 License

[MIT](LICENSE). Third-party libraries are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md): [PDF.js](https://github.com/mozilla/pdf.js) and [jsPDF](https://github.com/parallax/jsPDF).
