'use client';

import {useStaleDeploymentHandler} from '@/platform/stale-deployment';
import {useEffect, useMemo, useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Loader2, Store, Truck, Users} from 'lucide-react';
import {useLocale, useTranslations} from 'next-intl';
import {Button} from '@/components/ui/button';
import {Card} from '@/components/ui/card';
import {useRouter} from '@/platform/i18n/navigation';
import {toIntlLocale} from '@/platform/i18n/locale-utils';
import {chooseShipping, getShippingQuote, type ShippingChoices, type ShippingOption} from '../shipping-actions';

interface DeliveryStepProps {
  onComplete: () => void;
}

/**
 * Envío del checkout (ECOMM-118): el comprador elige un transportista por cada taller, con el costo según la zona de
 * entrega y el peso de sus pares. Si todos los talleres del carrito tienen envío comunitario, elige uno solo y paga un
 * único envío, que despacha el taller de turno de la rotación (ECOMM-138).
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
    if (selected.community && selected.choices[0]) setCommunityPick(selected.choices[0].carrierId);
    else setPicked(Object.fromEntries(selected.choices.map(choice => [choice.channelId, choice.carrierId])));
  }, [quote.data?.selected]);

  const data = quote.data;
  const community = data?.mode === 'COMMUNITY';
  const choices: ShippingChoices | null = useMemo(() => {
    if (!data) return null;
    if (community) {
      // El taller que despacha se asigna al reservar; el servidor solo usa el transportista.
      const channelId = data.groups[0]?.channelId;
      return channelId && communityPick ? {community: true, choices: [{channelId, carrierId: communityPick}]} : null;
    }
    const list = data.groups.map(group => ({channelId: group.channelId, carrierId: picked[group.channelId] ?? ''}));
    return list.every(choice => choice.carrierId) ? {community: false, choices: list} : null;
  }, [data, community, communityPick, picked]);
  const total = !data || !choices ? null : community
    ? data.community?.options.find(option => option.carrierId === communityPick)?.price ?? null
    : data.groups.reduce((sum, group) => sum + (group.options.find(option => option.carrierId === picked[group.channelId])?.price ?? 0), 0);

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
      {community ? (
        <Card className="space-y-3 p-4" data-shipping-mode="community">
          <p className="flex items-center gap-2 font-semibold"><Users className="size-5 text-primary" aria-hidden="true"/>{t('communityTitle')}</p>
          <p className="text-sm text-muted-foreground">{t('communityBody', {workshops: data.groups.map(group => group.workshop).join(', '), weight: data.community?.weightKg ?? 0})}</p>
          {data.community?.options.length
            ? <div className="space-y-2" role="radiogroup" aria-label={t('communityTitle')}>
                {data.community.options.map(option => {
                  const value = option.carrierId;
                  return optionRow(option, 'community-shipping', value, communityPick === value, () => setCommunityPick(value), t('consolidatedByTurn'));
                })}
              </div>
            : <p role="alert" className="text-sm text-destructive">{t('shippingNoCarrier')}</p>}
        </Card>
      ) : data.groups.map(group => (
        <Card key={group.channelId} className="space-y-3 p-4" data-shipping-group={group.channelId}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="flex items-center gap-2 font-semibold"><Store className="size-4 text-primary" aria-hidden="true"/>{t('shippingFrom', {workshop: group.workshop})}</p>
            <p className="text-xs text-muted-foreground">{t('shippingWeightZone', {weight: group.weightKg, zone: group.zone ? t(`zones.${group.zone}` as 'zones.LOCAL') : group.zoneLabel})}</p>
          </div>
          {group.options.length
            ? <div className="space-y-2" role="radiogroup" aria-label={t('shippingFrom', {workshop: group.workshop})}>
                {group.options.map(option => optionRow(option, `shipping-${group.channelId}`, option.carrierId, picked[group.channelId] === option.carrierId,
                  () => setPicked(current => ({...current, [group.channelId]: option.carrierId}))))}
              </div>
            : <p role="alert" className="text-sm text-destructive">{t('shippingNoCarrier')}</p>}
        </Card>
      ))}
      {!community && data.groups.length > 1 && <p className="flex items-start gap-2 text-xs text-muted-foreground"><Truck className="mt-0.5 size-4 shrink-0" aria-hidden="true"/>{t('perWorkshopNote')}</p>}
      {total !== null && <p className="flex justify-between border-t pt-3 font-semibold"><span>{t('shippingTotal')}</span><span className="tabular-nums">{money(total)}</span></p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button onClick={handleContinue} disabled={!choices || submitting} className="w-full">
        {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
        {t('continueToPayment')}
      </Button>
    </div>
  );
}
