'use client';

import { useEffect, useMemo, useRef, useState, useTransition, type FocusEvent, type FormEvent } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useForm, type FieldErrors } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Form } from '@/components/ui/form';
import { registerSellerAction } from './actions';
import { useRouter } from '@/platform/i18n/navigation';
import { composeStreet } from '@/lib/street-address.mjs';
import type { LegalDocument } from '@/features/legal/types';
import { ConsentFlow } from './registration/consent-flow';
import { PendingApprovalCard } from './pending-approval-card';
import { LegalConsentInput, RegisteredSellerProfile, RegisterSellerInput } from './types';
import { followBusinessName } from './registration/slug';
import { FIELD_LABEL_KEYS, SOCIAL_LABELS, clock, orderedErrors, plainLabel, rateLimitWait, serverErrorField, shouldRevalidateOnBlur, stepOfField, type FieldError } from './registration/form-errors';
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
    Clock,
} from 'lucide-react';

/** Campos que valida cada paso antes de avanzar; el paso 4 se valida al enviar. */
const STEP_FIELDS: Record<number, Array<keyof SellerFormData>> = {
    1: ['businessName', 'slug', 'addressMain', 'addressNumber', 'addressCross', 'addressMaps', 'businessContactPhone', 'socialWhatsapp', 'socialInstagram', 'socialFacebook', 'socialTiktok', 'socialWebsite'],
    2: ['ruc', 'taxContactPhone', 'regimenSri'],
    3: ['firstName', 'lastName', 'emailAddress', 'password', 'confirmPassword', 'adminContactPhone'],
};

const DEFAULT_VALUES: SellerFormData = {
    businessName: '',
    slug: '',
    addressMain: '',
    addressNumber: '',
    addressCross: '',
    addressMaps: '',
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
    // ECOMM-192: campo al que se lleva la pantalla cuando su paso ya está a la vista, y espera del límite de intentos.
    const stepsRef = useRef<HTMLDivElement>(null);
    const [focusTarget, setFocusTarget] = useState<{ field: string | null; token: number } | null>(null);
    const [rateLimit, setRateLimit] = useState<{ until: number | null; minutes: number | null } | null>(null);
    const [now, setNow] = useState(() => Date.now());

    // Current step in the multi-step form (1 to 4)
    const [currentStep, setCurrentStep] = useState<number>(1);
    const reduced = useReducedMotion();

    const form = useForm<SellerFormData>({
        resolver: zodResolver(schema),
        defaultValues: DEFAULT_VALUES,
    });

    /** ECOMM-197: valores que el servidor rechazó, por campo; su error se conserva hasta que el valor cambie. */
    const serverRejected = useRef(new Map<string, { value: unknown }>());
    const rememberRejected = (field: keyof SellerFormData) => serverRejected.current.set(field, { value: form.getValues(field) });
    /** ECOMM-197: al salir de un campo con error se vuelve a validar; si ya se corrigió, el mensaje se quita. */
    const revalidateOnBlur = (event: FocusEvent<HTMLElement>) => {
        const name = (event.target as HTMLElement).closest('[data-field]')?.getAttribute('data-field') as keyof SellerFormData | null | undefined;
        if (!name) return;
        if (!shouldRevalidateOnBlur(Boolean(form.getFieldState(name).error), form.getValues(name), serverRejected.current.get(name))) return;
        serverRejected.current.delete(name);
        void form.trigger(name);
    };


    /**
     * ECOMM-192: el identificador sigue al nombre comercial al escribirlo, editarlo, pegarlo o borrarlo. Si se escribió
     * otro identificador a mano, se respeta hasta que se vacíe.
     */
    const handleBusinessNameChange = (val: string) => {
        const currentSlug = form.getValues('slug');
        const nextSlug = followBusinessName(form.getValues('businessName'), val, currentSlug);
        form.setValue('businessName', val, { shouldDirty: true, shouldValidate: Boolean(form.formState.errors.businessName) });
        if (nextSlug !== currentSlug) form.setValue('slug', nextSlug, { shouldDirty: true, shouldValidate: Boolean(form.formState.errors.slug) });
    };

    /** Lleva la pantalla al paso del campo; el efecto de abajo le da el foco cuando el paso ya se muestra. */
    const goToField = (field: string | null, step: number) => {
        setCurrentStep(step);
        setFocusTarget({ field, token: Date.now() });
    };

    useEffect(() => {
        if (!focusTarget) return;
        let frame = 0;
        let tries = 0;
        // El paso nuevo aparece tras la salida animada del anterior: se busca el campo cuadro a cuadro, solo en el paso visible.
        const find = () => {
            const scope = stepsRef.current?.querySelector(`[data-step="${currentStep}"]`);
            const target = focusTarget.field ? scope?.querySelector(`[data-field="${focusTarget.field}"]`) : scope?.querySelector('[aria-invalid="true"]');
            const control = target && (target.matches('input, select, textarea, button')
                ? target
                : target.querySelector('input:not([type="hidden"]), select, textarea, button, [tabindex]:not([tabindex="-1"])'));
            if (control instanceof HTMLElement) {
                control.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
                control.focus({ preventScroll: true });
                setFocusTarget(null);
                return;
            }
            if (++tries < 90) frame = requestAnimationFrame(find);
            else setFocusTarget(null);
        };
        frame = requestAnimationFrame(find);
        return () => cancelAnimationFrame(frame);
    }, [focusTarget, currentStep, reduced]);

    // ECOMM-192: cuenta regresiva del límite de intentos; al terminar, el botón vuelve a enviar.
    useEffect(() => {
        if (!rateLimit?.until) return;
        const timer = window.setInterval(() => {
            const current = Date.now();
            setNow(current);
            if (current >= (rateLimit.until ?? 0)) window.clearInterval(timer);
        }, 1000);
        return () => window.clearInterval(timer);
    }, [rateLimit?.until]);
    const waitSeconds = rateLimit?.until ? Math.max(0, Math.ceil((rateLimit.until - now) / 1000)) : 0;

    const fieldLabel = (field: string) => {
        if (SOCIAL_LABELS[field]) return SOCIAL_LABELS[field];
        const key = FIELD_LABEL_KEYS[field];
        const label = key ? plainLabel(t(key)) : field;
        return field.startsWith('secondary') ? t('secondaryFieldLabel', { label }) : label;
    };

    /** ECOMM-192: aviso en la esquina superior derecha con los campos que fallan; cada uno lleva a su campo. */
    const showErrorToast = (list: FieldError[], title: string) => {
        toast.error(title, {
            id: 'seller-registration-errors',
            position: 'top-right',
            duration: 10000,
            description: (
                <ul className="mt-1 space-y-1" data-registration-error-toast>
                    {list.slice(0, 4).map(item => (
                        <li key={item.field}>
                            <button
                                type="button"
                                className="min-h-6 text-left underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                                onClick={() => goToField(item.field, item.step)}
                            >
                                <span className="font-medium">{t('stepShort', { step: item.step })} · {fieldLabel(item.field)}:</span>{' '}
                                {item.message}
                            </button>
                        </li>
                    ))}
                    {list.length > 4 && <li>{t('errorToastMore', { count: list.length - 4 })}</li>}
                </ul>
            ),
        });
    };

    const validateStep = async (step: number) => form.trigger(STEP_FIELDS[step] ?? []);

    /**
     * Al enviar con errores, vuelve al paso del primer error para que el mensaje se vea (ECOMM-95). ECOMM-192: además
     * muestra un aviso arriba a la derecha con los campos que fallan y lleva el foco al primero.
     */
    const onInvalid = (errors: FieldErrors<SellerFormData>) => {
        const list = orderedErrors(errors as Record<string, { message?: unknown }>, STEP_FIELDS);
        if (!list.length) return;
        showErrorToast(list, t('errorToastTitle', { count: list.length }));
        goToField(list[0]!.field, list[0]!.step);
    };

    const nextStep = async () => {
        const isValid = await validateStep(currentStep);
        if (isValid) {
            setCurrentStep((prev) => Math.min(prev + 1, 4));
            window.scrollTo({ top: 150, behavior: reduced ? 'auto' : 'smooth' });
        } else {
            // ECOMM-192: el primer campo con error del paso puede quedar arriba de la pantalla; se lleva allí.
            goToField(null, currentStep);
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
     * Con el formulario válido se abren los documentos legales. Si ya se aceptaron en esta visita (por ejemplo, tras
     * corregir un error del servidor), no se repiten. ECOMM-176 (auditoría B3): la tienda ya no consulta antes si la
     * cuenta bancaria o la calificación JNDA son de otro taller; lo comprueba el registro, que tiene su propio límite.
     */
    const onValid = async (data: SellerFormData) => {
        // ECOMM-192: durante la espera del límite de intentos, Enter tampoco envía.
        if (waitSeconds > 0) return;
        setServerError(null);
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
                        // ECOMM-195: enlace de Google Maps del local; la página del taller lo muestra.
                        googleMaps: data.addressMaps?.trim() || undefined,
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
                const message = result.error || result.message || t('serverErrorFallback');
                // ECOMM-192: el límite de intentos no es un error de datos: se espera y los datos se conservan.
                const wait = rateLimitWait(message, result.retryAfterSeconds);
                if (wait !== null) {
                    const minutes = wait > 0 ? Math.max(1, Math.ceil(wait / 60)) : null;
                    setServerError(null);
                    setNow(Date.now());
                    setRateLimit({ until: wait > 0 ? Date.now() + wait * 1000 : null, minutes });
                    toast.warning(t('rateLimitTitle'), {
                        id: 'seller-registration-errors',
                        position: 'top-right',
                        duration: 10000,
                        description: minutes ? t('rateLimitWait', { minutes }) : t('rateLimitUnknown'),
                    });
                    return;
                }
                // ECOMM-176: el registro avisa si la calificación JNDA o la cuenta ya son de otro taller; se marca el campo.
                if (/JNDA/.test(message)) {
                    setCurrentStep(2);
                    form.setError('calificacionArtesanalJnda', { message: t('jndaTaken') }, { shouldFocus: true });
                    rememberRejected('calificacionArtesanalJnda');
                } else if (/cuenta bancaria/i.test(message)) {
                    form.setError('primaryAccountNumber', { message: t('bankAccountTaken') }, { shouldFocus: true });
                    rememberRejected('primaryAccountNumber');
                } else {
                    // ECOMM-192: otros errores del servidor sobre un campo (slug en uso, celular repetido, RUC) también lo marcan.
                    const field = serverErrorField(message, data);
                    if (field) { form.setError(field as keyof SellerFormData, { message }); rememberRejected(field as keyof SellerFormData); }
                }
                setServerError(message);
                const field = serverErrorField(message, data);
                if (field) {
                    const step = stepOfField(field, STEP_FIELDS);
                    showErrorToast([{ field, step, message: form.getFieldState(field as keyof SellerFormData).error?.message || message }], t('serverErrorTitle'));
                    goToField(field, step);
                } else {
                    toast.error(t('serverErrorTitle'), { id: 'seller-registration-errors', position: 'top-right', duration: 10000, description: message });
                    window.scrollTo({ top: 150, behavior: reduced ? 'auto' : 'smooth' });
                }
                return;
            }

            setRateLimit(null);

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
                    <CardContent ref={stepsRef} className="p-6 sm:p-8 space-y-6" onBlur={revalidateOnBlur}>
                        {rateLimit && (
                            <Alert className="border-amber-500/50 bg-amber-500/10" data-rate-limit>
                                <Clock className="h-4 w-4" aria-hidden="true" />
                                <AlertTitle>{t('rateLimitTitle')}</AlertTitle>
                                <AlertDescription>
                                    {waitSeconds > 0 || !rateLimit.until
                                        ? (rateLimit.minutes ? t('rateLimitWait', { minutes: rateLimit.minutes }) : t('rateLimitUnknown'))
                                        : t('rateLimitReady')}
                                </AlertDescription>
                            </Alert>
                        )}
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
                                data-step={currentStep}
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
                                    disabled={isPending || checkingAccounts || consentOpen || waitSeconds > 0}
                                    className="w-full sm:w-auto bg-primary text-primary-foreground font-semibold px-6"
                                >
                                    {waitSeconds > 0 ? (
                                        <>
                                            <Clock className="h-4 w-4 mr-2" aria-hidden="true" />
                                            {t('retryIn', { time: clock(waitSeconds) })}
                                        </>
                                    ) : isPending || checkingAccounts ? (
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
