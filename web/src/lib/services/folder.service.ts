import FolderFacesModal from '#lib/modals/FolderFacesModal.svelte';
import { modalManager, type ActionItem } from '@immich/ui';
import { mdiAccountGroup } from '@mdi/js';
import type { MessageFormatter } from 'svelte-i18n';

export const getFolderActions = ($t: MessageFormatter, { path, hasAssets }: { path: string; hasAssets: boolean }) => {
  const GroupFaces: ActionItem = {
    title: $t('group_folder_faces'),
    icon: mdiAccountGroup,
    $if: () => hasAssets,
    onAction: () => modalManager.show(FolderFacesModal, { path }),
  };

  return { GroupFaces };
};
