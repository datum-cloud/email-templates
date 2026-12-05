import 'web-streams-polyfill/polyfill';

import {
  AccountRecoveryBody,
  type AccountRecoveryBodyProps,
} from './components';
import { MainLayout } from './layouts';

/**
 * Self-serve account recovery: the user asked for a new passkey at /recover.
 * All copy lives in AccountRecoveryBody; this file fixes the variant, the
 * subject and the preview props. This is the only one of the two mails that
 * offers a typed Code — the link-only, support-initiated sibling is
 * user-account-recovery-support.tsx.
 */
type UserAccountRecoveryProps = Omit<AccountRecoveryBodyProps, 'variant'>;

export const UserAccountRecovery = (props: UserAccountRecoveryProps) => {
  const previewText = 'Set up a new passkey for your Datum account';

  return (
    <MainLayout preview={previewText}>
      <AccountRecoveryBody variant="self" {...props} />
    </MainLayout>
  );
};

UserAccountRecovery.PreviewProps = {
  UserName: 'Wave Two',
  Code: 'K7QM2XD4',
  ActionUrl:
    'https://auth.datum.net/recover/complete?userId=349828036672626689&codeId=354110073216270337&code=K7QM2XD4',
  // Any value is fine here: generate-yaml.js matches only this prop's
  // placeholder token, not the literal value, so nothing it renders can
  // collide with unrelated CSS. The real lifetime comes from
  // zitadel-provider at send time regardless.
  ExpiryMinutes: '45',
} as UserAccountRecoveryProps;

UserAccountRecovery.Subject = 'Set up a new passkey for Datum';

export default UserAccountRecovery;
