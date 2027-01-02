import { asMutation, queryClient } from '#lib/queries/client.ts';
import { QueryKeys } from '#lib/queries/query-keys.ts';
import { removeById } from '#lib/utils/array-utils.ts';
import {
  createFace,
  deleteFace,
  getFaces,
  groupFaces,
  reassignFacesById,
  type AssetFaceResponseDto,
} from '@immich/sdk';
import { queryOptions } from '@tanstack/svelte-query';

export const getFacesQuery = (assetId: string) =>
  queryOptions({
    queryKey: QueryKeys.faces({ id: assetId }),
    queryFn: ({ signal }) => getFaces({ id: assetId }, { signal }),
    staleTime: 0,
  });

export const createFaceMutation = () =>
  asMutation(createFace, {
    onSuccess: (_, [{ assetFaceCreateDto }]) =>
      queryClient.invalidateQueries({ queryKey: QueryKeys.faces({ id: assetFaceCreateDto.assetId }) }),
  });

export const deleteFaceMutation = () =>
  asMutation(deleteFace, {
    onSuccess: (_, [{ id }]) =>
      queryClient.setQueriesData<AssetFaceResponseDto[]>({ queryKey: QueryKeys.faces() }, removeById(id)),
    meta: { error: { toast: 'error_delete_face' } },
  });

export const groupFacesMutation = () =>
  asMutation(groupFaces, {
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: QueryKeys.faces() }),
        queryClient.invalidateQueries({ queryKey: QueryKeys.folderFaces() }),
        queryClient.invalidateQueries({ queryKey: QueryKeys.people() }),
      ]),
    meta: { success: { toast: 'faces_grouped' }, error: { toast: 'errors.unable_to_group_faces' } },
  });

export const reassignFacesByIdMutation = () =>
  asMutation(reassignFacesById, {
    onSuccess: (person, [{ faceDto }]) =>
      queryClient.setQueriesData<AssetFaceResponseDto[]>({ queryKey: QueryKeys.faces() }, (faces) =>
        faces?.map((face) => (face.id === faceDto.id ? { ...face, person } : face)),
      ),
    meta: { error: { toast: 'errors.cant_apply_changes' } },
  });
