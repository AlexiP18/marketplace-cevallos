import { Inject, Injectable, OnModuleInit, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { Permission, ProcessContext, RequestContext, UserInputError, ForbiddenError } from '@vendure/core';
import { Queue, Worker } from 'bullmq';
import { mkdir, readdir, stat, unlink } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { MARKETPLACE_OPTIONS, MarketplaceOptions } from './marketplace.options';
import { jobContext } from './job-context';
import { LabelPdfService } from '../labeling/services/label-pdf.service';
import { LabelCodeService, type LabelPrintPlan } from '../labeling/services/label-code.service';
import { StatisticsExportService } from '../statistics/services/statistics-export.service';

@Injectable()
export class MarketplaceFileService implements OnModuleInit, OnApplicationBootstrap, OnApplicationShutdown {
    private queue: Queue;
    private worker?: Worker;
    private cleanupTimer?: ReturnType<typeof setInterval>;
    constructor(private process: ProcessContext, private labelPdf: LabelPdfService, private reports: StatisticsExportService, @Inject(MARKETPLACE_OPTIONS) private options: MarketplaceOptions, private labelCodes: LabelCodeService) {}
    async onModuleInit() {
        await mkdir(this.options.privateFiles, { recursive: true, mode: 0o700 });
        this.queue = new Queue('marketplace-files', { connection: this.options.redisProducer ?? this.options.redis, prefix: this.options.queuePrefix, defaultJobOptions: { removeOnComplete: { age: 86400 }, removeOnFail: { age: 86400 } } });
        await this.queue.setGlobalConcurrency(1);
    }
    async onApplicationBootstrap() {
        if (!this.process.isWorker || this.options.workerRole==='admission') return;
        this.worker = new Worker('marketplace-files', async job => {
            if (job.name === 'labels' && !job.data.input.batchCode) {
                job.data.input.batchCode = randomUUID();
                await job.updateData(job.data);
            }
            const ctx = RequestContext.deserialize(job.data.ctx);
            // ECOMM-142: el avance del PDF de etiquetas se ve en la barra de la vista previa.
            return job.name === 'labels' ? this.labelPdf.build(ctx, job.data.input, percent => job.updateProgress(percent)) : this.reports.build(ctx, job.data.input);
        }, { connection: this.options.redis, prefix: this.options.queuePrefix, concurrency: 1 });
        this.worker.on('error', error => console.error('File worker:', error.message));
        await this.cleanup();
        this.cleanupTimer = setInterval(() => void this.cleanup().catch(error => console.error('File cleanup:', error.message)), 3600000);
    }
    async onApplicationShutdown() { if (this.cleanupTimer) clearInterval(this.cleanupTimer); await this.worker?.close(); await this.queue?.close(); }
    private async cleanup() {
        for (const name of await readdir(this.options.privateFiles)) {
            if (!/^(etiquetas|informe)-[a-f0-9-]+\.(pdf|xlsx)$/.test(name)) continue;
            const file = path.join(this.options.privateFiles, name);
            if ((await stat(file)).mtimeMs < Date.now() - 86400000) await unlink(file);
        }
    }
    async labels(ctx: RequestContext, input: any) {
        // ECOMM-200: el lote lo decide el servicio de etiquetas: uno nuevo, o el de un ingreso para reimprimir sus QR.
        const batchCode = await this.labelPdf.validate(ctx, input);
        return this.add(ctx, 'labels', { ...input, batchCode });
    }
    async report(ctx: RequestContext, startDate: Date, endDate: Date) {
        return this.add(ctx, 'report', await this.reports.validate(ctx, startDate, endDate));
    }
    private async add(ctx: RequestContext, kind: string, input: any) {
        const job = await this.queue.add(kind, { ctx: jobContext(ctx), input, userId: String(ctx.activeUserId), channelId: String(ctx.channelId) });
        return { id: job.id, state: 'waiting' };
    }
    private async ownedJob(ctx: RequestContext, id: string) {
        const job = await this.queue.getJob(id);
        if (!job || String(ctx.activeUserId) !== job.data.userId || String(ctx.channelId) !== job.data.channelId) throw new ForbiddenError();
        if (job.name === 'labels' && (!ctx.userHasAllPermissions([Permission.ReadCatalog]) || ctx.userHasAllPermissions([Permission.SuperAdmin]))) throw new ForbiddenError();
        if (job.name === 'report' && !ctx.userHasAllPermissions([Permission.ReadOrder, Permission.ReadCatalog])) throw new ForbiddenError();
        return job;
    }
    async status(ctx: RequestContext, id: string) {
        const owned = await this.ownedJob(ctx, id);
        const state = await owned.getState();
        // ECOMM-210: si el trabajo terminó después de leerlo, `owned` aún no tiene el resultado ni el motivo del fallo:
        // se respondía «completado» con `result: null`. Se vuelve a leer cuando ya se sabe que terminó.
        const job = state === 'completed' || state === 'failed' ? await this.queue.getJob(id) ?? owned : owned;
        // ECOMM-223: los códigos del PDF se quedan en el servidor.
        const result = job.returnvalue && typeof job.returnvalue === 'object' ? (({ print: _codes, ...summary }) => summary)(job.returnvalue) : job.returnvalue;
        return { id, state, progress: typeof job.progress === 'number' ? job.progress : 0, message: job.failedReason || null, result, downloadUrl: `${this.options.apiOrigin}/admin-api/marketplace-files/${id}` };
    }
    /**
     * ECOMM-223: «Descargar PDF» o «Imprimir» de un PDF de etiquetas ya generado. Anota sus etiquetas como impresas y
     * registra la impresión una sola vez por PDF; el dashboard descarga o imprime después.
     */
    async confirmLabels(ctx: RequestContext, id: string) {
        await this.ownedJob(ctx, id);
        await this.labelCodes.lockPrintJob(ctx, id);
        const job = await this.ownedJob(ctx, id);
        if (job.name !== 'labels' || await job.getState() !== 'completed') throw new UserInputError('El PDF de etiquetas todavía no está listo.');
        if (job.data.confirmed) throw new UserInputError('Este PDF ya se descargó o se imprimió. Vuelve a abrir las etiquetas desde Bodega.');
        const print = job.returnvalue?.print as LabelPrintPlan | undefined;
        if (!print) throw new UserInputError('Este PDF se generó antes de la última actualización. Vuelve a pedir la vista previa.');
        if (print.reprint && !ctx.userHasAllPermissions([Permission.UpdateSeller])) throw new ForbiddenError();
        await this.labelCodes.confirmPrint(ctx, print);
        await job.updateData({ ...job.data, confirmed: true });
        return { labels: Number(job.returnvalue.labels), reprint: print.reprint };
    }
    async download(ctx: RequestContext, id: string) {
        const job = await this.ownedJob(ctx, id);
        if (await job.getState() !== 'completed') throw new UserInputError('El archivo todavía se está generando.');
        const result = job.returnvalue;
        const filePath = path.join(this.options.privateFiles, path.basename(result.name));
        await stat(filePath);
        return { path: filePath, type: job.name === 'labels' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', name: result.name };
    }
}
