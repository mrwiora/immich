<script lang="ts">
  import ImageThumbnail from '#lib/components/assets/thumbnail/ImageThumbnail.svelte';
  import { getPeopleThumbnailUrl } from '#lib/utils.ts';
  import type { FaceWithAssetResponseDto, PersonResponseDto } from '@immich/sdk';
  import { Text } from '@immich/ui';
  import { t } from 'svelte-i18n';
  import FaceSelectOverlay from './FaceSelectOverlay.svelte';
  import UnassignedFaceThumbnail from './UnassignedFaceThumbnail.svelte';

  type Props = {
    face?: FaceWithAssetResponseDto;
    person: PersonResponseDto | null;
    caption?: string;
    selected: boolean;
    onToggle: () => void;
  };

  const { face, person, caption, selected, onToggle }: Props = $props();

  const size = '90px';
  const label = $derived(person ? person.name || $t('no_name') : $t('face_unassigned'));
</script>

<div class="w-22.5">
  <div class="relative size-22.5">
    {#if person}
      <ImageThumbnail
        curve
        shadow
        preload={false}
        url={getPeopleThumbnailUrl(person)}
        altText={label}
        title={label}
        widthStyle={size}
        heightStyle={size}
        hidden={person.isHidden}
      />
    {:else if face}
      <UnassignedFaceThumbnail {face} assetId={face.assetId} assetType={face.assetType} {size} />
    {/if}
    <FaceSelectOverlay {label} {selected} {onToggle} />
  </div>
  <Text size="small" class="mt-1 truncate" title={label}>{label}</Text>
  {#if caption}
    <Text size="tiny" color="muted">{caption}</Text>
  {/if}
</div>
