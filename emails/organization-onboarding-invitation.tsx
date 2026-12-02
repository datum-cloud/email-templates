import 'web-streams-polyfill/polyfill';

import { Link, Row, Section, Text } from 'react-email';
import { CustomButton, EmailSupport } from './components';
import { MainLayout } from './layouts';

const copy = {
  preview: (inviterName: string, organizationDisplayName: string) =>
    `${inviterName} invited you to set up ${organizationDisplayName} on Datum`,
  greetingBefore: 'Hi',
  greetingAfter: ',',
  introBefore: ' invited you to set up',
  introAfter: ' on Datum.',
  instructions:
    "Review the details, correct anything that's wrong, and submit.",
  signIn: 'Sign in or create an account with this email address.',
  expiresBefore: 'The invitation expires on',
  expiresAfter: '.',
  buttonLabelBefore: 'Set up',
  urlFallback: 'Or you can copy and paste the following URL into your browser:',
};

/**
 * Props for the invitation Datum staff send to someone at a customer to set
 * up that customer's organization on Datum. Sent once per invitation: the
 * first one, a resend, or a replacement invitation to another person.
 *
 * The onboarding link only identifies the customer's onboarding; access
 * comes from signing in with the invited (verified) email address, so the
 * copy asks the recipient to use this address rather than implying the link
 * alone is enough. The organization is only created once they submit.
 *
 * Each PascalCase key maps 1:1 to a Go template variable in the backend
 * (`{{.PropName}}`) and is emitted into the EmailTemplate `variables:` block
 * by `scripts/generate-yaml.js`.
 */
interface OrganizationOnboardingInvitationProps {
  /** The invited person's name, e.g. "Jane" */
  RecipientName: string;
  /** The customer organization's display name, e.g. "Acme Corp" */
  OrganizationDisplayName: string;
  /** The Datum staff member who sent the invitation */
  InviterName: string;
  /** Link to the customer's onboarding page */
  OnboardingURL: string;
  /** Already-formatted expiry date, e.g. "December 9, 2026" */
  ExpiresAt: string;
}

export const OrganizationOnboardingInvitation = ({
  RecipientName,
  OrganizationDisplayName,
  InviterName,
  OnboardingURL,
  ExpiresAt,
}: OrganizationOnboardingInvitationProps) => {
  const previewText = copy.preview(InviterName, OrganizationDisplayName);

  return (
    <MainLayout preview={previewText}>
      <Section className="my-10.5">
        <Row>
          <Text className="mt-0 text-2xl mb-5.5 leading-10 font-medium">
            {copy.greetingBefore} {RecipientName}
            {copy.greetingAfter}
          </Text>
          <Text className="mt-0 mb-5.5 text-4.5 leading-6 font-normal">
            {InviterName}
            {copy.introBefore} {OrganizationDisplayName}
            {copy.introAfter} {copy.instructions}
          </Text>
          <Text className="m-0 text-4.5 leading-6 font-normal">
            {copy.signIn} {copy.expiresBefore} {ExpiresAt}
            {copy.expiresAfter}
          </Text>
          <CustomButton
            href={OnboardingURL}
            className="mt-9 mb-8 block text-[16px] font-semibold leading-5"
          >
            {copy.buttonLabelBefore} {OrganizationDisplayName}
          </CustomButton>
          <Text className="mt-0 mb-10.5 text-sm leading-5 font-normal">
            {copy.urlFallback}{' '}
            <Link
              href={OnboardingURL}
              className="text-brand-canyon-clay underline"
            >
              {OnboardingURL}
            </Link>
          </Text>
        </Row>
        <EmailSupport />
      </Section>
    </MainLayout>
  );
};

OrganizationOnboardingInvitation.PreviewProps = {
  RecipientName: 'Jane',
  OrganizationDisplayName: 'Acme Corp',
  InviterName: 'Sam Rivera',
  OnboardingURL: 'https://cloud.datum.net/onboarding/acme-x7k2p',
  ExpiresAt: 'December 9, 2026',
} as OrganizationOnboardingInvitationProps;

OrganizationOnboardingInvitation.Subject =
  'Set up {{.OrganizationDisplayName}} on Datum';

export default OrganizationOnboardingInvitation;
