'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { Check } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import ContactStep from './steps/contact-step';
import ShippingAddressStep from './steps/shipping-address-step';
import DeliveryStep from './steps/delivery-step';
import PaymentStep from './steps/payment-step';
import ReviewStep from './steps/review-step';
import { ManualPaymentPanel } from './steps/manual-payment-panel';
import { paymentCode, paymentKindOf, type WorkshopPaymentKind } from '../payment-choice.mjs';
import OrderSummary from './order-summary';
import { useCheckout } from './checkout-provider';
import {useTranslations} from 'next-intl';
import {announceReservationChange, ReservationCountdown} from '@/features/orders/reservation-countdown';

type CheckoutStep = 'contact' | 'shipping' | 'delivery' | 'payment' | 'review' | 'pay';

/** ECOMM-123: la reserva sigue al volver al checkout desde otra sección (el contador flotante enlaza aquí). */
const reservationKey = (orderCode: string) => `calzarte:checkout-job:${orderCode}`;
/** ECOMM-156: `kinds`, el medio de cada taller. */
type StoredJob = {jobId: string; kind: WorkshopPaymentKind | null; kinds?: Record<string, WorkshopPaymentKind>};
/** Sin el trabajo de la reserva, las instrucciones salen del pedido activo (ver `waitForReservedOrder` en actions). */
const ACTIVE_ORDER_JOB = 'active-order';
function readStoredJob(orderCode: string): StoredJob | undefined {
  try {
    const stored = JSON.parse(localStorage.getItem(reservationKey(orderCode)) ?? 'null') as StoredJob | null;
    return stored?.jobId ? {
      jobId: String(stored.jobId), kind: paymentKindOf(stored.kind ? paymentCode(stored.kind) : null),
      kinds: Object.fromEntries(Object.entries(stored.kinds ?? {}).flatMap(([code, value]) => { const valid = paymentKindOf(paymentCode(value)); return valid ? [[code, valid]] : []; })),
    } : undefined;
  } catch { return undefined; }
}
function storeJob(orderCode: string, job: StoredJob | undefined) {
  try {
    if (job) localStorage.setItem(reservationKey(orderCode), JSON.stringify(job));
    else localStorage.removeItem(reservationKey(orderCode));
  } catch { /* sin almacenamiento: el pago sigue en esta visita */ }
}

export default function CheckoutFlow() {
  const t = useTranslations('Checkout');
  const reduced = useReducedMotion();
  const { order, isGuest, selectedPaymentMethodCode, setSelectedPaymentMethodCode, workshopPaymentKinds, setWorkshopPaymentKinds } = useCheckout();
  const paymentKind = paymentKindOf(selectedPaymentMethodCode);

  const getStepOrder = (): CheckoutStep[] => {
    if (isGuest) {
      return ['contact', 'shipping', 'delivery', 'payment', 'review', 'pay'];
    }
    return ['shipping', 'delivery', 'payment', 'review', 'pay'];
  };

  const stepOrder = getStepOrder();

  const getInitialState = () => {
    const completed = new Set<CheckoutStep>();
    let current: CheckoutStep = stepOrder[0];

    if (isGuest) {
      if (order.customer?.emailAddress) {
        completed.add('contact');
        current = 'shipping';
      }
    }

    if (order.shippingAddress?.streetLine1 && order.shippingAddress?.country) {
      if (!isGuest || completed.has('contact')) {
        completed.add('shipping');
        current = 'delivery';
      }
    }

    if (order.shippingLines && order.shippingLines.length > 0) {
      if (completed.has('shipping')) {
        completed.add('delivery');
        current = 'payment';
      }
    }

    return { completed, current };
  };

  const initialState = getInitialState();
  const [currentStep, setCurrentStep] = useState<CheckoutStep>(initialState.current);
  const [completedSteps, setCompletedSteps] = useState<Set<CheckoutStep>>(initialState.completed);

  const [jobId, setJobId] = useState<string>();
  // Tras recargar o volver de otra página (o pestaña), se recupera la reserva y se abre el paso «Pago». Si el pedido ya
  // espera el pago pero no hay registro local, el panel funciona igual con el pedido activo (sin la fecha del plazo).
  useEffect(() => {
    const stored = readStoredJob(order.code) ?? (order.state === 'ArrangingPayment' ? {jobId: ACTIVE_ORDER_JOB, kind: null} : undefined);
    if (!stored) return;
    setJobId(stored.jobId);
    if (stored.kind) setSelectedPaymentMethodCode(paymentCode(stored.kind));
    if (stored.kinds) setWorkshopPaymentKinds(stored.kinds);
    setCompletedSteps(prev => new Set([...prev, ...stepOrder.filter(step => step !== 'pay')]));
    setCurrentStep('pay');
  }, [order.code]);

  const handleReserved = (id: string) => {
    storeJob(order.code, {jobId: id, kind: paymentKind, kinds: workshopPaymentKinds});
    setJobId(id);
    setCompletedSteps(prev => new Set([...prev, 'review']));
    setCurrentStep('pay');
  };

  const handleReservationLost = () => {
    storeJob(order.code, undefined);
    setJobId(undefined);
    setCompletedSteps(prev => { const next = new Set(prev); next.delete('review'); return next; });
    setCurrentStep('review');
    announceReservationChange();
  };

  // ECOMM-167: «Editar» en la revisión abre ese paso y lleva la página hasta él (tras la animación del acordeón).
  const editStep = (step: CheckoutStep) => {
    setCurrentStep(step);
    window.setTimeout(() => document.getElementById(`checkout-step-${step}`)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }), 220);
  };

  const handleStepComplete = (step: CheckoutStep) => {
    setCompletedSteps(prev => new Set([...prev, step]));

    const currentIndex = stepOrder.indexOf(step);
    if (currentIndex < stepOrder.length - 1) {
      setCurrentStep(stepOrder[currentIndex + 1]);
    }
  };

  const canAccessStep = (step: CheckoutStep): boolean => {
    const stepIndex = stepOrder.indexOf(step);

    if (stepIndex === 0) return true;
    if (step === 'pay') return Boolean(jobId);
    // Con la reserva hecha, los pasos anteriores quedan de solo lectura en la revisión.

    const previousStep = stepOrder[stepIndex - 1];
    return completedSteps.has(previousStep);
  };

  const getStepNumber = (step: CheckoutStep): number => {
    return stepOrder.indexOf(step) + 1;
  };

  const stepLabels: Record<CheckoutStep, string> = {
    contact: t('steps.contact'),
    shipping: t('steps.address'),
    delivery: t('steps.delivery'),
    payment: t('steps.method'),
    review: t('steps.review'),
    pay: t('steps.payment'),
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-3">
      <div className="min-w-0 lg:col-span-2">
        {/* El contador flotante es global (ECOMM-123): sigue visible en toda la tienda. */}
        <ReservationCountdown orderCode={order.code} activeOrder />
        {/* Step Progress Indicator */}
        <nav className="mb-8 rounded-2xl border bg-card px-3 py-4 sm:px-5" aria-label={t('pageTitle')}>
          {/* Por debajo de 360 px solo el paso actual lleva su nombre a la vista; los demás lo conservan para el lector de pantalla. */}
          <ol className="flex items-center justify-between gap-1 max-[359px]:items-start max-[359px]:gap-0">
            {stepOrder.map((step, index) => (
              <li key={step} className="relative flex items-center flex-1 last:flex-0 max-[359px]:flex-none">
                <button type="button" className="flex min-h-11 min-w-11 flex-col items-center gap-2 rounded-md px-1 py-1 max-[359px]:px-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50" disabled={!canAccessStep(step)} onClick={() => setCurrentStep(step)} aria-current={currentStep === step ? 'step' : undefined}>
                  <div
                    className={`flex items-center justify-center w-9 h-9 rounded-full text-sm font-semibold transition-all duration-300 motion-reduce:transition-none ${
                      completedSteps.has(step)
                        ? 'bg-emerald-700 text-white'
                        : currentStep === step
                        ? 'bg-primary text-primary-foreground ring-4 ring-primary/20'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      <m.span
                        key={completedSteps.has(step) ? 'done' : 'num'}
                        initial={reduced ? false : {scale: 0.78, opacity: 0}}
                        animate={{scale: 1, opacity: 1}}
                        exit={reduced ? undefined : {scale: 0.78, opacity: 0}}
                        transition={{duration: reduced ? 0 : 0.14}}
                        className="inline-flex items-center justify-center"
                      >
                        {completedSteps.has(step) ? (
                          <Check className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          getStepNumber(step)
                        )}
                      </m.span>
                    </AnimatePresence>
                  </div>
                  <span className={`text-xs font-medium ${
                    completedSteps.has(step) || currentStep === step
                      ? 'text-primary'
                      : 'text-muted-foreground'
                  } ${currentStep === step ? '' : 'max-[359px]:sr-only'}`}>
                    {stepLabels[step]}
                  </span>
                </button>
                {index < stepOrder.length - 1 && (
                  <div className="flex-1 mx-1 mb-5 max-[359px]:hidden sm:mx-2" aria-hidden="true">
                    <div className={`h-0.5 w-full transition-colors duration-300 motion-reduce:transition-none ${
                      completedSteps.has(step) ? 'bg-primary' : 'bg-muted'
                    }`} />
                  </div>
                )}
              </li>
            ))}
          </ol>
        </nav>

        <Accordion
          value={[currentStep]}
          onValueChange={(value) => {
            const step = value[0] as CheckoutStep | undefined;
            if (step && canAccessStep(step)) {
              setCurrentStep(step);
            }
          }}
          className="space-y-4"
        >
          {isGuest && (
            <AccordionItem id="checkout-step-contact" value="contact" className="scroll-mt-28 border rounded-2xl bg-card px-4 sm:px-6">
              <AccordionTrigger className="items-center hover:no-underline">
                <div className="flex items-center gap-3">
                  <div className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-semibold ${
                    completedSteps.has('contact')
                      ? 'bg-emerald-700 text-white'
                      : currentStep === 'contact'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground'
                  }`}>
                    {completedSteps.has('contact') ? <Check className="size-4" aria-hidden="true"/> : getStepNumber('contact')}
                  </div>
                  <span className="text-lg font-semibold">{t('contactInformation')}</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pt-4">
                <ContactStep
                  onComplete={() => handleStepComplete('contact')}
                />
              </AccordionContent>
            </AccordionItem>
          )}

          <AccordionItem
            id="checkout-step-shipping"
            value="shipping"
            className="scroll-mt-28 border rounded-2xl bg-card px-4 sm:px-6"
            disabled={!canAccessStep('shipping')}
          >
            <AccordionTrigger
              className="items-center hover:no-underline"
              disabled={!canAccessStep('shipping')}
            >
              <div className="flex items-center gap-3">
                <div className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-semibold ${
                  completedSteps.has('shipping')
                    ? 'bg-emerald-700 text-white'
                    : currentStep === 'shipping'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground'
                }`}>
                  {completedSteps.has('shipping') ? <Check className="size-4" aria-hidden="true"/> : getStepNumber('shipping')}
                </div>
                <span className="text-lg font-semibold">{t('shippingAddress')}</span>
              </div>
            </AccordionTrigger>
            <AccordionContent className="pt-4">
              <ShippingAddressStep
                onComplete={() => handleStepComplete('shipping')}
              />
            </AccordionContent>
          </AccordionItem>

          <AccordionItem
            id="checkout-step-delivery"
            value="delivery"
            className="scroll-mt-28 border rounded-2xl bg-card px-4 sm:px-6"
            disabled={!canAccessStep('delivery')}
          >
            <AccordionTrigger
              className="items-center hover:no-underline"
              disabled={!canAccessStep('delivery')}
            >
              <div className="flex items-center gap-3">
                <div className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-semibold ${
                  completedSteps.has('delivery')
                    ? 'bg-emerald-700 text-white'
                    : currentStep === 'delivery'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground'
                }`}>
                  {completedSteps.has('delivery') ? <Check className="size-4" aria-hidden="true"/> : getStepNumber('delivery')}
                </div>
                <span className="text-lg font-semibold">{t('deliveryMethod')}</span>
              </div>
            </AccordionTrigger>
            <AccordionContent className="pt-4">
              <DeliveryStep
                onComplete={() => handleStepComplete('delivery')}
              />
            </AccordionContent>
          </AccordionItem>

          <AccordionItem
            id="checkout-step-payment"
            value="payment"
            className="scroll-mt-28 border rounded-2xl bg-card px-4 sm:px-6"
            disabled={!canAccessStep('payment')}
          >
            <AccordionTrigger
              className="items-center hover:no-underline"
              disabled={!canAccessStep('payment')}
            >
              <div className="flex items-center gap-3">
                <div className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-semibold ${
                  completedSteps.has('payment')
                    ? 'bg-emerald-700 text-white'
                    : currentStep === 'payment'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground'
                }`}>
                  {completedSteps.has('payment') ? <Check className="size-4" aria-hidden="true"/> : getStepNumber('payment')}
                </div>
                <span className="text-lg font-semibold">{t('paymentMethod')}</span>
              </div>
            </AccordionTrigger>
            <AccordionContent className="pt-4">
              <PaymentStep
                onComplete={() => handleStepComplete('payment')}
              />
            </AccordionContent>
          </AccordionItem>

          <AccordionItem
            id="checkout-step-review"
            value="review"
            className="scroll-mt-28 border rounded-2xl bg-card px-4 sm:px-6"
            disabled={!canAccessStep('review')}
          >
            <AccordionTrigger
              className="items-center hover:no-underline"
              disabled={!canAccessStep('review')}
            >
              <div className="flex items-center gap-3">
                {/* ECOMM-133: con la reserva hecha y el paso 5 abierto, la revisión queda completada como los anteriores. */}
                <div className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-semibold ${
                  completedSteps.has('review')
                    ? 'bg-emerald-700 text-white'
                    : currentStep === 'review'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground'
                }`}>
                  {completedSteps.has('review') ? <Check className="size-4" aria-hidden="true"/> : getStepNumber('review')}
                </div>
                <span className="text-lg font-semibold">{t('reviewAndPlaceOrder')}</span>
              </div>
            </AccordionTrigger>
            <AccordionContent className="pt-4">
              <ReviewStep
                onEditStep={editStep}
                onReserved={handleReserved}
                jobId={jobId}
              />
            </AccordionContent>
          </AccordionItem>

          {/* ECOMM-123: paso 5, «Pago»: los datos del medio elegido de cada taller y el contacto por WhatsApp. */}
          <AccordionItem
            id="checkout-step-pay"
            value="pay"
            className="scroll-mt-28 border rounded-2xl bg-card px-4 sm:px-6"
            disabled={!canAccessStep('pay')}
          >
            <AccordionTrigger
              className="items-center hover:no-underline"
              disabled={!canAccessStep('pay')}
            >
              <div className="flex items-center gap-3">
                <div className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-semibold ${
                  currentStep === 'pay'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground'
                }`}>
                  {getStepNumber('pay')}
                </div>
                <span className="text-lg font-semibold">{t('payStepTitle')}</span>
              </div>
            </AccordionTrigger>
            <AccordionContent className="pt-4">
              {jobId && <ManualPaymentPanel jobId={jobId} kind={paymentKind} kinds={workshopPaymentKinds} onReservationLost={handleReservationLost} />}
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </div>

      <div className="lg:col-span-1">
        <OrderSummary />
      </div>
    </div>
  );
}
