<script lang="ts">
  import { getAssetMediaUrl, getAssetPlaybackUrl } from '#lib/utils.ts';
  import { findSharedMoment, formatTimestamp, getFileAppearances, type Subject } from '#lib/utils/face-appearances.ts';
  import { AssetMediaSize } from '@immich/sdk';
  import { Alert, Heading, Text } from '@immich/ui';
  import { t } from 'svelte-i18n';

  type Props = {
    subjects: Subject[];
  };

  const { subjects }: Props = $props();

  const maxFiles = 20;
  const colors = ['bg-primary', 'bg-warning', 'bg-success', 'bg-danger', 'bg-info'];

  const files = $derived(getFileAppearances(subjects));
  const sharedMoment = $derived(findSharedMoment(files));
  const colorIndexes: Record<string, number> = {};
  const getColor = (id: string) => {
    colorIndexes[id] ??= Object.keys(colorIndexes).length;
    return colors[colorIndexes[id] % colors.length];
  };
  let preview = $state<{ assetId: string; timestamp: number }>();
</script>

<section class="flex max-h-[35vh] w-full flex-col gap-3 overflow-y-auto pb-3 text-start" data-testid="appearances">
  <Heading size="tiny">{$t('where_they_appear')}</Heading>

  {#if sharedMoment}
    <Alert color="warning" size="small" class="shrink-0">
      {sharedMoment.timestamp === undefined
        ? $t('faces_seen_together', { values: { file: sharedMoment.fileName } })
        : $t('faces_seen_together_at', {
            values: { file: sharedMoment.fileName, time: formatTimestamp(sharedMoment.timestamp) },
          })}
    </Alert>
  {/if}

  {#each files.slice(0, maxFiles) as file (file.assetId)}
    <div class="flex shrink-0 gap-3">
      <img
        class="size-14 shrink-0 rounded-lg object-cover"
        src={getAssetMediaUrl({ id: file.assetId, size: AssetMediaSize.Thumbnail })}
        alt=""
        loading="lazy"
      />
      <div class="min-w-0 grow">
        <Text size="small" fontWeight="medium" class="truncate" title={file.originalFileName}>
          {file.originalFileName}
        </Text>
        {#each file.subjects as { subject, timestamps } (subject.id)}
          <div class="flex items-center gap-2">
            <span class={['size-2.5 shrink-0 rounded-full', getColor(subject.id)]}></span>
            <Text size="tiny" color="muted" class="w-36 shrink-0 truncate" title={subject.label}>{subject.label}</Text>
            {#if file.duration && timestamps.length > 0}
              <div class="relative mx-2 h-6 grow" role="group" aria-label={subject.label}>
                <div
                  class="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-gray-300 dark:bg-gray-600"
                ></div>
                {#each timestamps as timestamp (timestamp)}
                  {const time = $derived(formatTimestamp(timestamp))}
                  <button
                    type="button"
                    class={[
                      'absolute top-1/2 size-3.5 -translate-1/2 rounded-full ring-primary hover:scale-125',
                      getColor(subject.id),
                      preview?.assetId === file.assetId && preview.timestamp === timestamp && 'ring-2 ring-offset-2',
                    ]}
                    style:left="{Math.min(timestamp / file.duration, 1) * 100}%"
                    title={time}
                    aria-label={$t('play_from_time', { values: { time } })}
                    onclick={() => (preview = { assetId: file.assetId, timestamp })}
                  ></button>
                {/each}
              </div>
              <Text size="tiny" color="muted" class="w-16 shrink-0 text-end">
                {formatTimestamp(timestamps[0])}{timestamps.length > 1 ? ` +${timestamps.length - 1}` : ''}
              </Text>
            {/if}
          </div>
        {/each}
        {#if preview?.assetId === file.assetId}
          {#key preview.timestamp}
            <video
              class="mt-2 max-h-56 rounded-lg"
              src="{getAssetPlaybackUrl({ id: file.assetId })}#t={preview.timestamp / 1000}"
              controls
              muted
              playsinline
            ></video>
          {/key}
        {/if}
      </div>
    </div>
  {/each}

  {#if files.length > maxFiles}
    <Text size="small" color="muted">{$t('more_files_count', { values: { count: files.length - maxFiles } })}</Text>
  {/if}
</section>
