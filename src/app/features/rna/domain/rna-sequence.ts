import { clamp } from '../../../shared/simulation/living-world';

export type Base = 0 | 1 | 2 | 3;
export const BASES = ['A', 'U', 'G', 'C'] as const;
export const MIN_LENGTH = 12;
export const MAX_LENGTH = 34;
export const complement = (base: Base): Base => (base ^ 1) as Base;
export const reverseComplement = (sequence: readonly Base[]): Base[] =>
  [...sequence].reverse().map(complement);
export const sequenceName = (sequence: readonly Base[]) =>
  sequence.map((base) => BASES[base]).join('');
export const parseSequence = (sequence: string): Base[] =>
  [...sequence].map((letter) => {
    const index = BASES.indexOf(letter as (typeof BASES)[number]);
    if (index < 0) throw new RangeError('Unknown RNA base');
    return index as Base;
  });

export interface RnaFold {
  /** Non-crossing base-pair partners; -1 denotes an exposed base. */
  readonly partners: readonly number[];
  readonly pairedFraction: number;
  /** Abstract functional loop score, not a measured catalytic motif. */
  readonly activity: number;
}

const pairScore = (a: Base, b: Base) => (complement(a) === b ? (a >= 2 ? 3 : 2) : 0);

/** Small maximum-weight secondary-structure model. Watson–Crick pairs, at least
 * three unpaired positions in a terminal loop, no pseudoknots. No claim of
 * thermodynamic folding or a real enzyme sequence.
 */
export function foldSequence(sequence: readonly Base[]): RnaFold {
  const n = sequence.length;
  const dp = Array.from({ length: n }, () => new Int16Array(n));
  const trace = Array.from({ length: n }, () => new Int16Array(n).fill(-1));
  for (let span = 2; span <= n; span++) {
    for (let i = 0; i + span <= n; i++) {
      const j = i + span - 1;
      let best = dp[i + 1][j];
      for (let k = i + 4; k <= j; k++) {
        const weight = pairScore(sequence[i], sequence[k]);
        if (!weight) continue;
        const candidate = weight + dp[i + 1][k - 1] + (k < j ? dp[k + 1][j] : 0);
        if (candidate > best) {
          best = candidate;
          trace[i][j] = k;
        }
      }
      dp[i][j] = best;
    }
  }
  const partners = new Array<number>(n).fill(-1);
  function recover(i: number, j: number): void {
    if (i >= j) return;
    const k = trace[i][j];
    if (k < 0) recover(i + 1, j);
    else {
      partners[i] = k;
      partners[k] = i;
      recover(i + 1, k - 1);
      recover(k + 1, j);
    }
  }
  recover(0, n - 1);
  const pairedFraction = partners.filter((p) => p >= 0).length / Math.max(1, n);
  // This deliberately abstract score rewards an exposed G-A-G motif in a folded
  // loop. Mutations can erase/create the motif by changing the sequence *or* pairing.
  let loops = 0;
  for (let i = 1; i < n - 1; i++) {
    if (
      sequence[i - 1] === 2 &&
      sequence[i] === 0 &&
      sequence[i + 1] === 2 &&
      partners[i - 1] < 0 &&
      partners[i] < 0 &&
      partners[i + 1] < 0 &&
      partners.some((p, index) => index < i - 1 && p > i + 1)
    )
      loops++;
  }
  return {
    partners,
    pairedFraction,
    activity: clamp(loops * (0.53 + pairedFraction * 0.62)),
  };
}
