<script lang="ts">
  import SearchBar from '#lib/elements/SearchBar.svelte';
  import { createQuery } from '#lib/queries/client.ts';
  import { getAllPeopleQuery } from '#lib/queries/person.query.ts';
  import { canGroupFaces, groupFaces } from '#lib/utils/face-group.ts';
  import { normalizeSearchString } from '#lib/utils/string-utils.ts';
  import type { FolderFaceResponseDto, PersonResponseDto } from '@immich/sdk';
  import { Button, HStack, Heading, LoadingSpinner, Modal, ModalBody, ModalFooter, Text } from '@immich/ui';
  import { mdiAccountGroup } from '@mdi/js';
  import { keepPreviousData } from '@tanstack/svelte-query';
  import { groupBy, sortBy } from 'lodash-es';
  import { t } from 'svelte-i18n';
  import { SvelteMap, SvelteSet } from 'svelte/reactivity';
  import FaceTile from './FaceTile.svelte';

  type Props = {
    description: string;
    faces: FolderFaceResponseDto[] | undefined;
    isLoading: boolean;
    onClose: () => void;
  };

  const { description, faces = [], isLoading, onClose }: Props = $props();

  const getTileId = ({ id, person }: FolderFaceResponseDto) => person?.id ?? id;
  const tiles = $derived(
    sortBy(Object.values(groupBy(faces, getTileId)), ([face]) => !face.person).map((faces) => ({
      id: getTileId(faces[0]),
      face: faces[0],
      count: faces.length,
    })),
  );

  const selectedIds = new SvelteSet<string>();
  const selectedFaces = $derived(tiles.filter(({ id }) => selectedIds.has(id)).map(({ face }) => face));
  const selectedPeople = new SvelteMap<string, PersonResponseDto>();
  const isValid = $derived(canGroupFaces(selectedFaces, [...selectedPeople.values()]));
  let isGrouping = $state(false);
  let searchName = $state('');

  const similarFaceId = $derived((selectedFaces[0] ?? faces[0])?.id);
  const peopleQuery = createQuery(() => ({
    ...getAllPeopleQuery({ withHidden: false, closestAssetId: similarFaceId }),
    enabled: !!similarFaceId,
    placeholderData: keepPreviousData,
    staleTime: 0,
  }));
  const otherPeople = $derived.by(() => {
    const tileIds = new Set(tiles.map(({ id }) => id));
    return (peopleQuery.data?.people ?? []).filter(({ id }) => !tileIds.has(id));
  });
  const shownPeople = $derived(
    otherPeople.filter(
      ({ id, name }) =>
        selectedPeople.has(id) ||
        !searchName ||
        normalizeSearchString(name ?? '').includes(normalizeSearchString(searchName)),
    ),
  );

  const handleToggleFace = (id: string) => {
    if (!selectedIds.delete(id)) {
      selectedIds.add(id);
    }
  };

  const handleTogglePerson = (person: PersonResponseDto) => {
    if (!selectedPeople.delete(person.id)) {
      selectedPeople.set(person.id, person);
    }
  };

  const handleGroup = async () => {
    isGrouping = true;
    const person = await groupFaces(selectedFaces, [...selectedPeople.values()]);
    isGrouping = false;

    if (person) {
      selectedIds.clear();
      selectedPeople.clear();
    }
  };
</script>

<Modal title={$t('group_faces_title')} {onClose} size="large">
  <ModalBody>
    {#if isLoading}
      <div class="flex justify-center p-8">
        <LoadingSpinner />
      </div>
    {:else if tiles.length === 0}
      <Text color="muted">{$t('no_faces_found')}</Text>
    {:else}
      <Text color="muted" size="small">{description}</Text>
      <div class="mt-4 flex flex-wrap gap-4 p-1">
        {#each tiles as { id, face, count } (id)}
          <FaceTile
            {face}
            person={face.person}
            count={face.person ? count : undefined}
            selected={selectedIds.has(id)}
            onToggle={() => handleToggleFace(id)}
          />
        {/each}
      </div>

      {#if otherPeople.length > 0}
        <section class="mt-6" data-testid="existing-people">
          <Heading size="tiny">{$t('people')}</Heading>
          <Text color="muted" size="small" class="mb-4">{$t('group_faces_people_description')}</Text>
          <SearchBar bind:name={searchName} placeholder={$t('search_people')} showLoadingSpinner={false} />
          <div class="mt-4 flex flex-wrap gap-4 p-1">
            {#each shownPeople as person (person.id)}
              <FaceTile {person} selected={selectedPeople.has(person.id)} onToggle={() => handleTogglePerson(person)} />
            {/each}
          </div>
        </section>
      {/if}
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
        disabled={isGrouping || !isValid}
        onclick={handleGroup}
      >
        {$t('group_faces')}
      </Button>
    </HStack>
  </ModalFooter>
</Modal>
