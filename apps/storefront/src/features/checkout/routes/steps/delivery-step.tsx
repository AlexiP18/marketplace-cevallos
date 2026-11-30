'use client';

import {useStaleDeploymentHandler} from '@/platform/stale-deployment';
import {useEffect, useMemo, useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Info, Loader2, Store, Truck, Users} from 'lucide-react';
import {useLocale, useTranslations} from 'next-intl';
import {Button} from '@/components/ui/button';
import {Card} from '@/components/ui/card';
import {useRouter} from '@/platform/i18n/navigation';
import {toIntlLocale} from '@/platform/i18n/locale-utils';
import {chooseShipping, getShippingQuote, type ShippingChoices, type ShippingOption} from '../shipping-actions';
import {whatsappPayHref, WhatsappPayLink} from '../../whatsapp-pay-link';

interface DeliveryStepProps {
  onComplete: () => void;
}

/**
 * Envío del checkout (ECOMM-118): el comprador elige un transportista por cada taller, con el costo según la zona de
 * entrega y el peso de sus pares. ECOMM-156: los talleres con envío comunitario (dos o más) van en un solo envío, que
 * despacha el taller de turno (ECOMM-138) o, con la entrega propia, el taller que la hace; los demás, por separado.
 */
export default function DeliveryStep({onComplete}: DeliveryStepProps) {
  const t = useTranslations('Checkout');
  const handleStale = useStaleDeploymentHandler();
  const intlLocale = toIntlLocale(useLocale());
  const router = useRouter();
  const quote = useQuery({queryKey: ['marketplace-shipping'], queryFn: getShippingQuote});
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [communityPick, setCommunityPick] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const money = (cents: number) => (cents / 100).toLocaleString(intlLocale, {style: 'currency', currency: 'USD'});

  useEffect(() => {
    const selected = quote.data?.selected;
    if (!selected) return;
    const communityIds = quote.data?.community?.channelIds ?? [];
    const communityChoice = selected.community ? selected.choices.find(choice => communityIds.includes(choice.channelId)) : undefined;
    if (communityChoice) setCommunityPick(communityChoice.carrierId);
    setPicked(Object.fromEntries(selected.choices.filter(choice => !communityIds.includes(choice.channelId)).map(choice => [choice.channelId, choice.carrierId])));
  }, [quote.data?.selected, quote.data?.community]);

  const data = quote.data;
  // ECOMM-156: los talleres con envío comunitario (dos o más) van juntos; los demás, cada uno por separado.
  const communityGroups = data?.groups.filter(group => group.inCommunity) ?? [];
  const separateGroups = data?.groups.filter(group => !group.inCommunity) ?? [];
  const hasCommunity = Boolean(data?.community && communityGroups.length);
  const choices: ShippingChoices | null = useMemo(() => {
    if (!data) return null;
    if (hasCommunity && !communityPick) return null;
    const separate = separateGroups.map(group => ({channelId: group.channelId, carrierId: picked[group.channelId] ?? ''}));
    if (separate.some(choice => !choice.carrierId)) return null;
    const grouped = hasCommunity ? communityGroups.map(group => ({channelId: group.channelId, carrierId: communityPick})) : [];
    return {community: hasCommunity, choices: [...grouped, ...separate]};
  }, [data, hasCommunity, communityPick, picked]);
  const communityOption = hasCommunity ? data!.community!.options.find(option => option.carrierId === communityPick) ?? null : null;
  // ECOMM-160: con quién hablar del envío comunitario: el taller de turno o, con la entrega propia, el taller que la hace.
  const ownDelivery = communityOption?.kind === 'OWN_DELIVERY' && communityOption.consolidator ? communityOption : null;
  const contact = ownDelivery
    ? {workshop: ownDelivery.consolidator!, whatsapp: ownDelivery.consolidatorWhatsapp ?? null, own: true}
    : data?.community?.turn ? {workshop: data.community.turn.workshop, whatsapp: data.community.turn.whatsapp, own: false} : null;
  const contactHref = contact ? whatsappPayHref(contact.whatsapp, t('communityTurnMessage', {workshop: contact.workshop})) : null;
  // Resumen del costo: el envío comunitario como una sola parte y cada taller por separado con su transportista.
  const parts = !data ? [] : [
    ...(hasCommunity ? [{key: 'community', label: t('shippingPartCommunity', {workshops: communityGroups.map(group => group.workshop).join(', ')}), carrier: communityOption?.name ?? null, price: communityOption?.price ?? null}] : []),
    ...separateGroups.map(group => {
      const option = group.options.find(item => item.carrierId === picked[group.channelId]);
      return {key: group.channelId, label: group.workshop, carrier: option?.name ?? null, price: option?.price ?? null};
    }),
  ];
  const total = choices && parts.every(part => part.price !== null) ? parts.reduce((sum, part) => sum + (part.price ?? 0), 0) : null;
  // Aviso: talleres sin envío comunitario cuando el carrito tiene más de uno.
  const withoutCommunity = data && data.groups.length > 1 ? data.groups.filter(group => !group.communityShipping).map(group => group.workshop) : [];
  const loneCommunity = data && data.groups.length > 1 && !hasCommunity ? data.groups.filter(group => group.communityShipping).map(group => group.workshop) : [];

  const handleContinue = async () => {
    if (!choices) return;
    setSubmitting(true); setError('');
    try {
      await chooseShipping(choices);
      router.refresh();
      onComplete();
    } catch (cause) {
      if (handleStale(cause)) return;
      setError(cause instanceof Error ? cause.message : t('shippingSaveError'));
    } finally {
      setSubmitting(false);
    }
  };

  if (quote.isPending) return <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin"/>{t('shippingLoading')}</p>;
  if (quote.error || !data) return <p role="alert" className="py-6 text-sm text-destructive">{t('shippingLoadError')}</p>;
  if (!data.hasDestination) return <p className="py-6 text-center text-muted-foreground">{t('shippingNeedsAddress')}</p>;

  const optionRow = (option: ShippingOption, name: string, value: string, checked: boolean, onSelect: () => void, extra?: string) => (
    <label key={value} className={`flex cursor-pointer items-center justify-between gap-4 rounded-lg border-2 p-3 transition-colors ${checked ? 'border-primary bg-accent/20' : 'border-border hover:border-muted-foreground/40'}`}>
      <span className="flex min-w-0 items-center gap-3">
        <input type="radio" name={name} value={value} checked={checked} onChange={onSelect} className="size-4 accent-primary"/>
        {option.logo && <img src={`${option.logo.preview}?preset=tiny`} alt="" className="size-8 shrink-0 rounded border bg-white object-contain p-0.5" loading="lazy"/>}
        <span className="min-w-0">
          <span className="block font-medium">{option.name}</span>
          <span className="block text-xs text-muted-foreground">{[option.service, option.days, extra].filter(Boolean).join(' · ')}</span>
        </span>
      </span>
      <span className="shrink-0 font-semibold tabular-nums">{money(option.price)}</span>
    </label>
  );

  return (
    <div className="space-y-6">
      <h3 className="font-semibold">{t('selectShippingMethod')}</h3>
      {(withoutCommunity.length > 0 || loneCommunity.length > 0) && (
        <div role="note" className="space-y-1 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-100" data-community-notice>
          {withoutCommunity.map(workshop => <p key={workshop} className="flex items-start gap-2"><Info className="mt-0.5 size-4 shrink-0" aria-hidden="true"/>{t('noCommunityNotice', {workshop})}</p>)}
          {loneCommunity.length > 0 && <p className="flex items-start gap-2"><Info className="mt-0.5 size-4 shrink-0" aria-hidden="true"/>{t('loneCommunityNotice', {workshops: loneCommunity.join(', ')})}</p>}
        </div>
      )}
      {hasCommunity && (
        <Card className="space-y-3 p-4" data-shipping-mode="community">
          <p className="flex items-center gap-2 font-semibold"><Users className="size-5 text-primary" aria-hidden="true"/>{t('communityTitle')}</p>
          <p className="text-sm text-muted-foreground">{t('communityBody', {workshops: communityGroups.map(group => group.workshop).join(', '), weight: data.community?.weightKg ?? 0})}</p>
          {data.community?.options.length
            ? <div className="space-y-2" role="radiogroup" aria-label={t('communityTitle')}>
                {data.community.options.map(option => {
                  const value = option.carrierId;
                  return optionRow(option, 'community-shipping', value, communityPick === value, () => setCommunityPick(value),
                    option.kind === 'OWN_DELIVERY' && option.consolidator ? t('ownDeliveryBy', {workshop: option.consolidator}) : t('consolidatedByTurn'));
                })}
              </div>
            : <p role="alert" className="text-sm text-destructive">{t('shippingNoCarrier')}</p>}
          {contact && (
            <div className="flex flex-col gap-3 rounded-lg border border-[#0E6F3A]/30 bg-[#0E6F3A]/5 p-3 sm:flex-row sm:items-center sm:justify-between" data-community-turn>
              <div className="min-w-0 text-sm">
                <p className="flex items-center gap-1.5 font-semibold"><Store className="size-4 shrink-0 text-primary" aria-hidden="true"/>{t(contact.own ? 'ownDeliveryContactTitle' : 'communityTurnTitle', {workshop: contact.workshop})}</p>
                <p className="mt-0.5 text-muted-foreground">{t(contact.own ? 'ownDeliveryContactBody' : 'communityTurnBody', {workshop: contact.workshop})}</p>
              </div>
              {contactHref && <WhatsappPayLink href={contactHref} label={t('communityTurnWhatsapp')} className="shrink-0"/>}
            </div>
          )}
        </Card>
      )}
      {separateGroups.map(group => (
        <Card key={group.channelId} className="space-y-3 p-4" data-shipping-group={group.channelId}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="flex items-center gap-2 font-semibold"><Store className="size-4 text-primary" aria-hidden="true"/>{t('shippingFrom', {workshop: group.workshop})}</p>
            <p className="text-xs text-muted-foreground">{t('shippingWeightZone', {weight: group.weightKg, zone: group.zone ? t(`zones.${group.zone}` as 'zones.LOCAL') : group.zoneLabel})}</p>
          </div>
          {hasCommunity && <p className="text-xs text-muted-foreground">{t('separateFromCommunity')}</p>}
          {group.options.length
            ? <div className="space-y-2" role="radiogroup" aria-label={t('shippingFrom', {workshop: group.workshop})}>
                {group.options.map(option => optionRow(option, `shipping-${group.channelId}`, option.carrierId, picked[group.channelId] === option.carrierId,
                  () => setPicked(current => ({...current, [group.channelId]: option.carrierId}))))}
              </div>
            : <p role="alert" className="text-sm text-destructive">{t('shippingNoCarrier')}</p>}
        </Card>
      ))}
      {separateGroups.length > 1 && <p className="flex items-start gap-2 text-xs text-muted-foreground"><Truck className="mt-0.5 size-4 shrink-0" aria-hidden="true"/>{t('perWorkshopNote')}</p>}
      {/* ECOMM-156: costo de cada envío con su transportista, y el total. */}
      {parts.length > 1 && (
        <dl className="space-y-1.5 rounded-lg border bg-muted/30 p-3 text-sm" data-shipping-summary>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('shippingSummaryTitle')}</p>
          {parts.map(part => (
            <div key={part.key} className="flex items-baseline justify-between gap-3">
              <dt className="min-w-0"><span className="font-medium">{part.label}</span>{part.carrier && <span className="text-muted-foreground"> · {part.carrier}</span>}</dt>
              <dd className="shrink-0 tabular-nums">{part.price !== null ? money(part.price) : t('shippingPending')}</dd>
            </div>
          ))}
        </dl>
      )}
      {total !== null && <p className="flex justify-between border-t pt-3 font-semibold"><span>{t('shippingTotal')}</span><span className="tabular-nums">{money(total)}</span></p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button onClick={handleContinue} disabled={!choices || submitting} className="w-full">
        {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
        {t('continueToPayment')}
      </Button>
    </div>
  );
}
