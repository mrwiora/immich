<script lang="ts">
  import noThumbnailUrl from '#lib/assets/no-thumbnail.png';
  import ImageThumbnail from '#lib/components/assets/thumbnail/ImageThumbnail.svelte';
  import { zoomImageToBase64 } from '#lib/utils/people-utils.ts';
  import type { AssetFaceResponseDto, AssetTypeEnum } from '@immich/sdk';
  import { t } from 'svelte-i18n';

  type Props = {
    face: AssetFaceResponseDto;
    assetId: string;
    assetType: AssetTypeEnum;
    size: string;
    photoViewer?: HTMLImageElement;
    highlighted?: boolean;
  };

  const { face, assetId, assetType, size, photoViewer, highlighted = false }: Props = $props();

  let isVisible = $state(false);

  const observeVisibility = (element: HTMLElement) => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some(({ isIntersecting }) => isIntersecting)) {
          isVisible = true;
          observer.disconnect();
        }
      },
      { rootMargin: '200px' },
    );
    observer.observe(element);
    return () => observer.disconnect();
  };
</script>

{#snippet thumbnail(url: string)}
  <ImageThumbnail
    curve
    shadow
    {highlighted}
    {url}
    altText={$t('face_unassigned')}
    title={$t('face_unassigned')}
    widthStyle={size}
    heightStyle={size}
  />
{/snippet}

<div {@attach observeVisibility}>
  {#await isVisible ? zoomImageToBase64(face, assetId, assetType, photoViewer) : null}
    {@render thumbnail(noThumbnailUrl)}
  {:then url}
    {@render thumbnail(url ?? noThumbnailUrl)}
  {/await}
</div>
