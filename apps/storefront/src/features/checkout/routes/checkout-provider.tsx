'use client';

import { createContext, useContext, ReactNode, useState } from 'react';
import type {WorkshopPaymentKind} from '../payment-choice.mjs';
import { CheckoutOrder } from './types';
import type {EcuadorProvince} from '@/features/checkout/countries';

interface CustomerAddress {
  id: string;
  fullName?: string | null;
  company?: string | null;
  streetLine1: string;
  streetLine2?: string | null;
  city?: string | null;
  province?: string | null;
  postalCode?: string | null;
  country: { id: string; code: string; name: string };
  phoneNumber?: string | null;
  defaultShippingAddress?: boolean | null;
  defaultBillingAddress?: boolean | null;
}

interface Country {
  id: string;
  code: string;
  name: string;
}

interface ShippingMethod {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  priceWithTax: number;
}

interface PaymentMethod {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  isEligible: boolean;
  eligibilityMessage?: string | null;
}

interface CheckoutContextType {
  order: CheckoutOrder;
  addresses: CustomerAddress[];
  countries: Country[];
  /** Provincias de Ecuador con sus cantones (ECOMM-122). */
  provinces: EcuadorProvince[];
  shippingMethods: ShippingMethod[];
  paymentMethods: PaymentMethod[];
  selectedPaymentMethodCode: string | null;
  setSelectedPaymentMethodCode: (code: string | null) => void;
  /** ECOMM-156: medio elegido para cada taller, por el código de su canal. */
  workshopPaymentKinds: Record<string, WorkshopPaymentKind>;
  setWorkshopPaymentKinds: (kinds: Record<string, WorkshopPaymentKind>) => void;
  isGuest: boolean;
}

const CheckoutContext = createContext<CheckoutContextType | null>(null);

interface CheckoutProviderProps {
  children: ReactNode;
  order: CheckoutOrder;
  addresses: CustomerAddress[];
  countries: Country[];
  provinces: EcuadorProvince[];
  shippingMethods: ShippingMethod[];
  paymentMethods: PaymentMethod[];
  isGuest: boolean;
}

export function CheckoutProvider({
  children,
  order,
  addresses,
  countries,
  provinces,
  shippingMethods,
  paymentMethods,
  isGuest,
}: CheckoutProviderProps) {
  // ECOMM-123: el medio de pago (transferencia, billetera o PayPal del taller) lo elige siempre el comprador.
  const [selectedPaymentMethodCode, setSelectedPaymentMethodCode] = useState<string | null>(null);
  const [workshopPaymentKinds, setWorkshopPaymentKinds] = useState<Record<string, WorkshopPaymentKind>>({});

  return (
    <CheckoutContext.Provider
      value={{
        order,
        addresses,
        countries,
        provinces,
        shippingMethods,
        paymentMethods,
        selectedPaymentMethodCode,
        setSelectedPaymentMethodCode,
        workshopPaymentKinds,
        setWorkshopPaymentKinds,
        isGuest,
      }}
    >
      {children}
    </CheckoutContext.Provider>
  );
}

export function useCheckout() {
  const context = useContext(CheckoutContext);
  if (!context) {
    throw new Error('useCheckout must be used within CheckoutProvider');
  }
  return context;
}
