import { Query, Resolver } from '@nestjs/graphql';
import { Ctx, Province, RequestContext, TransactionalConnection, TranslatorService } from '@vendure/core';
import { citiesOf } from './ecuador-regions';

/**
 * Provincias de Ecuador habilitadas en Vendure, con sus cantones, para el formulario de dirección (ECOMM-122).
 * Público: la tienda lo necesita también para invitados.
 */
@Resolver()
export class EcuadorRegionsResolver {
    constructor(private connection: TransactionalConnection, private translator: TranslatorService) {}

    @Query()
    async ecuadorProvinces(@Ctx() ctx: RequestContext) {
        const provinces = await this.connection.getRepository(ctx, Province).find({
            where: { enabled: true, parent: { code: 'EC' } },
            relations: ['translations'],
        });
        return provinces
            .map(province => this.translator.translate(province, ctx))
            .map(province => ({ code: province.code, name: province.name, cities: citiesOf(province.code) }))
            .sort((a, b) => a.name.localeCompare(b.name, 'es'));
    }
}
