import { findSharedMoment, formatTimestamp, getFileAppearances, getTimestamps } from '#lib/utils/face-appearances.ts';
import { factory } from '#test/common/factories.ts';
import { AssetTypeEnum, type FaceWithAssetResponseDto } from '@immich/sdk';

const newFace = (overrides: Partial<FaceWithAssetResponseDto> = {}): FaceWithAssetResponseDto => ({
  ...factory.face(),
  assetId: 'video',
  assetType: AssetTypeEnum.Video,
  originalFileName: 'video.mp4',
  duration: 60_000,
  ...overrides,
});
const newSubject = (id: string, ...faces: FaceWithAssetResponseDto[]) => ({ id, label: id, faces });
const photo = { assetId: 'photo', assetType: AssetTypeEnum.Image, originalFileName: 'photo.jpg', duration: null };

describe('getTimestamps', () => {
  it('falls back to the frame of the face', () => {
    expect(getTimestamps(newFace({ appearances: [1000, 2000], frameTimestamp: 1000 }))).toEqual([1000, 2000]);
    expect(getTimestamps(newFace({ frameTimestamp: 1000 }))).toEqual([1000]);
    expect(getTimestamps(newFace())).toEqual([]);
  });
});

describe('formatTimestamp', () => {
  it('only shows hours when needed', () => {
    expect(formatTimestamp(12_500)).toBe('0:12');
    expect(formatTimestamp(3_725_000)).toBe('1:02:05');
  });
});

describe('getFileAppearances', () => {
  it('lists files with several of the people first', () => {
    const files = getFileAppearances([
      newSubject('alice', newFace(photo), newFace({ appearances: [3000, 1000] })),
      newSubject('bob', newFace({ appearances: [2000] })),
    ]);

    expect(files.map(({ assetId }) => assetId)).toEqual(['video', 'photo']);
    expect(files[0].subjects.map(({ subject, timestamps }) => [subject.id, timestamps])).toEqual([
      ['alice', [1000, 3000]],
      ['bob', [2000]],
    ]);
  });
});

describe('findSharedMoment', () => {
  const find = (...subjects: ReturnType<typeof newSubject>[]) => findSharedMoment(getFileAppearances(subjects));

  it('finds people in the same video frame', () => {
    expect(
      find(newSubject('a', newFace({ appearances: [1000, 3000] })), newSubject('b', newFace({ appearances: [3000] }))),
    ).toEqual({ fileName: 'video.mp4', timestamp: 3000 });
  });

  it('finds people in the same photo', () => {
    expect(find(newSubject('a', newFace(photo)), newSubject('b', newFace(photo)))).toEqual({ fileName: 'photo.jpg' });
  });

  it('accepts people at different times of a video', () => {
    expect(
      find(newSubject('a', newFace({ appearances: [1000] })), newSubject('b', newFace({ appearances: [3000] }))),
    ).toBeUndefined();
  });

  it('accepts one person twice in the same photo', () => {
    expect(find(newSubject('a', newFace(photo), newFace(photo)))).toBeUndefined();
  });
});
