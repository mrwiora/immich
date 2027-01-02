import { executeMutation } from '#lib/queries/client.ts';
import { groupFacesMutation } from '#lib/queries/face.query.ts';
import { getFormatter } from '#lib/utils/i18n.ts';
import type { AssetFaceResponseDto, PersonResponseDto } from '@immich/sdk';
import { uniqBy } from 'lodash-es';

type GroupableFace = Pick<AssetFaceResponseDto, 'id' | 'person'>;

export const canGroupFaces = (faces: GroupableFace[], people: PersonResponseDto[] = []) =>
  faces.length > 0 && new Set([...people, ...faces.map((face) => face.person ?? face)].map(({ id }) => id)).size > 1;

export const groupFaces = async (faces: GroupableFace[], selectedPeople: PersonResponseDto[] = []) => {
  const $t = await getFormatter();
  const people = uniqBy([...selectedPeople, ...faces.flatMap(({ person }) => person ?? [])], 'id');
  const named = people.filter(({ name }) => name);
  const values = { count: people.length, name: named[0]?.name ?? '' };
  const prompt =
    named.length > 1 ? $t('group_faces_merge_named_prompt', { values }) : $t('group_faces_merge_prompt', { values });

  const faceGroupDto = {
    faceIds: faces.map(({ id }) => id),
    personIds: selectedPeople.length > 0 ? selectedPeople.map(({ id }) => id) : undefined,
  };

  return executeMutation(groupFacesMutation, [{ faceGroupDto }], {
    confirm: people.length > 1 && { title: $t('group_faces'), prompt, confirmText: $t('merge') },
  });
};
