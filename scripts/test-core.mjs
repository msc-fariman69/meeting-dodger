import {execFileSync} from 'node:child_process';
import {readFileSync,rmSync} from 'node:fs';
import {test} from 'node:test';
import {cases} from '../tests/core-cases.mjs';
const out='.core-test';
try {execFileSync('tsc',['src/game/core/simulation.ts','--target','ES2022','--module','ES2022','--strict','--skipLibCheck','--outDir',out],{stdio:'inherit',shell:process.platform==='win32'});const m=await import('../.core-test/simulation.js');const c=JSON.parse(readFileSync('public/assets/game-config.json','utf8'));for(const [name,fn] of cases(m,c))test(name,fn);} finally {rmSync(out,{recursive:true,force:true});}
