import { canGroupFaces } from '#lib/utils/face-group.ts';
import { factory } from '#test/common/factories.ts';

describe('canGroupFaces', () => {
  it('needs more than one face', () => {
    expect(canGroupFaces([])).toBe(false);
    expect(canGroupFaces([factory.face()])).toBe(false);
  });

  it('allows unassigned faces', () => {
    expect(canGroupFaces([factory.face(), factory.face()])).toBe(true);
  });

  it('allows an unassigned face together with a person', () => {
    expect(canGroupFaces([factory.face(), factory.face({ person: factory.person() })])).toBe(true);
  });

  it('rejects faces that already belong to the same person', () => {
    const person = factory.person();

    expect(canGroupFaces([factory.face({ person }), factory.face({ person })])).toBe(false);
  });
});
