# QBank user guide

QBank turns your own books and question PDFs into a private question bank, on your own computer.
There is no account, server or subscription of ours. AI is optional: if you want it, it is your own
subscription.

> **Opened QBank from a link someone sent you?** Then it runs on a server that person looks after,
> not on your computer. Install nothing: sign up from the link, then read section 12.

## 1. Install and run

This section is for running QBank on your own computer. On a server you install nothing (section
12).

**Easiest, on Windows, macOS and Linux: Docker.** Install [Docker Desktop](https://www.docker.com/products/docker-desktop/) once, then in the QBank folder:

```bash
docker compose up -d        # the first time it builds QBank (about 10 minutes)
```

Open **http://localhost:3000**. Your data is in Docker's `qbank-data` volume and stays across updates (`git pull`, then `docker compose up -d --build`). Only this computer can reach it. If it ever asks for a code, `docker compose logs qbank` shows a ready link.

**Or without Docker:**

```bash
bash scripts/install.sh     # once: tools, packages, the build and a `qbank` command
qbank                       # starts QBank and opens it in your browser
```

- **macOS and Linux:** the command above. On macOS it installs Node itself with Homebrew.
- **Windows:** run `wsl --install` once in PowerShell, then `wsl bash scripts/install.sh` and
  `wsl qbank`.
- `bash scripts/install.sh --check` lists what is missing and changes nothing.
- **Your data** stays in `.data/app/` inside the QBank folder. Nothing leaves your computer except
  what an AI task sends to your provider.

## 2. On your phone

1. Start QBank with `qbank --lan`, with the phone on the same Wi-Fi.
2. Open **Settings → Your other devices** and scan the QR code with the phone's camera.
3. In the phone's browser, choose **"Add to Home Screen"** to open QBank like an app.

**Lost a phone?** Press **"Sign out every other device"** in Settings. Every other device is signed
out, the old link stops working, and a new link is made.

## 3. Make a bank and import a book

1. In the **Library**, press **New bank**, name it and press **Create bank**. Then open
   **Imports** and pick the bank there (a new one can be named on the spot too).
2. Choose one or more PDFs or photos of pages, and confirm you have the right to use them.
3. **Leave out pages that identify a patient.**
4. Optional: choose your AI and **how thorough** it is (high, balanced, economy, or custom, where
   you pick each role's model).
   - **Organizing (always, with an AI):** it finds and splits the questions, links answers and
     explanations printed on other pages (such as an answer key at the end), rebuilds a scanned
     question from its printed options, and **changes no word**.
   - **Improve questions with AI:** choose any of:
     - **Complete the options** to 3, 4 or 5 with plausible wrong ones.
     - **Check and verify the answers:** two models answer each question on their own, a stronger
       one settles disagreements. An answer that only AI gave, or that differs from the file's,
       waits for you to accept it; the file's answer stays shown as "The file said: …".
     - **Polish the wording:** spelling, grammar and clarity; every number and negation stays,
       and a rewrite that changes the answer is undone.
     - **Topic review for incomplete questions:** a short review from authoritative sources found
       on the web, with links checked before they are shown.
     - **Explain every option**, **note outdated answers** (a separate note; the book's answer is
       not changed), **suggest chapter, topic and difficulty**, and **find questions that ask the
       same thing**.
   - Each question shows badges for what the AI changed; the original stays in its history.
   - Tick **"Let my AI read whole pages"** for scans and complex layouts.
5. Press **Start import**. The import report says honestly what was read, what waits for your
   review, and what could not be read.

**Without AI**, QBank reads text pages and scans (OCR in Arabic and English), and finds printed
answers, pen marks, figures and tables. Anything it cannot decide waits for your review; nothing is
ever guessed.

## 4. Review

**Imports → Quality center → Held** lists the questions that wait for you, filtered by reason: no
answer, garbled text, an unsure picture, and so on. Select several to approve the safe ones, defer
them or exclude them; deferred ones can be shown again.

In the editor:

- **Question and options:** edit the question text, the options and the right answer.
- **Explanation:** "Explanation (as in the book)" is what the book printed.
- **"Newer information":** shown apart from the book's answer, and never changes it.
- **Place and difficulty:** choose the chapter, topic and tags, and a difficulty from 1 to 5. If
  you leave the difficulty unset, your results estimate it after 5 attempts.
- **Fix suggestion:** your AI suggests a fix, shown as a diff that you accept or reject.

Settle each reason to make the question ready to study.

**Duplicates**, in the same place, are shown side by side, and you decide: keep both, or exclude one.

**Check again with AI:** in the bank's file list, each file has a button that checks its saved
questions again with the same choices, even after the original was deleted. Answers you set
yourself never change.

**Topic cards:** from the bank page → "Topic cards": questions that cannot be answered as
printed; read each, then show its topic review. The review also shows in a study solution and on
the question page.

## 5. Study

- **Tutor:** answer and see at once whether you were right (with a symbol and words, not colour
  alone), the right answer and the book's explanation. You can also ask your AI for a separate
  explanation.
- **Exam:** nothing is shown before you submit. The timing is stated before you start, and the
  server ends the time. You get a question map, and can flag questions to come back to.
- **Smart Mix and today's plan:** a mix of new, weak and due questions, with the reason for each
  one.
- **Report a problem** while studying: the report waits in review and changes nothing.
- **Highlight and strike out:** select text to highlight it in one of four colours; tap a highlight
  to recolour or erase it. Strike out options you rule out. Both are saved with your account.
- **Preferences:** in **Settings → study preferences**, choose the default number of questions and
  when the source's explanation shows.

## 6. Your progress

- **Insights:** score and accuracy, each figure shown with what it is out of. Also your trend,
  session history and a suggested next session.
- **Library → Questions:** search question text, options and notes, and filter by book, year,
  classification, marks and your past answers.
- **Results report:** an HTML file you download for yourself.

## 7. Sharing

Every way questions leave your bank is a "share"; the bank itself stays private. From the bank
page → **Share…**, or **Links** for the ones you made:

- **Start from a preset:** **formal exam** (a link with an access code, one timed attempt, only the
  score after submitting), **open practice** (the answer and explanation after each question),
  **daily WhatsApp/Telegram question**, or **API/MCP** for an agent with a key. Then change what you
  want: chapters and number of questions, who gets in, start and end, attempts and duration, what
  is shown and when, and whether results keep names and for how many days.
- **The card:** before publishing you see a plain-language card of what you chose, and a warning if
  some of these questions already went out in another share. People who open the link see the same
  card before they start.
- **The link** is shown once. Whoever opens it needs no account: they read the card, type their
  name (and the access code if you set one) and take the exam on the same exam page. Exam and
  practice links work only on QBank hosted on a server, not on the local copy on your computer.
- **Results are yours alone:** every attempt and how each question fared. They never change your
  own study, mastery or analytics.
- **Controls:** pause or resume, end, renew the link or key (the old one stops at once), archive or
  delete. Changed settings apply to new attempts only, and each share keeps a record of what
  happened.
- **Exam questions are reserved:** they do not go out through agent shares while the exam is not
  archived, unless you turn the reservation off.

Connecting an agent step by step: `docs/CHANNELS.md`.

## 8. Look and feel

**Settings** has three appearances: **Clinic**, **Calm** and **Warm**.

The look changes at once and is saved for you. Every appearance works in light and dark, and in
Arabic and English.

## 9. AI (optional)

**Settings → AI providers:**

- **Codex:** "Sign in with ChatGPT" with a one-time code, or with an OpenAI API key.
- **Claude:** "Sign in with Claude": approve on the page, then paste the code back.
- Sign-in works from any device, stays signed in and renews on its own.
- Each task lets you choose the provider and model, and QBank remembers your choice for each task.
- **Test** next to each model sends one tiny real request and says whether it works.
- **Your sign-ins are yours.** On a shared QBank server every account has its own AI connection, in its own folder: nobody else sees or uses it, and deleting your account deletes it. There, installing and updating the provider tools is the server's job, not yours.
- Provider tools (Claude Code and Codex) **update themselves**, so new models appear without a
  step from you.

## 10. Backups and restore

- **Daily automatic backups** of everything: QBank keeps the 7 newest, plus one from each of the 4
  weeks before them.
- **"Back up now"** whenever you want.
- **"Restore…"** shows what comes back against what is here now, and backs up today's state first.
- **A copy off this computer:** type the path of a folder your cloud app syncs (Google Drive,
  iCloud, OneDrive), and every backup is copied there.
- **First time?** In the empty library press **Make the sample bank**: ten questions with answers and explanations, ready to study in seconds, with no file and no AI.
- **Send feedback** (Help): say what you tried and what happened; a GitHub issue opens filled in for you to send. No text of your questions or files goes into it.
- **Shares:** to give questions from a bank to an agent or to people by a link, see "Sharing" above.
- **Export a bank** to a ZIP file, and restore it as a new bank. The file holds no keys or sign-ins; it keeps the AI's work (study notes, change badges, "the file says", difficulty).
- **Deleting a bank, or all your data,** shows what goes before anything happens.

## 11. When something goes wrong

- **"System health"** in Settings shows the AI service, disk space, the last backup and the last
  failed import. The home page shows a notice only when something needs your attention.
- **The log** is at `.data/app/logs/qbank.log`. It holds no questions or notes.
- **"Report a problem"** in Help builds a report with no content in it, which you read and then
  copy.
- **On a server:** the log and system health are with the server operator. Send them feedback from
  Help (section 12).

## 12. On a server someone else runs

- **Signing in:** on a server set up for Google, press "Continue with Google" and pick your Google
  account. There is no password to make or forget, and QBank never sees your Google password: it
  gets only your e-mail and name. Had you signed up with your e-mail before, sign in with the
  Google account of the same e-mail and you find all your banks.
- **Who runs it:** their name is in "Where is my data?" in Help. Your banks are on their server, and
  only they have technical access to the server. Inside the app nobody else sees your banks, not even
  the operator: their screen holds feedback, the import queue and the server's backups only. You
  can export or delete everything from Settings.
- **Your data and backups:** the server is backed up every day by itself; it keeps the 7 newest
  daily copies and 4 weekly ones and deletes older ones, so something you delete stays in the
  backups a few weeks at most. The Terms and Privacy pages say the same.
- **Feedback:** "Send feedback" in Help reaches the operator inside QBank, with its kind in your
  language. No text of your questions goes with it unless you type it.
- **A server without Google sign-in:** you sign in with your e-mail and a password. Forgot it? Tap
  "Forgot password" and enter your e-mail. No e-mail arrives: your request reaches the operator,
  who sends you the reset link by WhatsApp or a message. The link works once, for one hour.
- **Imports wait their turn:** the server imports files for several people. If your file waits, you
  see its place ("two files before yours"), and it starts by itself. Someone else's big book never
  holds your file back: every account gets its turn.
- **Not on a server:** the pairing code, "Your other devices" and backups in Settings belong to the
  local install. On a server you open QBank from any device with your account, and backups are the
  server's job.
