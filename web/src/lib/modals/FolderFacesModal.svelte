<script lang="ts">
  import FaceGroupModal from '#lib/components/faces-page/FaceGroupModal.svelte';
  import { createQuery } from '#lib/queries/client.ts';
  import { getFacesByOriginalPathQuery } from '#lib/queries/view.query.ts';
  import { t } from 'svelte-i18n';

  type Props = {
    path: string;
    onClose: () => void;
  };

  const { path, onClose }: Props = $props();

  const query = createQuery(() => getFacesByOriginalPathQuery(path));
</script>

<FaceGroupModal
  description={$t('group_folder_faces_description')}
  faces={query.data}
  isLoading={query.isPending}
  {onClose}
/>
