<script lang="ts">
  import FaceGroupModal from '#lib/components/faces-page/FaceGroupModal.svelte';
  import { createQuery } from '#lib/queries/client.ts';
  import { getFacesQuery } from '#lib/queries/face.query.ts';
  import type { AssetResponseDto } from '@immich/sdk';
  import { t } from 'svelte-i18n';

  type Props = {
    asset: AssetResponseDto;
    onClose: () => void;
  };

  const { asset, onClose }: Props = $props();

  const query = createQuery(() => getFacesQuery(asset.id));
  const faces = $derived(
    query.data?.map((face) => ({
      ...face,
      assetId: asset.id,
      assetType: asset.type,
      originalFileName: asset.originalFileName,
      duration: asset.duration,
    })),
  );
</script>

<FaceGroupModal description={$t('group_asset_faces_description')} {faces} isLoading={query.isPending} {onClose} />
