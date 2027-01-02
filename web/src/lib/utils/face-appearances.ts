import { AssetTypeEnum, type FaceWithAssetResponseDto } from '@immich/sdk';
import { groupBy, sortBy, uniq } from 'lodash-es';
import { Duration } from 'luxon';

export type Subject = { id: string; label: string; faces: FaceWithAssetResponseDto[] };
export type SubjectAppearances = { subject: Subject; timestamps: number[] };
export type FileAppearances = Pick<
  FaceWithAssetResponseDto,
  'assetId' | 'assetType' | 'originalFileName' | 'duration'
> & { subjects: SubjectAppearances[] };

export const getTimestamps = ({ appearances, frameTimestamp }: FaceWithAssetResponseDto): number[] => {
  if (appearances) {
    return appearances;
  }

  return frameTimestamp === null || frameTimestamp === undefined ? [] : [frameTimestamp];
};

export const formatTimestamp = (milliseconds: number) => {
  const duration = Duration.fromMillis(milliseconds);
  return duration.toFormat(duration.as('hours') >= 1 ? 'h:mm:ss' : 'm:ss');
};

export const getFileAppearances = (subjects: Subject[]): FileAppearances[] => {
  const sightings = subjects.flatMap((subject) => subject.faces.map((face) => ({ subject, face })));
  const files = Object.values(groupBy(sightings, ({ face }) => face.assetId)).map((sightings) => {
    const [{ face }] = sightings;
    return {
      assetId: face.assetId,
      assetType: face.assetType,
      originalFileName: face.originalFileName,
      duration: face.duration,
      subjects: Object.values(groupBy(sightings, ({ subject }) => subject.id)).map((sightings) => ({
        subject: sightings[0].subject,
        timestamps: sortBy(uniq(sightings.flatMap(({ face }) => getTimestamps(face)))),
      })),
    };
  });

  return sortBy(files, ({ subjects }) => -subjects.length);
};

export const findSharedMoment = (files: FileAppearances[]): { fileName: string; timestamp?: number } | undefined => {
  for (const { assetType, originalFileName: fileName, subjects } of files) {
    const withoutTimestamps = subjects.filter(({ timestamps }) => timestamps.length === 0);
    if (assetType === AssetTypeEnum.Image ? subjects.length > 1 : withoutTimestamps.length > 1) {
      return { fileName };
    }

    const seen = new Set<number>();
    for (const timestamp of subjects.flatMap(({ timestamps }) => timestamps)) {
      if (seen.has(timestamp)) {
        return { fileName, timestamp };
      }
      seen.add(timestamp);
    }
  }
};
