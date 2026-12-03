import 'web-streams-polyfill/polyfill';

import { Link, Row, Section, Text } from 'react-email';
import { CustomButton, EmailSupport } from './components';
import { MainLayout } from './layouts';

const copy = {
  preview: (inviterName: string, organizationDisplayName: string) =>
    `${inviterName} from Datum has started setting up ${organizationDisplayName} for you`,
  greetingPrefix: 'Hi ',
  greetingSuffix: ',',
  introMiddle: ' from Datum has started setting up ',
  introAfter:
    " for you. There's just a few things left to get you up and running.",
  stepsHeading: "Here's what to do next:",
  steps: [
    '1. Sign in or create an account with this email address',
    "2. Check your organization's details, and fix anything that's off",
    '3. Hit submit!',
  ],
  buttonLabelPrefix: 'Set up ',
  linkFallback: 'Or, you can paste this link into your browser:',
  expiresBefore: 'This invite expires ',
  expiresAfter: '.',
};

/**
 * Props for the invitation Datum staff send to someone at a customer, asking
 * them to finish setting up their organization on Datum. Sent once per
 * invitation: the first one, a resend, or a replacement to another person.
 *
 * The onboarding link only names the customer's onboarding; access comes from
 * signing in with the invited, verified email address, so the copy asks them
 * to use this address. The organization is only created once they submit.
 *
 * Each PascalCase key maps 1:1 to a Go template variable in the backend
 * (`{{.PropName}}`).
 */
interface OrganizationOnboardingInvitationProps {
  /** The invited person's first name, e.g. "Jane" */
  RecipientName: string;
  /** The organization being set up, e.g. "Acme Corp" */
  OrganizationDisplayName: string;
  /** The Datum staff member who sent the invitation, e.g. "Sam Rivera" */
  InviterName: string;
  /** The customer's onboarding page */
  OnboardingURL: string;
  /** When the invitation expires, already formatted, e.g. "December 9, 2026" */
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
          <Text className="mt-0 text-4.5 mb-5.5 leading-6 font-medium">
            {copy.greetingPrefix}
            {RecipientName}
            {copy.greetingSuffix}
          </Text>
          <Text className="mt-0 mb-5.5 text-4.5 leading-6 font-normal">
            {InviterName}
            {copy.introMiddle}
            {OrganizationDisplayName}
            {copy.introAfter}
          </Text>
          <Text className="mt-0 mb-2 text-4.5 leading-6 font-normal">
            {copy.stepsHeading}
          </Text>
          {copy.steps.map((step) => (
            <Text key={step} className="my-1 text-4.5 leading-6 font-normal">
              {step}
            </Text>
          ))}
          <CustomButton
            href={OnboardingURL}
            className="mt-9 mb-8 block text-[16px] font-semibold leading-5"
          >
            {copy.buttonLabelPrefix}
            {OrganizationDisplayName}
          </CustomButton>
          {/*
            The raw URL must appear as visible text, not only inside href:
            the text body is derived from the HTML, and a variable that only
            reaches an attribute would be inferred as not required.
          */}
          <Text className="mt-0 mb-5.5 text-sm leading-5 font-normal">
            {copy.linkFallback}{' '}
            <Link
              href={OnboardingURL}
              className="text-brand-canyon-clay underline break-all"
            >
              {OnboardingURL}
            </Link>
          </Text>
          <Text className="mt-0 mb-10.5 text-4.5 leading-6 font-normal">
            {copy.expiresBefore}
            {ExpiresAt}
            {copy.expiresAfter}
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
  'Invitation to set up {{.OrganizationDisplayName}} on Datum';

export default OrganizationOnboardingInvitation;
