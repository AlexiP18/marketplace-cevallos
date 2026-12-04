import { MiddlewareConsumer, NestModule, OnApplicationBootstrap } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigService, I18nService, PluginCommonModule, VendurePlugin } from '@vendure/core';
import { AUTHENTICATION_MESSAGES_ES } from './authentication-messages';
import { administratorPasswordPlugin } from './api/administrator-password.plugin';
import { AdministratorPasswordResolver, administratorPasswordApiExtensions } from './api/administrator-password.resolver';
import { JwtApiMiddleware } from './api/jwt-api.middleware';
import { assetSecurityHeaders } from './asset-headers';
import { RateLimitInterceptor } from './api/rate-limit.interceptor';
import { CustomerPasswordSessionsInterceptor } from './api/customer-password-sessions.interceptor';
import { jwtResponsePlugin } from './api/jwt-response.plugin';
import { AdministratorPasswordService } from './administrator-password.service';
import { AdministratorPasswordResetService } from './administrator-password-reset.service';
import { JwtSessionService } from './jwt-session.service';
import { JwtSessionTokens } from './jwt-token';
import { SECURITY_OPTIONS, SecurityOptions } from './security.options';

@VendurePlugin({
    imports: [PluginCommonModule],
    providers: [JwtApiMiddleware, JwtSessionService, AdministratorPasswordService, AdministratorPasswordResetService, { provide: APP_INTERCEPTOR, useClass: RateLimitInterceptor }, { provide: APP_INTERCEPTOR, useClass: CustomerPasswordSessionsInterceptor }, { provide: SECURITY_OPTIONS, useFactory: () => SecurityPlugin.options }],
    configuration: config => {
        config.authOptions.tokenMethod = 'bearer';
        // Auditoría S2: antes que el servidor de assets, para que sus respuestas salgan con estas cabeceras.
        config.apiOptions.middleware.unshift({ route: 'assets', handler: assetSecurityHeaders });
        config.apiOptions.apolloServerPlugins.push(jwtResponsePlugin(config.authOptions.authTokenHeaderKey), administratorPasswordPlugin());
        return config;
    },
    dashboard: './dashboard/index.tsx',
    adminApiExtensions: { schema: administratorPasswordApiExtensions, resolvers: [AdministratorPasswordResolver] },
    compatibility: '^3.7.0',
})
export class SecurityPlugin implements NestModule, OnApplicationBootstrap {
    constructor(private config: ConfigService, private i18n: I18nService) {}
    onApplicationBootstrap() {
        this.i18n.addTranslation('es', { errorResult: AUTHENTICATION_MESSAGES_ES });
    }
    configure(consumer: MiddlewareConsumer) {
        const { adminApiPath, shopApiPath } = this.config.apiOptions;
        consumer.apply(JwtApiMiddleware).forRoutes(adminApiPath, shopApiPath);
    }
    static options: SecurityOptions;
    static init(options: SecurityOptions) {
        if (options.production && (!options.publicOrigin || new URL(options.publicOrigin).protocol !== 'https:')) throw new Error('PUBLIC_API_ORIGIN debe indicar el origen HTTPS de producción.');
        if (options.publicOrigin) options.publicOrigin = new URL(options.publicOrigin).origin;
        new JwtSessionTokens(options.secret);
        this.options = options;
        return SecurityPlugin;
    }
}
