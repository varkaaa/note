import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
const out=mkdtempSync(join(tmpdir(),'note-test-'));
try {
 execFileSync(process.platform==='win32'?'tsc.cmd':'tsc',['--strict','--target','ES2020','--module','commonjs','--outDir',out,'src/lib/ical.ts','src/lib/schedule.ts','src/lib/dates.ts','src/lib/types.ts','src/lib/local.ts','src/lib/indicators.ts','src/lib/mospolytech.ts','api/mospolytech.ts','functions/api/mospolytech.ts','src/lib/attendance.ts'],{stdio:'inherit',shell:process.platform==='win32'});
 execFileSync(process.execPath,['tests/schedule.cjs',join(out,'src/lib')],{stdio:'inherit',env:{...process.env,TZ:'UTC'}});
 execFileSync(process.execPath,['tests/indicators.cjs',join(out,'src/lib')],{stdio:'inherit',env:{...process.env,TZ:'UTC'}});
 execFileSync(process.execPath,['tests/polytech.cjs',out],{stdio:'inherit',env:{...process.env,TZ:'Europe/Helsinki'}});
 execFileSync(process.execPath,['tests/attendance.cjs',join(out,'src/lib')],{stdio:'inherit',env:{...process.env,TZ:'UTC'}});
}finally{rmSync(out,{recursive:true,force:true});}
