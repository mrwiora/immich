import { executeMutation } from '#lib/queries/client.ts';
import { groupFacesMutation } from '#lib/queries/face.query.ts';
import { getFormatter } from '#lib/utils/i18n.ts';
import type { AssetFaceResponseDto, PersonResponseDto } from '@immich/sdk';
import { uniqBy } from 'lodash-es';

type GroupableFace = Pick<AssetFaceResponseDto, 'id' | 'person'>;

const getPeople = (faces: GroupableFace[]): PersonResponseDto[] =>
  uniqBy(
    faces.flatMap(({ person }) => person ?? []),
    'id',
  );

export const canGroupFaces = (faces: GroupableFace[]) =>
  new Set(faces.map(({ id, person }) => person?.id ?? id)).size > 1;

export const groupFaces = async (faces: GroupableFace[]) => {
  const $t = await getFormatter();
  const people = getPeople(faces);
  const named = people.filter(({ name }) => name);
  const values = { count: people.length, name: named[0]?.name ?? '' };
  const prompt =
    named.length > 1 ? $t('group_faces_merge_named_prompt', { values }) : $t('group_faces_merge_prompt', { values });

  return executeMutation(groupFacesMutation, [{ faceGroupDto: { faceIds: faces.map(({ id }) => id) } }], {
    confirm: people.length > 1 && { title: $t('group_faces'), prompt, confirmText: $t('merge') },
  });
};
