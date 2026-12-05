import 'web-streams-polyfill/polyfill';

import { Row, Section, Text } from 'react-email';
import { CustomButton } from './components';
import { MainLayout } from './layouts';

const copy = {
  preview: "You've been invited to Datum Cloud",
  greetingPrefix: 'Hi ',
  greetingSuffix: ',',
  paragraph1:
    'A member of the Datum team has invited you to get access to Datum Cloud, our open network cloud for builders. Click below to get started:',
  buttonLabel: 'Get started',
  paragraph2:
    "If you have any questions along the way, just reply to this email and we'll help out.",
  signoffClosing: 'Cheers,',
  signoffName: 'The Team at Datum',
};

/**
 * Props for the invite a Datum staff member sends from the "Invite" button
 * on a customer's user page in the staff portal. Milo's controller creates a
 * PlatformInvitation and sends it with this exact template — the generated
 * EmailTemplate name (emailtemplates.notification.miloapis.com-
 * platforminvitationemailtemplate) is Milo's hardcoded default, which infra
 * doesn't override, so this file/component must keep its current name
 * (platform-invitation.tsx / PlatformInvitation). Renaming or deleting it
 * breaks every staff-initiated invite the next time the bundle deploys
 * (prune is on) — see the discussion on PR #169.
 *
 * ActionUrl today is just a generic sign-in link, not a token-scoped accept
 * flow the way user-invitation's invitationUrl is — see the proposed
 * redesign tracked separately for giving this a real accept step.
 */
interface PlatformInvitationProps {
  UserName: string;
  ActionUrl: string;
}

export const PlatformInvitation = ({
  UserName,
  ActionUrl,
}: PlatformInvitationProps) => {
  const previewText = copy.preview;

  return (
    <MainLayout preview={previewText}>
      <Section className="my-10.5">
        <Row>
          <Text className="mt-0 text-4.5 mb-5.5 leading-6 font-medium">
            {copy.greetingPrefix}
            {UserName}
            {copy.greetingSuffix}
          </Text>
          <Text className="mt-0 mb-5.5 text-4.5 leading-6 font-normal">
            {copy.paragraph1}
          </Text>
          {ActionUrl && (
            <CustomButton
              href={ActionUrl || ''}
              className="mt-9 mb-8 block text-[16px] font-semibold leading-5"
            >
              {copy.buttonLabel}
            </CustomButton>
          )}
          <Text className="text-4.5 leading-6 m-0 font-normal">
            {copy.paragraph2}
          </Text>

          <Text className="text-4.5 leading-6 font-normal mt-5.5 mb-0">
            {copy.signoffClosing}
            <br />
            <br />
            {copy.signoffName}
          </Text>
        </Row>
      </Section>
    </MainLayout>
  );
};

PlatformInvitation.PreviewProps = {
  UserName: 'John Doe',
  ActionUrl: 'https://cloud.datum.net',
} as PlatformInvitationProps;

PlatformInvitation.Subject = "You've been invited to Datum Cloud";

export default PlatformInvitation;
