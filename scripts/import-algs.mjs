import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
await mkdir('work/bulk-runner',{recursive:true});
await build({entryPoints:['scripts/import-algs.ts'],outfile:'work/bulk-runner/run.mjs',bundle:true,platform:'node',format:'esm',packages:'external'});
await import('../work/bulk-runner/run.mjs');
