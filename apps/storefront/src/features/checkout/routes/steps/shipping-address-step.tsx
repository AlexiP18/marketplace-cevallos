'use client';

import { useStaleDeploymentHandler } from '@/platform/stale-deployment';
import { useState } from 'react';
import { toast } from 'sonner';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { useForm } from 'react-hook-form';
import { Loader2, Plus } from 'lucide-react';
import { useRouter } from '@/platform/i18n/navigation';
import { useCheckout } from '../checkout-provider';
import { setShippingAddress, createCustomerAddress } from '../actions';
import { AddressDialog, AddressFields, ECUADOR, toAddressInput, type AddressFormData } from './address-form';
import { splitStreet } from '@/lib/street-address.mjs';
import {useTranslations} from 'next-intl';

interface ShippingAddressStepProps {
  onComplete: () => void;
}

export default function ShippingAddressStep({ onComplete }: ShippingAddressStepProps) {
  const t = useTranslations('Checkout');
  const handleStale = useStaleDeploymentHandler();
  const router = useRouter();
  const { addresses, countries, provinces, order, isGuest } = useCheckout();
  // ECOMM-122: solo Ecuador; el nombre sale de Vendure para respetar el idioma.
  const countryName = countries.find(country => country.code === ECUADOR)?.name ?? 'Ecuador';
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(() => {
    if (order.shippingAddress) {
      const matchingAddress = addresses.find(
        (a) =>
          a.streetLine1 === order.shippingAddress?.streetLine1 &&
          a.postalCode === order.shippingAddress?.postalCode
      );
      if (matchingAddress) return matchingAddress.id;
    }
    const defaultAddress = addresses.find((a) => a.defaultShippingAddress);
    return defaultAddress?.id || null;
  });
  const [dialogOpen, setDialogOpen] = useState(addresses.length === 0 && !isGuest);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [useSameForBilling, setUseSameForBilling] = useState(true);

  const getDefaultFormValues = (): Partial<AddressFormData> => {
    const customerFullName = order.customer
      ? `${order.customer.firstName} ${order.customer.lastName}`.trim()
      : '';

    if (isGuest && order.shippingAddress?.streetLine1) {
      return {
        fullName: order.shippingAddress.fullName || customerFullName,
        ...splitStreet(order.shippingAddress.streetLine1),
        streetLine2: order.shippingAddress.streetLine2 || '',
        city: order.shippingAddress.city || '',
        province: order.shippingAddress.province || '',
        postalCode: order.shippingAddress.postalCode || '',
        countryCode: ECUADOR,
        phoneNumber: order.shippingAddress.phoneNumber || order.customer?.phoneNumber || '',
        company: order.shippingAddress.company || '',
      };
    }
    return {
      fullName: customerFullName,
      mainStreet: '',
      countryCode: ECUADOR,
      phoneNumber: order.customer?.phoneNumber || '',
    };
  };

  const form = useForm<AddressFormData>({
    defaultValues: getDefaultFormValues()
  });
  const { handleSubmit, reset } = form;

  const handleSelectExistingAddress = async () => {
    if (!selectedAddressId) return;

    setLoading(true);
    setErrorMessage(null);
    try {
      const selectedAddress = addresses.find(a => a.id === selectedAddressId);
      if (!selectedAddress) return;

      await setShippingAddress({
        fullName: selectedAddress.fullName || '',
        company: selectedAddress.company || '',
        streetLine1: selectedAddress.streetLine1,
        streetLine2: selectedAddress.streetLine2 || '',
        city: selectedAddress.city || '',
        province: selectedAddress.province || '',
        postalCode: selectedAddress.postalCode || '',
        countryCode: selectedAddress.country.code,
        phoneNumber: selectedAddress.phoneNumber || '',
      }, useSameForBilling);

      router.refresh();
      onComplete();
    } catch (error) {
      if (handleStale(error)) return;
      console.error('Error setting address:', error);
      const message = `${t('addressSetError')}${error instanceof Error && error.message ? `: ${error.message}` : ''}`;
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const onSaveNewAddress = async (data: AddressFormData) => {
    setSaving(true);
    setErrorMessage(null);
    try {
      const newAddress = await createCustomerAddress(toAddressInput(data));
      setDialogOpen(false);
      reset(getDefaultFormValues());
      router.refresh();
      setSelectedAddressId(newAddress.id);
    } catch (error) {
      if (handleStale(error)) return;
      console.error('Error creating address:', error);
      const message = `${t('addressCreateError')}${error instanceof Error && error.message ? `: ${error.message}` : ''}`;
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const onSubmitGuestAddress = async (data: AddressFormData) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      await setShippingAddress(toAddressInput(data), useSameForBilling);
      router.refresh();
      onComplete();
    } catch (error) {
      if (handleStale(error)) return;
      console.error('Error setting address:', error);
      const message = `${t('addressSetError')}${error instanceof Error && error.message ? `: ${error.message}` : ''}`;
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  if (isGuest) {
    return (
      <div className="space-y-6">
        {errorMessage && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}
        <form onSubmit={handleSubmit(onSubmitGuestAddress)}>
          <AddressFields form={form} provinces={provinces} countryName={countryName} disabled={loading} required/>

            <div className="flex items-center space-x-2 mt-4">
              <Checkbox
                id="same-billing-guest"
                checked={useSameForBilling}
                onCheckedChange={(checked) => setUseSameForBilling(checked === true)}
              />
              <label
                htmlFor="same-billing-guest"
                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
              >
                {t('useSameForBilling')}
              </label>
            </div>

            <Button type="submit" disabled={loading} className="w-full mt-4">
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t('continue')}
            </Button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {addresses.length > 0 && (
        <div className="space-y-4">
          <h3 className="font-semibold">{t('selectSavedAddress')}</h3>
          <RadioGroup value={selectedAddressId || ''} onValueChange={setSelectedAddressId}>
            {addresses.map((address) => (
              <div key={address.id} className="flex items-start space-x-3">
                <RadioGroupItem value={address.id} id={address.id} className="mt-1" />
                <Label htmlFor={address.id} className="flex-1 cursor-pointer">
                  <Card className="p-4">
                    <div className="leading-tight space-y-0">
                      <p className="font-medium">{address.fullName}</p>
                      {address.company && <p className="text-sm text-muted-foreground">{address.company}</p>}
                      <p className="text-sm text-muted-foreground">
                        {address.streetLine1}
                        {address.streetLine2 && `, ${address.streetLine2}`}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {address.city}, {address.province} {address.postalCode}
                      </p>
                      <p className="text-sm text-muted-foreground">{address.country.name}</p>
                      <p className="text-sm text-muted-foreground">{address.phoneNumber}</p>
                    </div>
                  </Card>
                </Label>
              </div>
            ))}
          </RadioGroup>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="same-billing"
              checked={useSameForBilling}
              onCheckedChange={(checked) => setUseSameForBilling(checked === true)}
            />
            <label
              htmlFor="same-billing"
              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
            >
              {t('useSameForBilling')}
            </label>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button
              onClick={handleSelectExistingAddress}
              disabled={!selectedAddressId || loading}
              className="flex-1"
            >
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t('continueWithSelected')}
            </Button>

            <Button type="button" variant="outline" onClick={() => setDialogOpen(true)}>
              <Plus className="size-4" aria-hidden="true" />{t('addNewAddress')}
            </Button>
          </div>
        </div>
      )}

      {addresses.length === 0 && (
        <Button type="button" className="w-full" onClick={() => setDialogOpen(true)}>
          <Plus className="size-4" aria-hidden="true" />{t('addShippingAddress')}
        </Button>
      )}

      {/* ECOMM-122: un solo modal, con cabecera y pie fijos, para la primera dirección y las siguientes. */}
      {errorMessage && !dialogOpen && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}
      <AddressDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (open) setErrorMessage(null);
          setDialogOpen(open);
        }}
        title={addresses.length ? t('addNewAddress') : t('addShippingAddress')}
        description={addresses.length ? t('addNewAddressDescription') : t('addShippingAddressDescription')}
        saving={saving}
        onSubmit={handleSubmit(onSaveNewAddress)}
      >
        {errorMessage && dialogOpen && (
          <Alert variant="destructive" role="alert" className="mb-4">
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}
        <AddressFields form={form} provinces={provinces} countryName={countryName} disabled={saving} />
      </AddressDialog>
    </div>
  );
}
