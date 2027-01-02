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

  it('allows a single face together with a selected person', () => {
    expect(canGroupFaces([factory.face()], [factory.person()])).toBe(true);
  });

  it('needs a face when people are selected', () => {
    expect(canGroupFaces([], [factory.person(), factory.person()])).toBe(false);
  });

  it('rejects a face that already belongs to the selected person', () => {
    const person = factory.person();

    expect(canGroupFaces([factory.face({ person })], [person])).toBe(false);
  });
});
