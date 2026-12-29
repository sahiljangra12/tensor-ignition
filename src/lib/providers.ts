/** Contract for model providers. No provider is connected: a static site cannot keep a key. A secure service would implement `Provider`. */
export type ErrorKind = 'unavailable' | 'unauthorised' | 'rate-limited' | 'timeout' | 'refused' | 'invalid-request' | 'invalid-response' | 'over-budget';
export class ProviderError extends Error { kind: ErrorKind; retry: boolean; constructor(kind: ErrorKind, message: string) { super(message); this.kind = kind; this.retry = ['unavailable', 'rate-limited', 'timeout'].includes(kind); } }
export type ProviderInfo = { id: string; model: string; inputs: ('text' | 'table-summary' | 'image')[]; contextTokens: number | null; capabilities: string[]; pricePerMillion: { input: number; output: number } | null; privacy: { sendsData: boolean; retention: string }; evaluated: boolean; verified: string | null };
export type Reply = { text: string; provider: string; model: string; ms: number; tokens: { input: number; output: number } | null; costUsd: number | null };
export interface Provider { info: ProviderInfo; available(): Promise<boolean>; complete(prompt: string, signal: AbortSignal): Promise<Omit<Reply, 'ms'>> }
export type Need = { sensitive: boolean; numerical: boolean; inputs: ProviderInfo['inputs']; tokens: number; budgetUsd: number };
/** Numerical work goes to calculators. Private data goes nowhere. Otherwise: evaluated first, then cheapest, within the budget. */
export function route(n: Need, P: Provider[]): { use: 'calculator' | 'none' | Provider; why: string } {
  if (n.numerical) return { use: 'calculator', why: 'Numbers are computed by code, never by a language model.' }; if (n.sensitive) return { use: 'none', why: 'The data are marked private, so nothing is sent.' };
  const cost = (p: Provider) => (p.info.pricePerMillion ? ((p.info.pricePerMillion.input + p.info.pricePerMillion.output) * n.tokens) / 1e6 : null), ok = P.filter((p) => n.inputs.every((i) => p.info.inputs.includes(i)) && (p.info.contextTokens ?? 0) >= n.tokens && cost(p) !== null && cost(p)! <= n.budgetUsd); if (!ok.length) return { use: 'none', why: P.length ? 'No provider fits the task, the context size and the budget. Unknown prices count as too expensive.' : 'No provider is connected.' };
  ok.sort((a, b) => +b.info.evaluated - +a.info.evaluated || cost(a)! - cost(b)!); return { use: ok[0], why: `${ok[0].info.evaluated ? 'Evaluated' : 'Not evaluated'}, estimated cost up to $${cost(ok[0])!.toFixed(4)}.` };
}
/** One provider, a time limit and bounded retries. Never falls back to another provider, since that would send the data twice. */
export async function call(p: Provider, prompt: string, o: { timeoutMs?: number; retries?: number; wait?: (ms: number) => Promise<void> } = {}): Promise<Reply> {
  const wait = o.wait ?? ((ms) => new Promise((r) => setTimeout(r, ms))), max = o.retries ?? 2; if (!prompt.trim()) throw new ProviderError('invalid-request', 'The prompt is empty.');
  for (let i = 0; ; i++) { const c = new AbortController(), T = o.timeoutMs ?? 30000; let timer: ReturnType<typeof setTimeout>; const late = new Promise<never>((_, no) => { timer = setTimeout(() => { c.abort(); no(new ProviderError('timeout', `${p.info.id} did not answer within ${T / 1000} seconds.`)); }, T); });
    try { if (!(await Promise.race([p.available(), late]))) throw new ProviderError('unavailable', `${p.info.id} is not available. No answer was generated.`); const t = performance.now(), r = await Promise.race([p.complete(prompt, c.signal), late]); if (!r || typeof r.text !== 'string' || !r.text) throw new ProviderError('invalid-response', `${p.info.id} returned nothing usable.`); return { ...r, ms: performance.now() - t }; }
    catch (e) { const x = e instanceof ProviderError ? e : new ProviderError('unavailable', `${p.info.id} could not be reached. No answer was generated.`); if (!x.retry || i >= max) throw x; await wait(500 * 2 ** i); } finally { clearTimeout(timer!); } }
}
