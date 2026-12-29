export const base = import.meta.env.BASE_URL.replace(/\/$/, '');
export const url = (p: string) => `${base}${p}`;
export const REPO = 'https://github.com/sahiljangra12/tensor-ignition';
export const PRIMARY: [string, string][] = [['Products', '/products/'], ['Research', '/research/'], ['AI Lab', '/ai-lab/'], ['Models', '/models/'], ['Benchmarks', '/benchmarks/'], ['Developers', '/developer/'], ['Company', '/company/']];
export const FOOT: [string, [string, string][]][] = [
  ['Use', [['AI Lab', '/ai-lab/'], ['Neural network lab', '/neural-lab/'], ['Machine learning workbench', '/machine-learning/'], ['Scientific computing', '/scientific-computing/'], ['Playground', '/playground/'], ['Workflows', '/workflows/']]],
  ['Evidence', [['Research', '/research/'], ['Benchmarks', '/benchmarks/'], ['Evaluate a model', '/evaluation/'], ['Failure observatory', '/failures/'], ['Library', '/library/'], ['Models', '/models/'], ['Training record', '/training/']]],
  ['Build', [['Developers', '/developer/'], ['Datasets', '/datasets/'], ['Open source', '/open-source/'], ['Products', '/products/'], ['Updates', '/updates/']]],
  ['Company', [['About', '/company/'], ['Research calendar', '/calendar/'], ['Responsible AI', '/responsible-ai/'], ['Privacy', '/privacy/'], ['Security', '/security/']]],
];
