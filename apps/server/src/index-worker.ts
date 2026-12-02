import { bootstrapWorker } from '@vendure/core';
import { config, marketplaceWorkerRole } from './vendure-config';
import os from 'node:os';

// ECOMM-182: preparar subórdenes, PDF y correos cede la CPU a la API y al Worker de admisión.
if (marketplaceWorkerRole === 'general') os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL);

bootstrapWorker(config)
    .then(worker => marketplaceWorkerRole === 'admission' ? undefined : worker.startJobQueue())
    .catch(err => {
        console.log(err);
        process.exitCode = 1;
    });
