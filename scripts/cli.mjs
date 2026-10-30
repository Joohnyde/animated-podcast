import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';import path from 'node:path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const r=spawnSync(process.execPath,['--import','tsx','scripts/engine.ts',...process.argv.slice(2)],{cwd:root,stdio:'inherit'});if(r.error)console.error(r.error);process.exit(r.status??1);
