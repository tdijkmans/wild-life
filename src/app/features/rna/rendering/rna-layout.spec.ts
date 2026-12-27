import { foldSequence, parseSequence } from '../domain/rna-sequence';
import { foldedLayout } from './rna-layout';

describe('RNA structure layout', () => {
  it('positions every monomer in folded and unpaired sequences with finite coordinates', () => {
    for (const input of ['CCGAUCGAGAGAGGAACUCGAUCGG', 'GGGGGGGGGGGG', 'AGCGACCCUGACUGGCGGAAU']) {
      const sequence = parseSequence(input);
      const positions = foldedLayout(foldSequence(sequence));
      expect(positions).toHaveLength(sequence.length);
      expect(positions.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true);
      expect(
        Math.max(...positions.map((p) => p.x)) - Math.min(...positions.map((p) => p.x)),
      ).toBeLessThanOrEqual(114.00001);
    }
  });
});
