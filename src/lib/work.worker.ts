import { crossValidate, finalTest, prepare } from '../engine/workbench.ts';
onmessage = ({ data: m }: MessageEvent) => {
  try { const p = prepare(m.table, m.setup), pg = (f: number, label: string) => postMessage({ type: 'progress', f, label });
    if (m.type === 'cv') postMessage({ type: 'cv', rows: crossValidate(p, m.setup, pg), warnings: p.warnings, classes: p.classes, nTrain: p.train.length, nTest: p.test.length, dropped: p.dropped }); else postMessage({ type: 'test', result: finalTest(p, m.setup, m.model), classes: p.classes });
  } catch (e) { postMessage({ type: 'error', message: (e as Error).message }); }
};
