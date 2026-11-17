import { Parent, ResolveField, Resolver } from '@nestjs/graphql';
import { declaredWallets } from '../digital-wallets';
import type { PaymentModalities } from '../types';

/** Los perfiles anteriores a ECOMM-95 no guardan billeteras declaradas: se leen como lista vacía. */
@Resolver('PaymentModalities')
export class PaymentModalitiesResolver {
    @ResolveField()
    billeterasDigitales(@Parent() modalities: PaymentModalities) {
        return declaredWallets(modalities?.billeterasDigitales);
    }
}
