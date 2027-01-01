<script lang="ts">
  import ImageThumbnail from '#lib/components/assets/thumbnail/ImageThumbnail.svelte';
  import FaceSelectOverlay from '#lib/components/faces-page/FaceSelectOverlay.svelte';
  import UnassignedFaceThumbnail from '#lib/components/faces-page/UnassignedFaceThumbnail.svelte';
  import { createQuery } from '#lib/queries/client.ts';
  import { getFacesByOriginalPathQuery } from '#lib/queries/view.query.ts';
  import { getPeopleThumbnailUrl } from '#lib/utils.ts';
  import { canGroupFaces, groupFaces } from '#lib/utils/face-group.ts';
  import type { FolderFaceResponseDto } from '@immich/sdk';
  import { Button, HStack, LoadingSpinner, Modal, ModalBody, ModalFooter, Text } from '@immich/ui';
  import { mdiAccountGroup } from '@mdi/js';
  import { groupBy, sortBy } from 'lodash-es';
  import { t } from 'svelte-i18n';
  import { SvelteSet } from 'svelte/reactivity';

  type Props = {
    path: string;
    onClose: () => void;
  };

  const { path, onClose }: Props = $props();

  const thumbnailSize = '90px';

  const query = createQuery(() => getFacesByOriginalPathQuery(path));
  const getTileId = ({ id, person }: FolderFaceResponseDto) => person?.id ?? id;
  const tiles = $derived(
    sortBy(Object.values(groupBy(query.data ?? [], getTileId)), ([face]) => !face.person).map((faces) => ({
      id: getTileId(faces[0]),
      face: faces[0],
      count: faces.length,
    })),
  );

  const selectedIds = new SvelteSet<string>();
  const selectedFaces = $derived(tiles.filter(({ id }) => selectedIds.has(id)).map(({ face }) => face));
  let isGrouping = $state(false);

  const handleToggle = (id: string) => {
    if (!selectedIds.delete(id)) {
      selectedIds.add(id);
    }
  };

  const handleGroup = async () => {
    isGrouping = true;
    const person = await groupFaces(selectedFaces);
    isGrouping = false;

    if (person) {
      selectedIds.clear();
    }
  };
</script>

<Modal title={$t('group_folder_faces')} {onClose} size="large">
  <ModalBody>
    {#if query.isPending}
      <div class="flex justify-center p-8">
        <LoadingSpinner />
      </div>
    {:else if query.isSuccess && tiles.length === 0}
      <Text color="muted">{$t('no_faces_in_folder')}</Text>
    {:else}
      <Text color="muted" size="small">{$t('group_folder_faces_description')}</Text>
      <div class="mt-4 flex flex-wrap gap-4 p-1">
        {#each tiles as { id, face, count } (id)}
          {const label = $derived(face.person ? face.person.name || $t('no_name') : $t('face_unassigned'))}
          <div class="w-22.5">
            <div class="relative size-22.5">
              {#if face.person}
                <ImageThumbnail
                  curve
                  shadow
                  preload={false}
                  url={getPeopleThumbnailUrl(face.person)}
                  altText={label}
                  title={label}
                  widthStyle={thumbnailSize}
                  heightStyle={thumbnailSize}
                  hidden={face.person.isHidden}
                />
              {:else}
                <UnassignedFaceThumbnail
                  {face}
                  assetId={face.assetId}
                  assetType={face.assetType}
                  size={thumbnailSize}
                />
              {/if}
              <FaceSelectOverlay {label} selected={selectedIds.has(id)} onToggle={() => handleToggle(id)} />
            </div>
            <Text size="small" class="mt-1 truncate" title={label}>{label}</Text>
            {#if face.person}
              <Text size="tiny" color="muted">{$t('faces_count', { values: { count } })}</Text>
            {/if}
          </div>
        {/each}
      </div>
    {/if}
  </ModalBody>

  <ModalFooter>
    <HStack fullWidth>
      <Button shape="round" color="secondary" fullWidth onclick={() => onClose()}>{$t('close')}</Button>
      <Button
        shape="round"
        fullWidth
        leadingIcon={mdiAccountGroup}
        loading={isGrouping}
        disabled={isGrouping || !canGroupFaces(selectedFaces)}
        onclick={handleGroup}
      >
        {$t('group_faces')}
      </Button>
    </HStack>
  </ModalFooter>
</Modal>
