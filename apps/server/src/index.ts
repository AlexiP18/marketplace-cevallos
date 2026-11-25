import { bootstrap, runMigrations } from '@vendure/core';
import { migrationConfig } from './migration-config';
import { config } from './vendure-config';

runMigrations(migrationConfig(config))
    .then(() => bootstrap(config))
    .catch(err => {
        console.log(err);
        process.exitCode = 1;
    });
