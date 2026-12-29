/** Dense linear algebra for small problems. Matrices are arrays of rows. */
export type Mat = number[][];
export const T = (A: Mat): Mat => (A.length ? A[0].map((_, j) => A.map((r) => r[j])) : []);
export const eye = (n: number): Mat => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
export const dot = (a: number[], b: number[]) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
export function mul(A: Mat, B: Mat): Mat {
  if (!A.length || !B.length || A[0].length !== B.length) throw new Error(`Cannot multiply ${A.length}×${A[0]?.length ?? 0} by ${B.length}×${B[0]?.length ?? 0}: the inner sizes must match.`);
  const m = B[0].length;
  return A.map((r) => { const o = new Array(m).fill(0); for (let k = 0; k < r.length; k++) { const a = r[k], b = B[k]; if (a !== 0) for (let j = 0; j < m; j++) o[j] += a * b[j]; } return o; });
}
export const mv = (A: Mat, x: number[]) => A.map((r) => dot(r, x));
const square = (A: Mat, what: string) => { if (!A.length || A.some((r) => r.length !== A.length)) throw new Error(`${what} needs a square matrix.`); };

/** LU with partial pivoting. */
function lu(A: Mat) {
  const n = A.length, M = A.map((r) => r.slice()), p = Array.from({ length: n }, (_, i) => i);
  let sign = 1, singular = false;
  const scale = Math.max(...A.flat().map(Math.abs), 0);
  for (let k = 0; k < n; k++) {
    let m = k; for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > Math.abs(M[m][k])) m = i;
    if (Math.abs(M[m][k]) <= scale * n * 2.3e-16) { singular = true; continue; }
    if (m !== k) { [M[m], M[k]] = [M[k], M[m]]; [p[m], p[k]] = [p[k], p[m]]; sign = -sign; }
    for (let i = k + 1; i < n; i++) { const f = (M[i][k] /= M[k][k]); for (let j = k + 1; j < n; j++) M[i][j] -= f * M[k][j]; }
  }
  return { M, p, sign, singular };
}
export function det(A: Mat): number { square(A, 'A determinant'); const { M, sign, singular } = lu(A); return singular ? 0 : M.reduce((s, r, i) => s * r[i], sign); }
export function solve(A: Mat, B: Mat): Mat {
  square(A, 'Solving a system');
  if (B.length !== A.length) throw new Error('The right-hand side needs one row for each equation.');
  const { M, p, singular } = lu(A), n = A.length;
  if (singular) throw new Error('This matrix is singular (determinant zero to machine precision), so there is no unique solution.');
  const X = p.map((i) => B[i].slice());
  for (let c = 0; c < B[0].length; c++) {
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) X[i][c] -= M[i][j] * X[j][c];
    for (let i = n - 1; i >= 0; i--) { for (let j = i + 1; j < n; j++) X[i][c] -= M[i][j] * X[j][c]; X[i][c] /= M[i][i]; }
  }
  return X;
}
export const inverse = (A: Mat) => solve(A, eye(A.length));

/** Householder QR least squares. `rank` is smaller than the number of columns when columns are collinear. */
export function lstsq(X: Mat, y: number[]): { beta: number[]; xtxInv: Mat; rank: number } {
  const n = X.length, p = X[0].length, R = X.map((r) => r.slice()), q = y.slice();
  const norms = Array.from({ length: p }, (_, j) => { let s = 0; for (const r of X) s += r[j] * r[j]; return Math.sqrt(s); });
  let rank = 0;
  for (let k = 0; k < p; k++) {
    let nrm = 0; for (let i = k; i < n; i++) nrm += R[i][k] * R[i][k]; nrm = Math.sqrt(nrm);
    if (nrm <= 1e-10 * (norms[k] || 1)) continue;
    rank++;
    if (R[k][k] > 0) nrm = -nrm;
    const v = new Array(n).fill(0); for (let i = k; i < n; i++) v[i] = R[i][k];
    v[k] -= nrm;
    let vv = 0; for (let i = k; i < n; i++) vv += v[i] * v[i];
    for (let j = k; j < p; j++) { let s = 0; for (let i = k; i < n; i++) s += v[i] * R[i][j]; s = (2 * s) / vv; for (let i = k; i < n; i++) R[i][j] -= s * v[i]; }
    let s = 0; for (let i = k; i < n; i++) s += v[i] * q[i]; s = (2 * s) / vv; for (let i = k; i < n; i++) q[i] -= s * v[i];
  }
  if (rank < p) return { beta: [], xtxInv: [], rank };
  const Ri: Mat = Array.from({ length: p }, () => new Array(p).fill(0));
  for (let c = 0; c < p; c++) for (let i = c; i >= 0; i--) { let s = i === c ? 1 : 0; for (let j = i + 1; j <= c; j++) s -= R[i][j] * Ri[j][c]; Ri[i][c] = s / R[i][i]; }
  return { beta: Ri.map((r) => dot(r, q.slice(0, p))), xtxInv: mul(Ri, T(Ri)), rank };
}

/** Eigenvalues (largest first) and eigenvectors (columns) of a symmetric matrix, by Jacobi rotations. */
export function eigSym(A: Mat): { values: number[]; vectors: Mat } {
  square(A, 'An eigendecomposition');
  const n = A.length, S = A.map((r) => r.slice()), V = eye(n), big = Math.max(...A.flat().map(Math.abs), 1e-300);
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (Math.abs(A[i][j] - A[j][i]) > 1e-9 * big) throw new Error('This eigen tool handles symmetric matrices only, and this matrix is not symmetric.');
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0; for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) off += S[i][j] ** 2;
    if (off < 1e-30 * big * big) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (S[p][q] === 0) continue;
      const th = (S[q][q] - S[p][p]) / (2 * S[p][q]), t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const a = S[k][p], b = S[k][q]; S[k][p] = c * a - s * b; S[k][q] = s * a + c * b; }
      for (let k = 0; k < n; k++) { const a = S[p][k], b = S[q][k]; S[p][k] = c * a - s * b; S[q][k] = s * a + c * b; }
      for (let k = 0; k < n; k++) { const a = V[k][p], b = V[k][q]; V[k][p] = c * a - s * b; V[k][q] = s * a + c * b; }
    }
  }
  const o = S.map((r, i) => [r[i], i] as const).sort((a, b) => b[0] - a[0]);
  // Sign convention: the largest entry of each vector is positive.
  const sg = o.map(([, j]) => { let m = 0; for (let i = 0; i < n; i++) if (Math.abs(V[i][j]) > Math.abs(V[m][j]) + 1e-12) m = i; return V[m][j] < 0 ? -1 : 1; });
  return { values: o.map((x) => x[0]), vectors: V.map((r) => o.map(([, j], k) => r[j] * sg[k])) };
}
