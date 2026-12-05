import 'web-streams-polyfill/polyfill';

import { Link, Row, Section, Text } from 'react-email';
import { CustomButton } from './components';
import { MainLayout } from './layouts';

const copy = {
  preview: (submitterName: string, organizationDisplayName: string) =>
    `${submitterName} just finished setting up ${organizationDisplayName} on Datum`,
  greetingPrefix: 'Hi ',
  greetingSuffix: ',',
  introBefore: 'Good news! ',
  introFrom: ' from ',
  introSettingUp: ' just finished setting up ',
  introAfter: ' on Datum. Their organization and billing are ready to go, and ',
  introAdmin: ' is the admin.',
  nextStepsIntro: "Here's what you might want to do next:",
  nextSteps: [
    '1. Reach out and welcome them aboard',
    "2. Check in on how they're getting started",
  ],
  buttonLabelPrefix: 'View ',
  linkFallback:
    'Or you can copy and paste the following URL into your browser:',
};

/**
 * Props for the note sent to the Datum salesperson who owns the deal once the
 * customer they invited finishes setting up their organization (sent by CRM,
 * once per onboarding). Only Datum staff receive it.
 *
 * Each PascalCase key maps 1:1 to a Go template variable in the backend
 * (`{{.PropName}}`) and is emitted into the EmailTemplate `variables:` block
 * by `scripts/generate-yaml.js`. Keep names PascalCase and values plain strings
 * so the backend can populate them directly.
 */
interface OrganizationOnboardingCompletedProps {
  /** The salesperson receiving this email, e.g. "Monica" */
  RecipientName: string;
  /** The customer's company name, e.g. "Bachmanity" */
  CompanyName: string;
  /** The new organization's display name, e.g. "Bachmanity" */
  OrganizationDisplayName: string;
  /** The customer who finished onboarding and is now the org admin */
  SubmitterName: string;
  /**
   * Full link to the organization in the staff portal. CRM builds it per
   * environment (staff.datum.net in production, staff.staging.env.datum.net
   * in staging).
   */
  OrganizationURL: string;
}

export const OrganizationOnboardingCompleted = ({
  RecipientName,
  CompanyName,
  OrganizationDisplayName,
  SubmitterName,
  OrganizationURL,
}: OrganizationOnboardingCompletedProps) => {
  const previewText = copy.preview(SubmitterName, OrganizationDisplayName);

  return (
    <MainLayout preview={previewText}>
      <Section className="my-10.5">
        <Row>
          <Text className="mt-0 text-2xl mb-5.5 leading-10 font-medium">
            {copy.greetingPrefix}
            {RecipientName}
            {copy.greetingSuffix}
          </Text>
          <Text className="mt-0 mb-5.5 text-4.5 leading-6 font-normal">
            {copy.introBefore}
            <strong>{SubmitterName}</strong>
            {copy.introFrom}
            {CompanyName}
            {copy.introSettingUp}
            <strong>{OrganizationDisplayName}</strong>
            {copy.introAfter}
            {SubmitterName}
            {copy.introAdmin}
          </Text>
          <Text className="mt-0 mb-3 text-4.5 leading-6 font-normal">
            {copy.nextStepsIntro}
          </Text>
          {copy.nextSteps.map((step) => (
            <Text
              key={step}
              className="m-0 pl-4 text-4.5 leading-6 font-normal"
            >
              {step}
            </Text>
          ))}
          <CustomButton
            href={OrganizationURL}
            className="mt-9 mb-8 block text-[16px] font-semibold leading-5"
          >
            {copy.buttonLabelPrefix}
            {OrganizationDisplayName}
          </CustomButton>
          <Text className="text-sm leading-5 font-normal">
            {copy.linkFallback}{' '}
            <Link
              href={OrganizationURL}
              className="text-brand-canyon-clay underline"
            >
              {OrganizationURL}
            </Link>
          </Text>
        </Row>
      </Section>
    </MainLayout>
  );
};

OrganizationOnboardingCompleted.PreviewProps = {
  RecipientName: 'Monica',
  CompanyName: 'Bachmanity',
  OrganizationDisplayName: 'Bachmanity',
  SubmitterName: 'Erlich Bachman',
  OrganizationURL: 'https://staff.datum.net/customers/organizations/org-kd8tf',
} as OrganizationOnboardingCompletedProps;

OrganizationOnboardingCompleted.Subject =
  '{{.OrganizationDisplayName}} is all set up on Datum!';

export default OrganizationOnboardingCompleted;
