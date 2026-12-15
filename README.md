<p align="center">
  <img
    width="64px"
    src="./logo.png"
    style="border: 1px solid #e5e7eb; border-radius: 0.5rem;"
  />

  <h1 align="center">Email Templates</h1>
</p>

For a lot of people, an email is the first — and sometimes only — impression they get of Datum. A waitlist confirmation, a welcome note, a heads-up that someone signed in from a new device: small moments, but they're often where trust is won or lost. This repo is where those emails live.

## Emails in this repo

Screenshots below are committed alongside each template change, so what you see is always what's actually in `main`.

<details>
<summary><strong>Platform Invitation</strong> — a Datum staff member inviting a specific customer contact to get platform access <em>(click to preview)</em></summary>
<img src="./screenshots/platform-invitation.png" width="480" />
</details>

<details>
<summary><strong>User Invitation</strong> — welcoming a new teammate into an organization on Datum <em>(click to preview)</em></summary>
<img src="./screenshots/user-invitation.png" width="480" />
</details>

<details>
<summary><strong>Organization Onboarding Invitation</strong> — asking a customer contact to sign in and finish setting up the organization we started for them <em>(click to preview)</em></summary>
<img src="./screenshots/organization-onboarding-invitation.png" width="480" />
</details>

<details>
<summary><strong>Organization Member Joined</strong> — letting organization owners know someone new joined, and where to review them <em>(click to preview)</em></summary>
<img src="./screenshots/organization-member-joined.png" width="480" />
</details>

<details>
<summary><strong>Organization Onboarding Completed</strong> — telling the salesperson on the deal that their customer's organization is set up and ready to go <em>(click to preview)</em></summary>
<img src="./screenshots/organization-onboarding-completed.png" width="480" />
</details>

<details>
<summary><strong>User Approved</strong> — the good news that someone's account cleared a security/risk review and access is granted <em>(click to preview)</em></summary>
<img src="./screenshots/user-approved.png" width="480" />
</details>

<details>
<summary><strong>User Rejected</strong> — a considerate no, when an application to Datum wasn't approved <em>(click to preview)</em></summary>
<img src="./screenshots/user-rejected.png" width="480" />
</details>

<details>
<summary><strong>User Welcome</strong> — the front-door greeting for a brand-new Datum user <em>(click to preview)</em></summary>
<img src="./screenshots/user-welcome.png" width="480" />
</details>

<details>
<summary><strong>Suspicious Sign-in</strong> — a quiet tap on the shoulder when we spot a sign-in from somewhere unfamiliar <em>(click to preview)</em></summary>
<img src="./screenshots/user-suspicious.png" width="480" />
</details>

<details>
<summary><strong>Passkey Added</strong> — a heads-up that a new passkey can now sign in to an account <em>(click to preview)</em></summary>
<img src="./screenshots/user-passkey-added.png" width="480" />
</details>

<details>
<summary><strong>Passkey Removed</strong> — a security tripwire for when a passkey is taken off an account, since that is how someone gets locked out <em>(click to preview)</em></summary>
<img src="./screenshots/user-passkey-removed.png" width="480" />
</details>

<details>
<summary><strong>Email Verification</strong> — the prove-you-own-this-inbox step that every new email signup starts with <em>(click to preview)</em></summary>
<img src="./screenshots/user-email-verification.png" width="480" />
</details>

<details>
<summary><strong>Password Reset</strong> — the recovery path for password accounts, with a security nudge when the request wasn't yours <em>(click to preview)</em></summary>
<img src="./screenshots/user-password-reset.png" width="480" />
</details>

<details>
<summary><strong>Project Suspension Deletion Warning</strong> — a heads-up that a suspended project is on the clock before it's deleted for good <em>(click to preview)</em></summary>
<img src="./screenshots/project-suspension-deletion-warning.png" width="480" />
</details>

<details>
<summary><strong>User Fraud Review</strong> — the support inbox's heads-up that a new user's fraud check held them for manual review <em>(click to preview)</em></summary>
<img src="./screenshots/user-fraud-review.png" width="480" />
</details>

<details>
<summary><strong>User Fraud Rejected</strong> — the support inbox's heads-up that a new user's fraud check rejected them automatically <em>(click to preview)</em></summary>
<img src="./screenshots/user-fraud-rejected.png" width="480" />
</details>

<details>
<summary><strong>Payment Terms Application Received</strong> — confirming we've got someone's application to pay by invoice, and what happens next <em>(click to preview)</em></summary>
<img src="./screenshots/payment-terms-application-received.png" width="480" />
</details>

<details>
<summary><strong>Payment Terms Application Submitted</strong> — the support inbox's heads-up that an application is waiting for review <em>(click to preview)</em></summary>
<img src="./screenshots/payment-terms-application-submitted.png" width="480" />
</details>

<details>
<summary><strong>Payment Terms Application Approved</strong> — the good news that an organization can now pay by invoice, and on what terms <em>(click to preview)</em></summary>
<img src="./screenshots/payment-terms-application-approved.png" width="480" />
</details>

<details>
<summary><strong>Payment Terms Application Declined</strong> — the reviewer's note when an application wasn't approved, and how to carry on with a card <em>(click to preview)</em></summary>
<img src="./screenshots/payment-terms-application-declined.png" width="480" />
</details>

## Requesting a change

Need wording changed on an existing email, or a brand-new template entirely? You don't need to write any code — open an issue:

- **[Content / Wording Change Request](../../issues/new?template=content-change-request.yml)** — tweak the copy on an existing template ([example issue](../../issues/63), [example PR](../../pull/71)).
- **[New Email Template Request](../../issues/new?template=new-template-request.yml)** — describe a new email and when it's sent ([example issue](../../issues/64), [example PR](../../pull/72)).

If you're a member of the team, Claude automatically drafts a PR as soon as you submit the issue. Anyone else's request is triaged by a maintainer first, who adds the `ai-draft` label to have Claude take a pass at it — that same label re-triggers a run that failed or fell short. Either way, a draft PR still needs human review (copy, brand, and — for new templates — layout) before it merges.

Want something changed on a draft? A maintainer can reply `@claude` with the feedback — on the issue or the PR itself — and Claude pushes a follow-up commit to the same PR.

Once that PR is merged, it's not live for real users yet — see [**"How do I actually release this?"**](./RELEASING.md) for the (no-code) steps to publish it.

## Syncing Resend templates between accounts

Staging and production use separate Resend accounts. The Resend dashboard owns template content; `scripts/resend-sync` only copies templates between accounts. Edit, publish, and check a template in **staging** first, then sync staging → production. Avoid editing in production: the next sync overwrites whatever differs there.

Before the first `--apply` against production, do a dry run with the real staging and production keys and read the plan.

Both keys must be **full-access** Resend API keys. A sending-only key can't read or write templates, and the script stops with an error naming the variable that holds it. Keys are read from environment variables only, never from arguments, and are never printed.

```bash
export RESEND_SRC_KEY=...   # staging, full access
export RESEND_DST_KEY=...   # production, full access

# Dry run (the default): print the plan, write nothing
scripts/resend-sync --from-key-env RESEND_SRC_KEY --to-key-env RESEND_DST_KEY

# Limit to some templates (repeat --only, or separate aliases with commas)
scripts/resend-sync --from-key-env RESEND_SRC_KEY --to-key-env RESEND_DST_KEY --only welcome

# Write and publish
scripts/resend-sync --from-key-env RESEND_SRC_KEY --to-key-env RESEND_DST_KEY --apply
```

How it works:

- It lists every template in the source account and reads each one in full: name, subject, from, reply-to, HTML, text, and variables with their type and fallback value.
- It matches destination templates by **alias**. A source template with no alias is skipped with a warning, so give every template an alias in the dashboard.
- For each template the plan says `create`, `update` (with the fields that differ), `publish` (content already matches but the destination copy isn't published), `unchanged`, or `skip`. With `--apply` it creates or updates the destination template, then publishes it.
- A source template with unpublished changes is skipped, so work in progress doesn't reach production. Publish it in the source account first, or pass `--include-drafts` to copy and publish its latest draft.
- It spaces its requests to stay under Resend's rate limit and retries a `429` after the `retry-after` delay. If a create gets a server error or no response, it looks the alias up, and if the template is there, it carries on and publishes it. If one template fails, it carries on with the rest, prints a summary, and exits `1`. A bad or restricted key exits `2`.

Tests use a fake Resend API and make no network calls: `scripts/resend-sync.test`.

Resend API reference: [list](https://resend.com/docs/api-reference/templates/list-templates), [get](https://resend.com/docs/api-reference/templates/get-template), [create](https://resend.com/docs/api-reference/templates/create-template), [update](https://resend.com/docs/api-reference/templates/update-template), and [publish](https://resend.com/docs/api-reference/templates/publish-template) templates; [errors](https://resend.com/docs/api-reference/errors); [rate limits](https://resend.com/docs/api-reference/rate-limit).

## Contributing

Setup instructions and how to create or update a template live in [`CONTRIBUTING.md`](./CONTRIBUTING.md). The release process is documented in [`RELEASING.md`](./RELEASING.md).
