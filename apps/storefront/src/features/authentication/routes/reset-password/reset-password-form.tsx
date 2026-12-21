'use client';

import { useActionState } from 'react';
import { resetPasswordAction } from './actions';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';
import { NewPasswordInput } from '@/features/authentication/password-strength';
import { BoxLabel, BoxLinks, BoxNote, BoxSubmit } from '@/features/authentication/box-label';
import { Link } from '@/platform/i18n/navigation';
import {useTranslations} from 'next-intl';

interface ResetPasswordFormProps {
    token: string | null;
    /** ECOMM-245: el error de un envío anterior a la carga, hasta el siguiente envío. */
    initialError?: string;
}

export function ResetPasswordForm({ token, initialError }: ResetPasswordFormProps) {
    const t = useTranslations('Auth');
    const [state, formAction, isPending] = useActionState(resetPasswordAction, undefined);
    const error = state ? state.error : initialError;

    if (!token) {
        return (
            <BoxLabel title={t('invalidResetLink')}>
                <BoxNote>{t('invalidResetLinkDescription')}</BoxNote>
                <BoxLinks>
                    <Link href="/forgot-password">{t('requestNewResetLink')}</Link>
                    <Link href="/sign-in">{t('backToSignIn')}</Link>
                </BoxLinks>
            </BoxLabel>
        );
    }

    return (
        <BoxLabel title={t('resetYourPassword')}>
            <form action={formAction}>
                <input type="hidden" name="token" value={token} />
                <div className="box-field">
                    <Label htmlFor="password" className="box-field-name">{t('newPassword')}</Label>
                    <NewPasswordInput id="password" name="password" required readOnly={isPending}/>
                </div>
                <div className="box-field">
                    <Label htmlFor="confirmPassword" className="box-field-name">{t('confirmPassword')}</Label>
                    <PasswordInput id="confirmPassword" name="confirmPassword" autoComplete="new-password" required readOnly={isPending}/>
                </div>
                {error && !isPending && <BoxNote role="alert">{error}</BoxNote>}
                <BoxSubmit pending={isPending} pendingLabel={t('resettingPassword')}>{t('resetPassword')}</BoxSubmit>
                <BoxLinks><Link href="/sign-in">{t('backToSignIn')}</Link></BoxLinks>
            </form>
        </BoxLabel>
    );
}
