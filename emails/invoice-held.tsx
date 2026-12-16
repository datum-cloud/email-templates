import 'web-streams-polyfill/polyfill';

import { Body, Head, Html, Link, Preview, Text } from 'react-email';

const copy = {
  preview: "An invoice looks wrong, so it hasn't been sent",
  paragraph1Before: 'An invoice for ',
  paragraph1After: " looks wrong, so it hasn't been sent.",
  organizationLabel: 'Organization',
  dateLabel: 'Invoice date',
  amountLabel: 'Amount before tax',
  reasonsLabel: 'Why',
  next: "The customer can't see it. Check it, put it right if you need to, then release it to send it.",
  reviewLabel: 'Review the invoice',
};

/**
 * Props for the notice sent to the support mailbox when billing holds an
 * invoice that looks wrong. Help Scout turns it into a conversation, which is
 * the ticket staff follow up from; they put the invoice right and release it
 * in the staff portal.
 *
 * Only staff read it, so it is plain text with no Datum branding: no
 * MainLayout, header, footer or button.
 *
 * Each PascalCase key maps 1:1 to a Go template variable in the backend
 * (`{{.PropName}}`) and is emitted into the EmailTemplate `variables:` block
 * by `scripts/generate-yaml.js`. Keep names PascalCase and values plain strings
 * so the backend can populate them directly.
 */
interface InvoiceHeldProps {
  /** Display name of the billing account the invoice is for */
  AccountName: string;
  /** Display name of the organization the account belongs to */
  OrganizationName: string;
  /** The invoice's date, e.g. "February 1, 2027" */
  InvoiceDate: string;
  /** What it comes to before tax, e.g. "$4,150.00" */
  Amount: string;
  /** Why it's held, one reason to a line */
  Reasons: string;
  /** The account's invoices in the staff portal */
  ReviewUrl: string;
}

const Detail = ({ label, value }: { label: string; value: string }) => (
  <Text style={{ margin: 0 }}>
    {label}: {value}
  </Text>
);

export const InvoiceHeld = ({
  AccountName,
  OrganizationName,
  InvoiceDate,
  Amount,
  Reasons,
  ReviewUrl,
}: InvoiceHeldProps) => {
  return (
    <Html>
      <Head />
      <Preview>{copy.preview}</Preview>
      <Body>
        <Text>
          {copy.paragraph1Before}
          {AccountName}
          {copy.paragraph1After}
        </Text>
        <Detail label={copy.organizationLabel} value={OrganizationName} />
        <Detail label={copy.dateLabel} value={InvoiceDate} />
        <Detail label={copy.amountLabel} value={Amount} />
        <Text style={{ marginBottom: 0 }}>{copy.reasonsLabel}:</Text>
        <Text style={{ marginTop: 0, whiteSpace: 'pre-line' }}>{Reasons}</Text>
        <Text>{copy.next}</Text>
        <Text>
          {copy.reviewLabel}: <Link href={ReviewUrl}>{ReviewUrl}</Link>
        </Text>
      </Body>
    </Html>
  );
};

InvoiceHeld.PreviewProps = {
  AccountName: 'Acme Operations',
  OrganizationName: 'Acme Corp',
  InvoiceDate: 'February 1, 2027',
  Amount: '$4,150.00',
  Reasons:
    'Compute vCPU usage is up 900% on the period before: 4000 vcpu-hour for $4000.00, from 400 for $400.00.\n$120.00 of usage arrived after the invoice for its period went out, over the limit of $100.00.',
  ReviewUrl:
    'https://staff.datum.net/customers/billing-accounts/acme-corp/acme-operations/invoices',
} as InvoiceHeldProps;

InvoiceHeld.Subject = 'Invoice on hold: {{.AccountName}}';

export default InvoiceHeld;
