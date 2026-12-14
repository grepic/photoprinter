import { previewTarget, printTargetsOf } from './print-targets';

describe('printTargetsOf', () => {
  it('uses Printify placeholders when present', () => {
    expect(printTargetsOf({ placeholders: [{ position: 'front', width: 3600, height: 5400 }] })).toEqual([
      { position: 'front', width: 3600, height: 5400 },
    ]);
  });

  it('falls back to inches at 300 dpi', () => {
    expect(printTargetsOf({ width: 4, height: 6 })).toEqual([{ position: 'front', width: 1200, height: 1800 }]);
  });

  it('fails without any size', () => {
    expect(() => printTargetsOf({})).toThrow(/print size/);
  });

  it('scales previews down only', () => {
    expect(previewTarget({ position: 'front', width: 3000, height: 6000 }, 1200)).toEqual({ width: 600, height: 1200 });
    expect(previewTarget({ position: 'front', width: 300, height: 600 }, 1200)).toEqual({ width: 300, height: 600 });
  });
});
