'use client';

import { useMemo, useState, useTransition, type FormEvent } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useForm, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Form } from '@/components/ui/form';
import { jndaTaken, registerSellerAction, takenBankAccounts } from './actions';
import { useRouter } from '@/platform/i18n/navigation';
import { composeStreet } from '@/lib/street-address.mjs';
import type { LegalDocument } from '@/features/legal/types';
import { ConsentFlow } from './registration/consent-flow';
import { PendingApprovalCard } from './pending-approval-card';
import { LegalConsentInput, RegisteredSellerProfile, RegisterSellerInput } from './types';
import { slugify } from './registration/ruc';
import { createSellerSchema, type SellerFormData } from './registration/schema';
import { BusinessStep } from './registration/steps/business-step';
import { TaxStep } from './registration/steps/tax-step';
import { AdminStep } from './registration/steps/admin-step';
import { PaymentsStep } from './registration/steps/payments-step';
import {
    Store,
    Building2,
    FileText,
    User,
    Landmark,
    AlertCircle,
    CheckCircle2,
    Loader2,
    ArrowRight,
    ArrowLeft,
} from 'lucide-react';

/** Campos que valida cada paso antes de avanzar; el paso 4 se valida al enviar. */
const STEP_FIELDS: Record<number, Array<keyof SellerFormData>> = {
    1: ['businessName', 'slug', 'addressMain', 'addressNumber', 'addressCross', 'businessContactPhone', 'socialWhatsapp', 'socialInstagram', 'socialFacebook', 'socialTiktok', 'socialWebsite'],
    2: ['ruc', 'taxContactPhone', 'regimenSri'],
    3: ['firstName', 'lastName', 'emailAddress', 'password', 'confirmPassword', 'adminContactPhone'],
};

const DEFAULT_VALUES: SellerFormData = {
    businessName: '',
    slug: '',
    addressMain: '',
    addressNumber: '',
    addressCross: '',
    businessContactPhone: '',
    socialFacebook: '',
    socialInstagram: '',
    socialTiktok: '',
    socialWhatsapp: '',
    socialWebsite: '',

    obligadoContabilidad: false,
    ruc: '',
    taxContactPhone: '',
    regimenSri: 'RIMPE_EMPRENDEDOR',
    calificacionArtesanalJnda: '',

    firstName: '',
    lastName: '',
    emailAddress: '',
    password: '',
    confirmPassword: '',
    adminContactPhone: '',

    paypal: false,
    transferenciaBancaria: true,
    pagoEnLocal: true,
    billeterasDigitales: [],

    primaryBankName: '',
    primaryAccountType: 'AHORROS',
    primaryAccountNumber: '',
    primaryAccountHolderName: '',
    primaryAccountHolderId: '',

    hasSecondaryAccount: false,
    secondaryBankName: '',
    secondaryAccountType: 'CORRIENTE',
    secondaryAccountNumber: '',
    secondaryAccountHolderName: '',
    secondaryAccountHolderId: '',
};

export function SellerRegistrationForm({ institutions, legalDocuments }: { institutions: string[]; legalDocuments: LegalDocument[] }) {
    const t = useTranslations('SellerRegistration');
    const schema = useMemo(() => createSellerSchema(t), [t]);
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [serverError, setServerError] = useState<string | null>(null);
    const [successResult, setSuccessResult] = useState<{
        profile: RegisteredSellerProfile;
        adminEmail: string;
        ruc: string;
        regimenSri: string;
    } | null>(null);
    // ECOMM-134: los datos válidos esperan a que se acepten los tres documentos legales.
    const [pendingData, setPendingData] = useState<SellerFormData | null>(null);
    const [consentOpen, setConsentOpen] = useState(false);
    const [acceptedConsents, setAcceptedConsents] = useState<LegalConsentInput[] | null>(null);
    const [checkingAccounts, setCheckingAccounts] = useState(false);

    // Current step in the multi-step form (1 to 4)
    const [currentStep, setCurrentStep] = useState<number>(1);
    const reduced = useReducedMotion();

    const form = useForm<SellerFormData>({
        resolver: zodResolver(schema),
        defaultValues: DEFAULT_VALUES,
    });


    // Auto-generate slug when user types business name if slug was not manually touched
    const handleBusinessNameChange = (val: string) => {
        form.setValue('businessName', val);
        const currentSlug = form.getValues('slug');
        if (!currentSlug || currentSlug === slugify(val.slice(0, -1))) {
            form.setValue('slug', slugify(val));
        }
    };

    const validateStep = async (step: number) => form.trigger(STEP_FIELDS[step] ?? []);

    /** Al enviar con errores en un paso anterior, vuelve a ese paso para que el mensaje se vea (ECOMM-95). */
    const onInvalid = (errors: FieldErrors<SellerFormData>) => {
        const step = [1, 2, 3].find(index => STEP_FIELDS[index]!.some(name => name in errors));
        if (step) {
            setCurrentStep(step);
            window.scrollTo({ top: 150, behavior: reduced ? 'auto' : 'smooth' });
        }
    };

    /** ECOMM-136: la calificación JNDA no puede ser de otro taller; se avisa en su campo (paso 2). */
    const jndaIsTaken = async (value: string | undefined) => {
        if (!value?.trim() || !(await jndaTaken(value))) return false;
        form.setError('calificacionArtesanalJnda', { message: t('jndaTaken') }, { shouldFocus: true });
        return true;
    };

    const nextStep = async () => {
        const isValid = await validateStep(currentStep);
        if (isValid && currentStep === 2) {
            setCheckingAccounts(true);
            const taken = await jndaIsTaken(form.getValues('calificacionArtesanalJnda'));
            setCheckingAccounts(false);
            if (taken) return;
        }
        if (isValid) {
            setCurrentStep((prev) => Math.min(prev + 1, 4));
            window.scrollTo({ top: 150, behavior: reduced ? 'auto' : 'smooth' });
        }
    };

    /** Antes del paso 4, enviar (por ejemplo con Enter en un campo) avanza de paso en lugar de registrar. */
    const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
        if (currentStep < 4) {
            event.preventDefault();
            void nextStep();
            return;
        }
        return form.handleSubmit(onValid, onInvalid)(event);
    };

    const prevStep = () => {
        setCurrentStep((prev) => Math.max(prev - 1, 1));
        window.scrollTo({ top: 150, behavior: reduced ? 'auto' : 'smooth' });
    };

    /**
     * ECOMM-134: con el formulario válido, se comprueba que las cuentas no sean de otro taller y se abren los documentos
     * legales. Si ya se aceptaron en esta visita (por ejemplo, tras corregir un error del servidor), no se repiten.
     */
    const onValid = async (data: SellerFormData) => {
        setServerError(null);
        setCheckingAccounts(true);
        if (await jndaIsTaken(data.calificacionArtesanalJnda)) {
            setCheckingAccounts(false);
            setCurrentStep(2);
            return;
        }
        const taken = await takenBankAccounts([
            { bankName: data.primaryBankName, accountNumber: data.primaryAccountNumber },
            data.hasSecondaryAccount ? { bankName: data.secondaryBankName ?? '', accountNumber: data.secondaryAccountNumber ?? '' } : null,
        ]).catch(() => []);
        setCheckingAccounts(false);
        if (taken.length) {
            for (const index of taken) form.setError(index === 0 ? 'primaryAccountNumber' : 'secondaryAccountNumber', { message: t('bankAccountTaken') }, { shouldFocus: true });
            return;
        }
        if (!legalDocuments.length) {
            setServerError(t('consentUnavailable'));
            return;
        }
        if (acceptedConsents) {
            submitRegistration(data, acceptedConsents);
            return;
        }
        setPendingData(data);
        setConsentOpen(true);
    };

    const onConsentsAccepted = (consents: LegalConsentInput[]) => {
        setAcceptedConsents(consents);
        setConsentOpen(false);
        if (pendingData) submitRegistration(pendingData, consents);
    };

    /** Sin aceptar los documentos no hay registro: se borran los datos del formulario y se vuelve al inicio. */
    const onConsentsDeclined = () => {
        setConsentOpen(false);
        setPendingData(null);
        setAcceptedConsents(null);
        form.reset(DEFAULT_VALUES);
        setCurrentStep(1);
        router.replace('/');
    };

    const submitRegistration = (data: SellerFormData, consents: LegalConsentInput[]) => {
        setServerError(null);

        startTransition(async () => {
            const input: RegisterSellerInput = {
                business: {
                    name: data.businessName.trim(),
                    slug: data.slug.trim().toLowerCase(),
                    address: composeStreet({ mainStreet: data.addressMain, streetNumber: data.addressNumber, crossStreet: data.addressCross }),
                    contactPhone: data.businessContactPhone.trim(),
                    socialLinks: {
                        facebook: data.socialFacebook?.trim() || undefined,
                        instagram: data.socialInstagram?.trim() || undefined,
                        tiktok: data.socialTiktok?.trim() || undefined,
                        whatsapp: data.socialWhatsapp?.trim() || undefined,
                        website: data.socialWebsite?.trim() || undefined,
                    },
                },
                tax: {
                    obligadoContabilidad: data.obligadoContabilidad,
                    ruc: data.ruc.trim(),
                    contactPhone: data.taxContactPhone.trim(),
                    regimenSri: data.regimenSri,
                    calificacionArtesanalJnda: data.calificacionArtesanalJnda?.trim() || undefined,
                },
                administrator: {
                    firstName: data.firstName.trim(),
                    lastName: data.lastName.trim(),
                    emailAddress: data.emailAddress.trim().toLowerCase(),
                    password: data.password,
                    confirmPassword: data.confirmPassword,
                    contactPhone: data.adminContactPhone.trim(),
                },
                paymentModalities: {
                    paypal: data.paypal,
                    transferenciaBancaria: data.transferenciaBancaria,
                    pagoEnLocal: data.pagoEnLocal,
                    billeterasDigitales: data.billeterasDigitales,
                },
                primaryBankAccount: {
                    bankName: data.primaryBankName.trim(),
                    accountType: data.primaryAccountType,
                    accountNumber: data.primaryAccountNumber.trim(),
                    accountHolderName: data.primaryAccountHolderName.trim() || `${data.firstName} ${data.lastName}`,
                    accountHolderId: data.primaryAccountHolderId.trim() || data.ruc.slice(0, 10),
                },
                secondaryBankAccount: data.hasSecondaryAccount
                    ? {
                        bankName: (data.secondaryBankName ?? '').trim(),
                        accountType: data.secondaryAccountType || 'CORRIENTE',
                        accountNumber: (data.secondaryAccountNumber ?? '').trim(),
                        accountHolderName: data.secondaryAccountHolderName?.trim() || undefined,
                        accountHolderId: data.secondaryAccountHolderId?.trim() || undefined,
                    }
                    : undefined,
                consents,
            };

            const result = await registerSellerAction(input);

            if (!result.success || result.error || !result.profile) {
                setServerError(result.error || result.message || t('serverErrorFallback'));
                return;
            }

            setSuccessResult({
                profile: result.profile,
                adminEmail: data.emailAddress,
                ruc: data.ruc,
                regimenSri: data.regimenSri,
            });
            setPendingData(null);
        });
    };

    if (successResult) {
        return (
            <PendingApprovalCard
                profile={successResult.profile}
                adminEmail={successResult.adminEmail}
                ruc={successResult.ruc}
                regimenSri={successResult.regimenSri}
            />
        );
    }

    const steps = [
        { id: 1, label: t('stepBusiness'), icon: Building2 },
        { id: 2, label: t('stepTax'), icon: FileText },
        { id: 3, label: t('stepAdmin'), icon: User },
        { id: 4, label: t('stepPayments'), icon: Landmark },
    ];

    return (
        <Card className="w-full max-w-3xl mx-auto shadow-md border-border bg-card">
            <CardHeader className="space-y-4 pb-6 border-b">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <span className="p-2 rounded-lg bg-primary/10 text-primary">
                                <Store className="h-5 w-5" aria-hidden="true" />
                            </span>
                            <CardTitle className="text-2xl font-bold tracking-tight">
                                {t('formTitle')}
                            </CardTitle>
                        </div>
                        <CardDescription className="text-sm">
                            {t.rich('formDescription', { strong: (chunks) => <strong>{chunks}</strong> })}
                        </CardDescription>
                    </div>
                    <Badge variant="outline" className="border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-400 self-start sm:self-center">
                        {t('reviewBadge')}
                    </Badge>
                </div>

                {/* Stepper indicator */}
                <nav aria-label={t('formTitle')}>
                    <ol className="grid grid-cols-4 gap-2 pt-2">
                        {steps.map((s) => {
                            const Icon = s.icon;
                            const isCurrent = currentStep === s.id;
                            const isPassed = currentStep > s.id;
                            return (
                                <li key={s.id}>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (isPassed) setCurrentStep(s.id);
                                        }}
                                        disabled={!isPassed && !isCurrent}
                                        aria-current={isCurrent ? 'step' : undefined}
                                        className={`flex min-h-11 w-full flex-col items-center gap-1.5 p-2 rounded-lg text-xs font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary text-center ${
                                            isCurrent
                                                ? 'bg-primary text-primary-foreground shadow-xs'
                                                : isPassed
                                                ? 'bg-primary/15 text-primary hover:bg-primary/25 cursor-pointer'
                                                : 'bg-muted text-muted-foreground opacity-60 cursor-not-allowed'
                                        }`}
                                    >
                                        <Icon className="h-4 w-4" aria-hidden="true" />
                                        <span className="hidden sm:inline">{s.label}</span>
                                        <span className="sm:hidden">{t('stepShort', { step: s.id })}</span>
                                    </button>
                                </li>
                            );
                        })}
                    </ol>
                </nav>
            </CardHeader>

            <Form {...form}>
                <form onSubmit={handleFormSubmit}>
                    <CardContent className="p-6 sm:p-8 space-y-6">
                        {serverError && (
                            <Alert variant="destructive">
                                <AlertCircle className="h-4 w-4" aria-hidden="true" />
                                <AlertTitle>{t('serverErrorTitle')}</AlertTitle>
                                <AlertDescription>{serverError}</AlertDescription>
                            </Alert>
                        )}

                        <AnimatePresence mode="wait" initial={false}>
                            <m.div
                                key={currentStep}
                                initial={reduced ? false : { opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={reduced ? undefined : { opacity: 0, y: -4 }}
                                transition={{ duration: reduced ? 0 : 0.18 }}
                            >
                                {currentStep === 1 && <BusinessStep form={form} onBusinessNameChange={handleBusinessNameChange} />}
                                {currentStep === 2 && <TaxStep form={form} />}
                                {currentStep === 3 && <AdminStep form={form} />}
                                {currentStep === 4 && <PaymentsStep form={form} institutions={institutions} />}
                            </m.div>
                        </AnimatePresence>
                    </CardContent>

                    <CardFooter className="flex flex-col sm:flex-row items-center justify-between gap-4 p-6 sm:p-8 border-t bg-muted/15">
                        <div className="w-full sm:w-auto">
                            {currentStep > 1 && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={prevStep}
                                    disabled={isPending}
                                    className="w-full sm:w-auto"
                                >
                                    <ArrowLeft className="h-4 w-4 mr-1.5" aria-hidden="true" />
                                    {t('previous')}
                                </Button>
                            )}
                        </div>

                        <div className="flex items-center gap-3 w-full sm:w-auto">
                            {/* Claves distintas: React no reutiliza el botón «Siguiente» como «Completar» (ECOMM-95). Al
                                reutilizarlo, su tipo cambiaba a submit antes de terminar el clic y el formulario se enviaba
                                al llegar al paso 4, mostrando todos los errores. */}
                            {currentStep < 4 ? (
                                <Button
                                    key="next"
                                    type="button"
                                    onClick={nextStep}
                                    disabled={checkingAccounts}
                                    className="w-full sm:w-auto"
                                >
                                    {t('next')}
                                    <ArrowRight className="h-4 w-4 ml-1.5" aria-hidden="true" />
                                </Button>
                            ) : (
                                <Button
                                    key="submit"
                                    type="submit"
                                    disabled={isPending || checkingAccounts || consentOpen}
                                    className="w-full sm:w-auto bg-primary text-primary-foreground font-semibold px-6"
                                >
                                    {isPending || checkingAccounts ? (
                                        <>
                                            <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />
                                            {t('submitting')}
                                        </>
                                    ) : (
                                        <>
                                            <CheckCircle2 className="h-4 w-4 mr-2" aria-hidden="true" />
                                            {t('submit')}
                                        </>
                                    )}
                                </Button>
                            )}
                        </div>
                    </CardFooter>
                </form>
            </Form>
            <ConsentFlow documents={legalDocuments} open={consentOpen} onAccepted={onConsentsAccepted} onDecline={onConsentsDeclined} />
        </Card>
    );
}
