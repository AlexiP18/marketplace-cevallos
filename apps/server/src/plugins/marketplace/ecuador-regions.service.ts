import { Injectable } from '@nestjs/common';
import { Province, RequestContext, TransactionalConnection, TranslatorService } from '@vendure/core';
import { citiesOf } from './ecuador-regions';

/** Provincias de Ecuador habilitadas en Vendure, traducidas y con sus cantones (ECOMM-122). */
@Injectable()
export class EcuadorRegionsService {
    constructor(private connection: TransactionalConnection, private translator: TranslatorService) {}

    async provinces(ctx: RequestContext) {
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
