# Specification (rough)

This describes what the tool does and the rules it keeps. It is a working spec for a first version, not a finished design. How the parts fit together is in [architecture.md](architecture.md).

## 1. Purpose

Some people at a company answer the same questions by email again and again. The answers already exist in their Sent folder. This tool lets any such person (the **owner**) turn their own replies into an approved FAQ library, and then have an assistant answer new questions from that library by email, quoting the approved answers it used.

## 2. How it differs from existing self-service tools

Most companies already have self-service options: intranet FAQ pages, wikis, help-desk portals, chatbots, and AI assistants that search company documents. They share one weakness: the person asking has to go somewhere new. Many people keep emailing the person they always email.

| | Existing self-service tools | This tool |
|---|---|---|
| Where the asker goes | A portal, page or chatbot | Nowhere new. They email as usual. |
| Where answers come from | Policy documents, articles written for the purpose | The owner's own past replies, approved by the owner |
| Who maintains it | Someone writing and updating articles | Nobody separately. The library grows as a side effect of answering email. |
| What the asker sees | An answer, often without a clear source | A short answer plus the approved earlier answers it relied on, quoted in the email |
| When it doesn't know | Often guesses or gives a generic answer | Passes the email to the owner and says nothing |

It also differs from assistants that draft replies for you from your whole mailbox: this one answers only from a small set of answers the owner has approved, and it never needs access to the owner's inbox.

## 3. People

- **Owner.** The person whose questions and answers make up the library. Any employee can be an owner for their own questions. Each owner has their own library.
- **Asker.** Anyone who emails the owner a question.

## 4. Rules

These hold in every version.

1. Every library entry is a question paired with the owner's answer. A question is never saved on its own.
2. Nothing enters the library without the owner's approval.
3. Entries are redacted before the owner sees them for approval. The owner approves the redacted text, which is what gets quoted later.
4. The assistant answers only from approved entries. If none fits, it forwards the email to the owner and sends nothing to the asker.
5. Every assistant reply says it is from the owner's FAQ assistant and quotes the entries it used.
6. Each owner starts in **shadow mode**: the assistant drafts, the owner reviews and sends. Automatic replies are a switch the owner turns on later, and can turn off.
7. The assistant reads only a dedicated FAQ mailbox. It never reads the owner's own inbox.
8. The owner can remove any entry at any time. It is not cited again.

## 5. Flows

### 5.1 Add to FAQ while replying

1. The owner writes a reply as usual.
2. Before or after sending, they click **Add to FAQ** on the Outlook ribbon.
3. A side panel opens with two boxes filled in: the question (the email being answered) and the answer (the owner's reply). The owner trims them to the useful part.
4. The owner checks the redacted version and adds it to their queue.

Later version: a prompt at Send ("Add this to your FAQ?") using Outlook's on-send feature, so the owner doesn't have to remember the button.

### 5.2 Going through earlier replies

The owner opens a reply in Sent Items and uses the same **Add to FAQ** button. Later version: the panel lists the owner's recent sent replies so they can go through them in one sitting.

### 5.3 Approving

The panel's **Queue** tab lists suggested entries. For each, the owner approves (optionally after editing), or rejects. Approved entries go into the library. The **Library** list shows what is live and lets the owner remove entries.

### 5.4 Answering

1. A question reaches the FAQ mailbox, either because the asker wrote to it directly, or because an Outlook rule on the owner's mailbox forwards certain emails there (for example, emails with "question" in the subject, or from a distribution list).
2. The assistant searches the owner's approved entries for ones that match.
3. If any match, a language model writes a short answer using only those entries, citing them by number.
4. In shadow mode the draft goes to the owner to review and send. In automatic mode it is sent to the asker, copying the owner.
5. If nothing matches, or the model says the entries don't answer the question, the email goes to the owner as usual.

Before the FAQ mailbox is set up, the panel's **Try a question** tab does step 2 and 3 for a pasted question, so the owner can test the library with no mailbox access at all.

## 6. What a reply looks like

```
Subject: RE: Taxi home after a late night

Hi,

Yes. If you are working past 9 pm, a taxi home is covered. Add the receipt
to your normal expense report and note that it was a late night [1].

Sources (earlier answers approved by [Owner]):
[1] Q: Can I get a car home if I stay late?
    A: Yes, if you're working past 9 pm a taxi or car service home is
       covered. Put the receipt in your regular expense report and note
       that it was a late night.

This reply was written by [Owner]'s FAQ assistant from answers [Owner] has
approved. If it doesn't answer your question, reply and it will go to [Owner].
```

## 7. Redaction

Redaction runs before the owner approves an entry. It removes email addresses, phone numbers, long account-style numbers, greetings and sign-offs, and any words on the owner's own always-redact list (for example client or colleague names). It is a safety net, not a guarantee: the owner's approval is the real check.

## 8. Language model

The model is behind one small interface, so the provider is a setting. Likely choices for the real tool are Azure OpenAI (runs in the company's own Microsoft cloud tenant) or the Anthropic API. For a demo, the same interface can run through the presenter's own signed-in Claude Code, so a demo needs no API key and touches no company system. The model receives only the incoming question and the few approved, redacted entries that matched. It has no tools and cannot send email; it only returns text.

## 9. Not in the first version

- Answering from documents, policies or anything other than approved entries
- Teams or chat channels
- Several owners sharing one library
- Analytics beyond simple counts

## 10. Open questions

- Which model provider IT prefers.
- Whether the FAQ mailbox is one shared mailbox per owner or one for the company with per-owner routing.
- How long approved entries stay live before the owner is asked to re-confirm them.
