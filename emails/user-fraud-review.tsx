import 'web-streams-polyfill/polyfill';

import { Body, Head, Html, Link, Preview, Text } from 'react-email';

const copy = {
  preview: 'A new user is waiting for review before they can use Datum Cloud',
  intro:
    "A new user's fraud check scored high enough to need a manual review, so they can't use Datum Cloud until someone approves or rejects them.",
  nameLabel: 'Name',
  emailLabel: 'Email',
  scoreLabel: 'Risk score',
  reviewLabel: 'Review the user',
  replyBefore:
    "Replies to this email don't reach the user. To contact them, email",
  replyAfter: 'directly.',
};

/**
 * Props for the notice sent to the support mailbox when the fraud service
 * holds a new user for manual review (a REVIEW decision, which leaves their
 * PlatformAccess Pending). Help Scout turns it into a conversation, which is
 * the ticket staff follow up from; the decision itself is made in the staff
 * portal.
 *
 * Only staff read it, so it is plain text with no Datum branding: no
 * MainLayout, header, footer or button.
 *
 * Each PascalCase key maps 1:1 to a Go template variable in the backend
 * (`{{.PropName}}`) and is emitted into the EmailTemplate `variables:` block
 * by `scripts/generate-yaml.js`. Keep names PascalCase and values plain strings
 * so the backend can populate them directly.
 */
interface UserFraudReviewProps {
  /** The user's full name, or their email if they gave no name */
  UserName: string;
  /** The user's email address */
  UserEmail: string;
  /** The fraud evaluation's composite score, 0–100, e.g. "72.50" */
  RiskScore: string;
  /** The user in the staff portal */
  UserUrl: string;
}

const Detail = ({ label, value }: { label: string; value: string }) => (
  <Text style={{ margin: 0 }}>
    {label}: {value}
  </Text>
);

export const UserFraudReview = ({
  UserName,
  UserEmail,
  RiskScore,
  UserUrl,
}: UserFraudReviewProps) => {
  return (
    <Html>
      <Head />
      <Preview>{copy.preview}</Preview>
      <Body>
        <Text>{copy.intro}</Text>
        <Detail label={copy.nameLabel} value={UserName} />
        <Detail label={copy.emailLabel} value={UserEmail} />
        <Detail label={copy.scoreLabel} value={RiskScore} />
        <Text>
          {copy.reviewLabel}: <Link href={UserUrl}>{UserUrl}</Link>
        </Text>
        <Text>
          {copy.replyBefore} {UserEmail} {copy.replyAfter}
        </Text>
      </Body>
    </Html>
  );
};

UserFraudReview.PreviewProps = {
  UserName: 'Jane Doe',
  UserEmail: 'jane@acme.com',
  RiskScore: '72.50',
  UserUrl: 'https://staff.datum.net/customers/users/349828036672626689',
} as UserFraudReviewProps;

UserFraudReview.Subject = 'New user held for review: {{.UserEmail}}';

export default UserFraudReview;
