/** Geometry of the mark. Isometric axes meet at the centre (48, 48); each face holds three parallel fibres. */
const S = 40, c = Math.cos(Math.PI / 6), ax: Record<string, [number, number]> = { u: [0, -1], r: [c, 0.5], l: [-c, 0.5] };
const at = (a: string, b: string, s: number, t: number) => `${(48 + S * (ax[a][0] * s + ax[b][0] * t)).toFixed(2)} ${(48 + S * (ax[a][1] * s + ax[b][1] * t)).toFixed(2)}`;
const face = (along: string, across: string) => [0, 1, 2].map((k) => { const t0 = 0.1 + k * 0.31, t1 = t0 + 0.22, s0 = k === 0 ? 0.42 : 0.1; return `M${at(along, across, s0, t0)}L${at(along, across, 1, t0)}L${at(along, across, 1, t1)}L${at(along, across, s0, t1)}Z`; });
export const fibres = [...face('u', 'r'), ...face('r', 'l'), ...face('l', 'u')];
const h = 9.2; export const core = `M48 ${48 - h}L${(48 + h * c).toFixed(2)} ${48 - h / 2}L${(48 + h * c).toFixed(2)} ${48 + h / 2}L48 ${48 + h}L${(48 - h * c).toFixed(2)} ${48 + h / 2}L${(48 - h * c).toFixed(2)} ${48 - h / 2}Z`;
export const svg = (ink: string, hot: string, bg?: string, pad = 0) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${96 + 2 * pad} ${96 + 2 * pad}">${bg ? `<rect x="${-pad}" y="${-pad}" width="${96 + 2 * pad}" height="${96 + 2 * pad}" fill="${bg}"/>` : ''}<g fill="${ink}">${fibres.map((d) => `<path d="${d}"/>`).join('')}</g><path d="${core}" fill="${hot}"/></svg>`;
