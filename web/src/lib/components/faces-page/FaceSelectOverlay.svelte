<script lang="ts">
  import { Icon } from '@immich/ui';
  import { mdiCheckCircle, mdiCheckboxBlankCircleOutline } from '@mdi/js';

  type Props = {
    label: string;
    selected: boolean;
    onToggle: () => void;
  };

  const { label, selected, onToggle }: Props = $props();
</script>

<button
  type="button"
  aria-label={label}
  aria-pressed={selected}
  class={[
    'absolute inset-0 flex justify-end rounded-xl p-1 ring-primary hover:bg-black/20',
    selected && 'bg-black/20 ring-4',
  ]}
  onclick={onToggle}
>
  <Icon
    icon={selected ? mdiCheckCircle : mdiCheckboxBlankCircleOutline}
    size="24"
    class={selected ? 'rounded-full bg-light text-primary' : 'text-white drop-shadow-sm'}
    aria-hidden
  />
</button>
