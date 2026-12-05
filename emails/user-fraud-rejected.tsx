import 'web-streams-polyfill/polyfill';

import { Body, Head, Html, Link, Preview, Text } from 'react-email';

const copy = {
  preview: "A new user was automatically rejected and can't use Datum Cloud",
  intro:
    "A new user's fraud check scored high enough to reject them automatically, so they can't use Datum Cloud. If this looks wrong, you can reactivate them in the staff portal.",
  nameLabel: 'Name',
  emailLabel: 'Email',
  scoreLabel: 'Risk score',
  userLabel: 'View the user',
  replyBefore:
    "Replies to this email don't reach the user. To contact them, email",
  replyAfter: 'directly.',
};

/**
 * Props for the notice sent to the support mailbox when the fraud service
 * rejects a new user automatically (a DEACTIVATE decision, which sets their
 * PlatformAccess to Suspended). Help Scout turns it into a conversation, so
 * staff have a ticket to follow up from if the user gets in touch or the
 * rejection looks wrong; reactivating is done in the staff portal.
 *
 * Only staff read it, so it is plain text with no Datum branding: no
 * MainLayout, header, footer or button.
 *
 * Each PascalCase key maps 1:1 to a Go template variable in the backend
 * (`{{.PropName}}`) and is emitted into the EmailTemplate `variables:` block
 * by `scripts/generate-yaml.js`. Keep names PascalCase and values plain strings
 * so the backend can populate them directly.
 */
interface UserFraudRejectedProps {
  /** The user's full name, or their email if they gave no name */
  UserName: string;
  /** The user's email address */
  UserEmail: string;
  /** The fraud evaluation's composite score, 0–100, e.g. "95.00" */
  RiskScore: string;
  /** The user in the staff portal */
  UserUrl: string;
}

const Detail = ({ label, value }: { label: string; value: string }) => (
  <Text style={{ margin: 0 }}>
    {label}: {value}
  </Text>
);

export const UserFraudRejected = ({
  UserName,
  UserEmail,
  RiskScore,
  UserUrl,
}: UserFraudRejectedProps) => {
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
          {copy.userLabel}: <Link href={UserUrl}>{UserUrl}</Link>
        </Text>
        <Text>
          {copy.replyBefore} {UserEmail} {copy.replyAfter}
        </Text>
      </Body>
    </Html>
  );
};

UserFraudRejected.PreviewProps = {
  UserName: 'Jane Doe',
  UserEmail: 'jane@acme.com',
  RiskScore: '95.00',
  UserUrl: 'https://staff.datum.net/customers/users/349828036672626689',
} as UserFraudRejectedProps;

UserFraudRejected.Subject = 'New user automatically rejected: {{.UserEmail}}';

export default UserFraudRejected;
