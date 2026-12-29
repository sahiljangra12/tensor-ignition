import S from '../../research/results/TI-2026-003.json';
const t = (job: string, n: number) => S.rows.find((r) => r.job === job && r.n === n)!.ms;
export const STUDIES = [
  { id: 'ti-2026-001', no: 'TI-2026-001', title: 'What does selecting features too early do to a score?', short: 'Choosing features before cross-validation turned pure noise into 94% accuracy.', status: 'Computed twice, not peer reviewed' },
  { id: 'ti-2026-002', no: 'TI-2026-002', title: 'When does a simple model beat a complex one?', short: 'On a straight-line truth, always, in our tests. On a curved one, up to about 125 rows.', status: 'Computed twice in part, not peer reviewed' },
  { id: 'ti-2026-003', no: 'TI-2026-003', title: 'How far does analysis in a browser go?', short: `Regression on 200,000 rows took ${(t('Linear regression', 200000) / 1000).toFixed(1)} seconds in our test. Grouping half as many took ${(t('Clustering (3 groups)', 100000) / 1000).toFixed(0)}.`, status: 'Measured on one device, not peer reviewed' },
];
