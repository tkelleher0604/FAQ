# Architecture

Three parts: an Outlook add-in, a small service, and a language model provider. A shared FAQ mailbox is added once the owner moves past testing.

```
  Owner's Outlook                     FAQ service                    Model provider
 +------------------+   approve   +---------------------+   prompt  +----------------+
 | Add-in panel     | ----------> | Redaction           | --------> | Azure OpenAI   |
 |  Add to FAQ      | <---------- | Library (approved)  | <-------- | or Anthropic   |
 |  Queue / Library |    drafts   | Search              |    text   +----------------+
 |  Try a question  |             | Reply drafting      |
 +------------------+             +---------------------+
                                     ^              |
                         questions   |              |  drafts (shadow mode)
                                     |              v  or replies (automatic)
                                  +---------------------+
                                  | FAQ mailbox         |
                                  +---------------------+
```

## Parts

**Outlook add-in** (`addin/`). A standard Office add-in: a manifest file and a web page shown in Outlook's side panel. It adds an **Add to FAQ** button when reading or writing an email. It reads only the email that is open, and only when the owner clicks. Works in classic and new Outlook on Windows, and Outlook on the web.

**FAQ service** (`backend/`). A small web service with no database: the library is one file per owner. It does four things:

- *Redaction*: strips contact details, numbers and listed names from suggested entries.
- *Library*: stores entries with a status (suggested, approved, rejected, removed).
- *Search*: finds approved entries that match a question. The first version matches on words, which is enough for a library of a few hundred entries. Meaning-based (embedding) search can replace it behind the same function, still without a separate database.
- *Reply drafting*: sends the question and matching entries to the model, checks the answer cites them, and adds the sources and the assistant label.

**Model provider.** Called over HTTPS with an API key. The provider is a setting (`backend/llm.js`). For the web demo only (`demo/`), a `claude-code` setting runs the model through the presenter's own signed-in Claude Code with every tool turned off (`backend/claude.js`).

**FAQ mailbox** (not built yet). A shared mailbox the service reads and sends from through Microsoft Graph. The app registration is limited to that one mailbox by an Exchange application access policy, so the service cannot open anyone's personal mail.

## Data

| Data | Where it lives | Who sees it |
|---|---|---|
| Suggested and approved entries (redacted) | Service's library file | Owner; quoted to askers once approved |
| Incoming question | FAQ mailbox; sent to model for drafting | Service, model provider, owner |
| Owner's inbox | Not accessed | Nobody |

## Setup steps

1. **Add-in.** For one person, sideload the manifest in Outlook. For more people, an admin deploys it from the Microsoft 365 admin center.
2. **Service.** Runs anywhere the add-in can reach over HTTPS: a laptop for a test, an internal server, or a small cloud app service. Needs Node.js only.
3. **Model.** An Azure OpenAI deployment in the company tenant, or an Anthropic API key. Key is read from an environment variable.
4. **Mailbox** (after testing). One shared mailbox, one app registration with mail read and send permission, one application access policy scoping it to that mailbox.

Steps 1 to 3 are enough to collect, approve and test answers. Step 4 is only needed to answer real incoming email.
