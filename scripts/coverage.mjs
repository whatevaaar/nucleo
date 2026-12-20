import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

// Count declared functions, including ones absent from every worker's V8 report.
const path = 'src/duelo/engine.ts';
const source = ts.createSourceFile(path, readFileSync(path,'utf8'), ts.ScriptTarget.Latest);
const names = source.statements.filter(ts.isFunctionDeclaration).map(fn => fn.name.text);
const directory = mkdtempSync(join(tmpdir(),'nucleo-v8-'));
try {
  const run = spawnSync(process.execPath,['node_modules/vitest/vitest.mjs','run'],{
    env:{...process.env,NODE_V8_COVERAGE:directory},stdio:'inherit',
  });
  if (run.status !== 0) throw run.error ?? new Error('Falló Vitest');
  const hit = new Set();
  for (const file of readdirSync(directory)) {
    if (!file.endsWith('.json')) continue;
    const {result} = JSON.parse(readFileSync(join(directory,file),'utf8'));
    for (const script of result) {
      if (script.url !== pathToFileURL(path).href) continue;
      for (const fn of script.functions)
        if (fn.ranges[0].count > 0) hit.add(fn.functionName);
    }
  }
  const missing = names.filter(name => !hit.has(name));
  console.log(path, '· funciones ejecutadas', names.length-missing.length, '/', names.length);
  if (!names.length || missing.length) throw new Error('Sin cubrir en el motor · '+missing.join(', '));
} finally {
  rmSync(directory,{recursive:true,force:true});
}
