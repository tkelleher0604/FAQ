# FAQ

An email FAQ assistant for Outlook. Anyone at a company can set it up for the questions they get by email. As they reply, they can save a question together with their answer to their own FAQ library; names and contact details are redacted, and nothing goes in until they approve it. When a new question arrives, the assistant searches the approved answers and drafts a reply that quotes the answers it used, so the person asking can see where the answer came from.

## How it works

1. **Collect.** While replying to an email, click **Add to FAQ** in Outlook. The add-in pairs the question you're answering with your reply. Trim it, check the redaction, and add it to your queue. You can do the same later from Sent Items.
2. **Approve.** In the add-in's Queue tab, approve, edit or reject each pair. Only approved pairs are used. Every entry is a question with its answer; a question is never saved alone.
3. **Answer.** Questions reach the assistant through a dedicated FAQ mailbox, or an Outlook rule that forwards some of your mail there. It drafts a reply from matching approved answers, with citations. If nothing fits, it doesn't guess: the email goes to you.
4. **Shadow mode first.** Drafts come to you to review and send. Nothing goes out automatically until you turn that on.

## What's here

- [PITCH.md](PITCH.md): one-page proposal for a small pilot.
- [docs/spec.md](docs/spec.md): what the tool does, its rules, and how it differs from existing self-service tools.
- [docs/architecture.md](docs/architecture.md): the parts, the data, and the setup steps.
- `demo/` and `Start Demo.cmd`: a web demo with a pretend inbox and made-up emails, in front of the real service.
- `addin/`: the Outlook add-in (manifest and side panel).
- `backend/`: the small service (redaction, library, search, reply drafting, model connection).

## Status

Early scaffold.

Working: the add-in panel (Add to FAQ, Queue, Library, Try a question), redaction, the approved library (a JSON file), word-based search, reply drafting with citations, the model settings (Anthropic API or Azure OpenAI for the real tool; your own Claude Code or an offline stub for the demo), and the web demo.

Not built yet: the FAQ mailbox connection (the Try a question tab stands in for it), meaning-based search, several owners on one service, central deployment.

## Try it

Needs Node.js 18 or later. Works on Windows.

1. **See the whole idea in a couple of minutes, without Outlook:** double-click `Start Demo.cmd` (or run `npm run demo`). A pretend inbox opens in its own Edge window, on this computer only, with made-up emails and a few approved answers. Draft FAQ replies with citations, see a question with no approved answer left alone, add an earlier reply from Sent to the FAQ, approve it in the queue, and watch that question become answerable. The model runs through your own Claude Code, installed and signed in, the way the Workbench does, so no API key or company system is involved. Without Claude Code, or with `npm run demo -- --offline`, a stub quotes the closest answer instead.
2. **Run the service:** run `npx office-addin-dev-certs install` once (Outlook needs HTTPS, and this installs a local certificate), then `npm start`. The service runs at `https://localhost:3000`.
3. **Load the add-in:** in Outlook, open Get Add-ins, then My add-ins, then Add a custom add-in from file, and pick `addin/manifest.xml`. If that option is missing, your organization has turned off sideloading and an admin needs to deploy it.
4. **Use a real model (optional):** copy `backend/config.example.json` to `backend/config.json`, set `provider` and `model`, and put the API key in the environment variable named there.
