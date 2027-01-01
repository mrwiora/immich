import { QueryKeys } from '#lib/queries/query-keys.ts';
import { TreeNode } from '#lib/utils/tree-utils.ts';
import { getAssetsByOriginalPath, getFacesByOriginalPath, getUniqueOriginalPaths } from '@immich/sdk';
import { queryOptions } from '@tanstack/svelte-query';

const toTree = (paths: string[]) => {
  const tree = TreeNode.fromPaths(paths);
  tree.collapse();
  return tree;
};

export const getUniqueOriginalPathsQuery = () =>
  queryOptions({
    queryKey: QueryKeys.folderPaths(),
    queryFn: ({ signal }) => getUniqueOriginalPaths({ signal }),
  });

export const getFolderTreeQuery = () =>
  queryOptions({
    ...getUniqueOriginalPathsQuery(),
    select: toTree,
  });

export const getAssetsByOriginalPathQuery = (path: string) =>
  queryOptions({
    queryKey: QueryKeys.folderAssets({ path }),
    queryFn: ({ signal }) => getAssetsByOriginalPath({ path }, { signal }),
  });

export const getFacesByOriginalPathQuery = (path: string) =>
  queryOptions({
    queryKey: QueryKeys.folderFaces({ path }),
    queryFn: ({ signal }) => getFacesByOriginalPath({ path }, { signal }),
    staleTime: 0,
  });
