import { APP_INTERCEPTOR } from '@nestjs/core';
import { PluginCommonModule, ScheduledTask, VendurePlugin } from '@vendure/core';
import gql from 'graphql-tag';

import { MediaPendingDeletion } from './entities/media-pending-deletion.entity';
import { SellerMediaAccount } from './entities/seller-media-account.entity';
import { MEDIA_OPTIONS, MediaOptions } from './media.options';
import { SellerMediaAccountResolver } from './seller-media-account.resolver';
import { SellerMediaAccountService } from './seller-media-account.service';
import { WorkshopStorageQuotaInterceptor } from './workshop-storage-quota.interceptor';
import { WorkshopStorageService } from './workshop-storage.service';

/** Borra cada hora las copias del sistema de fotos ya trasladadas a la cuenta de un taller, pasado su plazo. */
const deleteMovedCopies = new ScheduledTask({
    id: 'media-delete-moved-copies',
    description: 'Borra las copias del sistema de fotos trasladadas a la cuenta de Cloudinary de un taller (ECOMM-103).',
    schedule: cron => cron.every(1).hours(),
    execute: ({ injector }) => injector.get(SellerMediaAccountService).deleteMovedCopies(),
});

/**
 * Imágenes (ECOMM-102/103). El almacenamiento (Cloudinary del sistema o disco, carpeta por taller y normalización)
 * se configura en AssetServerPlugin con `mediaStorageFactory` y `ChannelAssetNamingStrategy`; este plugin añade la
 * cuenta de Cloudinary propia de cada taller, el traslado de las fotos de sus productos y el cupo de imágenes de cada
 * taller en el sistema (ECOMM-105).
 */
@VendurePlugin({
    imports: [PluginCommonModule],
    entities: [SellerMediaAccount, MediaPendingDeletion],
    providers: [
        SellerMediaAccountService,
        WorkshopStorageService,
        { provide: APP_INTERCEPTOR, useClass: WorkshopStorageQuotaInterceptor },
        { provide: MEDIA_OPTIONS, useFactory: () => MediaPlugin.options },
    ],
    adminApiExtensions: {
        schema: gql`
            type SellerCloudinaryStatus {
                available: Boolean!
                workshop: Boolean!
                connected: Boolean!
                cloudName: String
                apiKey: String
                verifiedAt: DateTime
                lastError: String
                lastErrorAt: DateTime
                "Bytes de originales del taller en el sistema (ECOMM-105); Float porque supera Int."
                storageUsedBytes: Float!
                storageQuotaBytes: Float!
            }
            input SellerCloudinaryInput { cloudName: String! apiKey: String! apiSecret: String! }
            extend type Query { currentSellerCloudinary: SellerCloudinaryStatus! }
            extend type Mutation {
                setCurrentSellerCloudinary(input: SellerCloudinaryInput!): SellerCloudinaryStatus!
                removeCurrentSellerCloudinary: SellerCloudinaryStatus!
            }
        `,
        resolvers: [SellerMediaAccountResolver],
    },
    dashboard: './dashboard/index.tsx',
    configuration: config => {
        config.schedulerOptions.tasks.push(deleteMovedCopies);
        return config;
    },
    compatibility: '^3.7.0',
})
export class MediaPlugin {
    static options: MediaOptions;
    static init(options: MediaOptions) {
        this.options = options;
        return MediaPlugin;
    }
}
