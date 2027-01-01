<script lang="ts">
  import OnEvents from '#lib/components/OnEvents.svelte';
  import { timeBeforeShowLoadingSpinner } from '#lib/constants.ts';
  import { assetViewerManager } from '#lib/managers/asset-viewer-manager.svelte.ts';
  import { eventManager } from '#lib/managers/event-manager.svelte.ts';
  import { languageManager } from '#lib/managers/language-manager.svelte.ts';
  import { createQuery, executeMutation } from '#lib/queries/client.ts';
  import { deleteFaceMutation, getFacesQuery, reassignFacesByIdMutation } from '#lib/queries/face.query.ts';
  import { createPersonMutation } from '#lib/queries/person.query.ts';
  import { getPeopleThumbnailUrl } from '#lib/utils.ts';
  import { canGroupFaces, groupFaces } from '#lib/utils/face-group.ts';
  import { getPersonNameWithHiddenValue } from '#lib/utils/person.ts';
  import { AssetTypeEnum, type AssetFaceResponseDto, type PersonResponseDto } from '@immich/sdk';
  import { Button, Icon, IconButton, LoadingSpinner, shortcut, toastManager } from '@immich/ui';
  import {
    mdiAccountGroup,
    mdiAccountOff,
    mdiArrowLeftThin,
    mdiArrowRightThin,
    mdiPencil,
    mdiRestart,
    mdiSelectAll,
    mdiTrashCan,
  } from '@mdi/js';
  import { t } from 'svelte-i18n';
  import { linear } from 'svelte/easing';
  import { SvelteSet } from 'svelte/reactivity';
  import { fly } from 'svelte/transition';
  import ImageThumbnail from '../assets/thumbnail/ImageThumbnail.svelte';
  import AssignFaceSidePanel from './AssignFaceSidePanel.svelte';
  import FaceSelectOverlay from './FaceSelectOverlay.svelte';
  import UnassignedFaceThumbnail from './UnassignedFaceThumbnail.svelte';

  interface Props {
    assetId: string;
    assetType: AssetTypeEnum;
    onClose: () => void;
    onRefresh: () => void;
  }

  let { assetId, assetType, onClose, onRefresh }: Props = $props();

  // keep track of the changes
  let peopleToCreate: string[] = [];
  let assetFaceGenerated: string[] = [];

  const query = createQuery(() => getFacesQuery(assetId));
  const peopleWithFaces = $derived(query.data ?? []);
  let selectedPersonToReassign: Record<string, PersonResponseDto> = $state({});
  let selectedPersonToCreate: Record<string, string> = $state({});
  let editedFace: AssetFaceResponseDto | undefined = $state();

  // loading spinners
  let isShowLoadingDone = $state(false);

  // search people
  let showSelectedFaces = $state(false);

  // group faces
  let isSelecting = $state(false);
  let isGrouping = $state(false);
  const selectedFaceIds = new SvelteSet<string>();
  const selectedFaces = $derived(peopleWithFaces.filter(({ id }) => selectedFaceIds.has(id)));

  // timers
  let loaderLoadingDoneTimeout: ReturnType<typeof setTimeout>;
  let automaticRefreshTimeout: ReturnType<typeof setTimeout>;

  const thumbnailWidth = '90px';

  const onPersonThumbnailReady = ({ id }: { id: string }) => {
    assetFaceGenerated.push(id);
    if (
      isEqual(assetFaceGenerated, peopleToCreate) &&
      loaderLoadingDoneTimeout &&
      automaticRefreshTimeout &&
      Object.keys(selectedPersonToCreate).length === peopleToCreate.length
    ) {
      clearTimeout(loaderLoadingDoneTimeout);
      clearTimeout(automaticRefreshTimeout);
      onRefresh();
    }
  };

  const isEqual = (a: string[], b: string[]): boolean => {
    return b.every((valueB) => a.includes(valueB));
  };

  const handleReset = (id: string) => {
    if (Object.hasOwn(selectedPersonToReassign, id)) {
      delete selectedPersonToReassign[id];
    }
    if (Object.hasOwn(selectedPersonToCreate, id)) {
      delete selectedPersonToCreate[id];
    }
  };

  const handleEditFaces = async () => {
    loaderLoadingDoneTimeout = setTimeout(() => (isShowLoadingDone = true), timeBeforeShowLoadingSpinner);
    const numberOfChanges = Object.keys(selectedPersonToCreate).length + Object.keys(selectedPersonToReassign).length;

    if (numberOfChanges > 0) {
      let failed = false;
      const onError = () => (failed = true);
      for (const personWithFace of peopleWithFaces) {
        let personId = selectedPersonToReassign[personWithFace.id]?.id;

        if (!personId && Object.hasOwn(selectedPersonToCreate, personWithFace.id)) {
          await executeMutation(
            () => createPersonMutation({ error: { toast: 'errors.cant_apply_changes' } }),
            [{ personCreateDto: {} }],
            {
              onSuccess: ({ id }) => {
                personId = id;
                peopleToCreate.push(id);
              },
              onError,
            },
          );
        }

        if (failed) {
          break;
        }

        if (!personId) {
          continue;
        }

        await executeMutation(reassignFacesByIdMutation, [{ id: personId, faceDto: { id: personWithFace.id } }], {
          onError,
        });

        if (failed) {
          break;
        }
      }

      if (!failed) {
        toastManager.primary($t('people_edits_count', { values: { count: numberOfChanges } }));
      }
    }

    isShowLoadingDone = false;
    if (peopleToCreate.length === 0) {
      clearTimeout(loaderLoadingDoneTimeout);
      onRefresh();
    } else {
      automaticRefreshTimeout = setTimeout(onRefresh, 15_000);
    }
  };

  const stopSelecting = () => {
    isSelecting = false;
    selectedFaceIds.clear();
  };

  const handleToggleFace = (id: string) => {
    if (!selectedFaceIds.delete(id)) {
      selectedFaceIds.add(id);
    }
  };

  const handleSelectAll = () => {
    for (const { id } of peopleWithFaces) {
      selectedFaceIds.add(id);
    }
  };

  const handleGroupFaces = async () => {
    const faces = selectedFaces;
    isGrouping = true;
    const person = await groupFaces(faces);
    isGrouping = false;

    if (person) {
      for (const { id } of faces) {
        handleReset(id);
      }
      stopSelecting();
    }
  };

  const handleCreatePerson = (newFeaturePhoto: string | null) => {
    if (newFeaturePhoto && editedFace) {
      selectedPersonToCreate[editedFace.id] = newFeaturePhoto;
    }
    showSelectedFaces = false;
  };

  const handleReassignFace = (person: PersonResponseDto | null) => {
    if (person && editedFace) {
      selectedPersonToReassign[editedFace.id] = person;
    }
    showSelectedFaces = false;
  };

  const handleFacePicker = (face: AssetFaceResponseDto) => {
    editedFace = face;
    showSelectedFaces = true;
  };

  const deleteAssetFace = async (face: AssetFaceResponseDto) => {
    const person = face.person;
    if (!person) {
      return;
    }

    await executeMutation(deleteFaceMutation, [{ id: face.id, assetFaceDeleteDto: { force: false } }], {
      confirm: { prompt: $t('confirm_delete_face', { values: { name: person.name } }) },
      onSuccess: () => {
        if (peopleWithFaces.every(({ id }) => id === face.id)) {
          onClose();
        }
        eventManager.emit('PersonAssetDelete', { id: person.id, assetId });
      },
    });
  };
</script>

<OnEvents {onPersonThumbnailReady} />

<svelte:window
  {@attach shortcut({
    shortcut: { key: 'Escape' },
    onShortcut: () => {
      if (showSelectedFaces) {
        showSelectedFaces = false;
      } else if (isSelecting) {
        stopSelecting();
      } else {
        onClose();
      }
    },
  })}
/>

<section
  transition:fly={{ x: 360, duration: 100, easing: linear }}
  class="absolute top-0 h-full w-90 overflow-x-hidden bg-light p-2 dark:text-immich-dark-fg"
>
  <div class="flex place-items-center justify-between gap-2">
    <div class="flex items-center gap-2">
      <IconButton
        shape="round"
        color="secondary"
        variant="ghost"
        icon={languageManager.rtl ? mdiArrowRightThin : mdiArrowLeftThin}
        aria-label={$t('back')}
        onclick={() => (isSelecting ? stopSelecting() : onClose())}
      />
      <p class="flex text-lg text-immich-fg dark:text-immich-dark-fg">
        {isSelecting ? $t('selected_count', { values: { count: selectedFaces.length } }) : $t('edit_faces')}
      </p>
    </div>
    {#if isSelecting}
      <IconButton
        shape="round"
        color="secondary"
        variant="ghost"
        icon={mdiSelectAll}
        aria-label={$t('select_all')}
        onclick={handleSelectAll}
      />
    {:else if !isShowLoadingDone}
      {#if canGroupFaces(peopleWithFaces)}
        <IconButton
          class="ms-auto"
          shape="round"
          color="secondary"
          variant="ghost"
          icon={mdiAccountGroup}
          aria-label={$t('select_faces_to_group')}
          onclick={() => (isSelecting = true)}
        />
      {/if}
      <button
        type="button"
        class="justify-self-end rounded-lg p-2 hover:bg-immich-dark-primary hover:dark:bg-immich-dark-primary/50"
        onclick={() => handleEditFaces()}
      >
        {$t('done')}
      </button>
    {:else}
      <LoadingSpinner />
    {/if}
  </div>

  <div class="p-4 text-sm">
    {#if isSelecting}
      <Button
        shape="round"
        size="small"
        fullWidth
        leadingIcon={mdiAccountGroup}
        loading={isGrouping}
        disabled={isGrouping || !canGroupFaces(selectedFaces)}
        onclick={handleGroupFaces}
      >
        {$t('group_faces')}
      </Button>
    {/if}
    <div class="mt-4 flex flex-wrap gap-2">
      {#if query.isPending}
        <div class="flex w-full justify-center">
          <LoadingSpinner />
        </div>
      {:else}
        {#each peopleWithFaces as face, index (face.id)}
          {const personName = $derived(face.person ? face.person.name : $t('face_unassigned'))}
          {const isHighlighted = $derived(assetViewerManager.highlightedFaces.some((b) => b.id === face.id))}
          <div class="relative h-29 w-24">
            <div
              role="button"
              tabindex={index}
              class="absolute inset-s-0 top-0 size-22.5 cursor-default"
              onfocus={() => assetViewerManager.setHighlightedFaces([peopleWithFaces[index]])}
              onpointerenter={() => assetViewerManager.setHighlightedFaces([peopleWithFaces[index]])}
              onpointerleave={() => assetViewerManager.clearHighlightedFaces()}
            >
              <div class="relative">
                {#if Object.hasOwn(selectedPersonToCreate, face.id)}
                  <ImageThumbnail
                    curve
                    shadow
                    highlighted={isHighlighted}
                    url={selectedPersonToCreate[face.id]}
                    altText={$t('new_person')}
                    title={$t('new_person')}
                    widthStyle={thumbnailWidth}
                    heightStyle={thumbnailWidth}
                  />
                {:else if Object.hasOwn(selectedPersonToReassign, face.id)}
                  <ImageThumbnail
                    curve
                    shadow
                    highlighted={isHighlighted}
                    url={getPeopleThumbnailUrl(selectedPersonToReassign[face.id])}
                    altText={selectedPersonToReassign[face.id].name}
                    title={$getPersonNameWithHiddenValue(
                      selectedPersonToReassign[face.id].name,
                      selectedPersonToReassign[face.id]?.isHidden,
                    )}
                    widthStyle={thumbnailWidth}
                    heightStyle={thumbnailWidth}
                    hidden={selectedPersonToReassign[face.id].isHidden}
                  />
                {:else if face.person}
                  <ImageThumbnail
                    curve
                    shadow
                    highlighted={isHighlighted}
                    url={getPeopleThumbnailUrl(face.person)}
                    altText={face.person.name}
                    title={$getPersonNameWithHiddenValue(face.person.name, face.person.isHidden)}
                    widthStyle={thumbnailWidth}
                    heightStyle={thumbnailWidth}
                    hidden={face.person.isHidden}
                  />
                {:else}
                  <UnassignedFaceThumbnail
                    {face}
                    {assetId}
                    {assetType}
                    size={thumbnailWidth}
                    photoViewer={assetViewerManager.imgRef}
                    highlighted={isHighlighted}
                  />
                {/if}
              </div>

              {#if !Object.hasOwn(selectedPersonToCreate, face.id)}
                <p class="relative mt-1 truncate font-medium" title={personName}>
                  {#if selectedPersonToReassign[face.id]?.id}
                    {selectedPersonToReassign[face.id]?.name}
                  {:else}
                    <span class={personName === $t('face_unassigned') ? 'dark:text-gray-500' : ''}>{personName}</span>
                  {/if}
                </p>
              {/if}

              {#if isSelecting}
                <FaceSelectOverlay
                  label={personName || $t('no_name')}
                  selected={selectedFaceIds.has(face.id)}
                  onToggle={() => handleToggleFace(face.id)}
                />
              {/if}

              <div class="absolute -inset-e-2.25 -top-2.25 flex flex-col gap-1 rounded-full" class:hidden={isSelecting}>
                {#if Object.hasOwn(selectedPersonToCreate, face.id) || Object.hasOwn(selectedPersonToReassign, face.id)}
                  <IconButton
                    shape="round"
                    variant="ghost"
                    color="primary"
                    icon={mdiRestart}
                    aria-label={$t('reset')}
                    size="small"
                    onclick={() => handleReset(face.id)}
                  />
                {:else}
                  <IconButton
                    shape="round"
                    color="primary"
                    icon={mdiPencil}
                    aria-label={$t('select_new_face')}
                    size="small"
                    onclick={() => handleFacePicker(face)}
                  />
                {/if}
                {#if face.person !== null}
                  <IconButton
                    shape="round"
                    color="danger"
                    icon={mdiTrashCan}
                    aria-label={$t('delete_face')}
                    size="small"
                    onclick={() => deleteAssetFace(face)}
                  />
                {/if}
              </div>
              {#if !Object.hasOwn(selectedPersonToCreate, face.id) && !Object.hasOwn(selectedPersonToReassign, face.id) && !face.person}
                <div class="absolute inset-e-7 -top-2.25 rounded-full bg-muted p-1">
                  <Icon color="primary" icon={mdiAccountOff} aria-hidden size="24" />
                </div>
              {/if}
            </div>
          </div>
        {/each}
      {/if}
    </div>
  </div>
</section>

{#if showSelectedFaces && editedFace}
  <AssignFaceSidePanel
    {editedFace}
    {assetId}
    {assetType}
    onClose={() => (showSelectedFaces = false)}
    onCreatePerson={handleCreatePerson}
    onReassign={handleReassignFace}
  />
{/if}
