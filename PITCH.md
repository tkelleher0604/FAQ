# Email FAQ assistant: proposal for a small pilot

## The problem

A few people in every company answer the same questions by email, week after week. The answers already exist in their Sent folder. Intranet pages and help portals don't stop those emails, because people write to the person they know.

## The idea

Meet people where they already ask. The person who gets the questions (the owner) builds a small library of their own approved answers as a side effect of replying. An assistant then answers new questions by email from that library, and quotes the earlier answers it used so the asker can see where the answer came from.

## How it works

1. **Collect.** While replying, the owner clicks **Add to FAQ** in Outlook. The question and reply are saved as a pair, with names and contact details redacted.
2. **Approve.** The owner approves, edits or rejects each pair. Only approved pairs are ever used.
3. **Answer.** New questions go to a FAQ mailbox. The assistant drafts a reply from matching approved answers, with citations. If nothing fits, the email goes to the owner untouched.

## How it differs from what exists

- **No new place to go.** Askers email as they do today.
- **No content to write.** The library comes from replies the owner was sending anyway.
- **Answers people can check.** Every reply quotes the approved answers it relied on.

## Why it is low risk

- Nothing is saved without the owner's approval, and entries are redacted first.
- **Shadow mode** first: the assistant drafts, the owner sends. No automatic email until the owner chooses.
- Narrow access: the add-in reads only the email the owner has open; the service reads only one dedicated mailbox, never anyone's inbox.
- The model can run in our own Microsoft cloud tenant (Azure OpenAI). It sees only the question and a few approved, redacted answers, and it cannot send anything.

## The demo

A two-minute demo runs on a laptop: a pretend inbox with made-up emails, in front of the real redaction, library and drafting. No company systems or data are involved.

## The pilot

One volunteer who answers a lot of repeat questions. Four weeks.

- **Week 1.** Install the add-in. The volunteer adds answers as they reply, aiming for 20 to 30 approved pairs. No mailbox access needed.
- **Weeks 2 to 4.** Shadow mode. The volunteer tests real questions (pasted into the add-in at first, then through the FAQ mailbox once approved). Every draft is reviewed by the volunteer. Nothing goes out automatically.

## What IT needs to approve

1. One Outlook add-in for one person.
2. A model endpoint: an Azure OpenAI deployment in our tenant, or an Anthropic API account.
3. A place to run a small service (an internal server or small cloud app).
4. For weeks 2 to 4 only: one shared mailbox and an app registration limited to that mailbox.

## What it costs

- **Model use:** on the order of a cent or two per question at current prices for mid-size models; under ten dollars a month for someone answering a hundred questions a week. To be confirmed against current pricing.
- **Hosting:** a small service with no database.
- **People:** the volunteer's time approving and reviewing; a developer to finish the mailbox connection and deploy. The rest is already scaffolded.

## What success looks like

- At least half of drafts are good to send with no or light edits.
- No personal details found in approved entries.
- The volunteer spends less time on repeat questions and wants to keep it.

At the end we decide: stop, stay in shadow mode, or allow automatic replies for a few well-covered topics.
