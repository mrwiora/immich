import { Route } from '#lib/route.ts';
import { factory } from '#test/common/factories.ts';
import { expect, test } from '#test/medium/fixtures.ts';
import { AssetTypeEnum } from '@immich/sdk';

test.describe('group faces dialog', () => {
  test('groups unassigned faces of a video into a new person', async ({ page, data, api, app }) => {
    const video = factory.asset({ type: AssetTypeEnum.Video, width: 4000, height: 3000 });
    const faces = [factory.face(), factory.face(), factory.face()];
    data.addAssets(video).addFaces(video.id, faces);
    await page.goto(Route.viewAsset({ id: video.id }));
    await app.viewer.openDetailPanel();
    await app.viewer.groupFacesAction.click();

    await app.viewer.selectableFace('face_unassigned').nth(0).click();
    await expect(app.viewer.groupFacesButton).toBeDisabled();
    await app.viewer.selectableFace('face_unassigned').nth(2).click();
    await app.viewer.groupFacesButton.click();

    await expect(app.viewer.selectableFace('face_unassigned')).toHaveCount(1);
    await expect(app.viewer.selectableFace('no_name')).toHaveCount(1);
    expect(api.groupFaces).toHaveBeenCalledWith({ body: { faceIds: [faces[0].id, faces[2].id] } });
  });

  test('adds the only face of a video to an existing person', async ({ page, data, api, app }) => {
    const video = factory.asset({ type: AssetTypeEnum.Video, width: 4000, height: 3000 });
    const face = factory.face();
    const alice = factory.person({ name: 'Alice Johnson' });
    const bob = factory.person({ name: 'Bob Smith' });
    data.addAssets(video).addPeople([alice, bob]).addFaces(video.id, face);
    await page.goto(Route.viewAsset({ id: video.id }));
    await app.viewer.openDetailPanel();
    await app.viewer.groupFacesAction.click();

    await app.viewer.selectableFace('face_unassigned').click();
    await expect(app.viewer.groupFacesButton).toBeDisabled();
    await page.getByPlaceholder('search_people').fill('ali');
    await expect(app.viewer.selectableFace('Bob Smith')).toHaveCount(0);
    await app.viewer.selectableFace('Alice Johnson').click();
    await app.viewer.groupFacesButton.click();

    await expect(app.viewer.selectableFace('face_unassigned')).toHaveCount(0);
    expect(api.groupFaces).toHaveBeenCalledWith({ body: { faceIds: [face.id], personIds: [alice.id] } });
    expect(api.getAllPeople).toHaveBeenCalledWith({ params: { withHidden: false, closestAssetId: face.id } });
    await page.getByRole('button', { name: 'close', exact: true }).last().click();
    await expect(app.viewer.personThumbnail(alice.name)).toBeVisible();
  });

  test('asks before merging existing people', async ({ page, data, api, app }) => {
    const asset = factory.asset({ width: 4000, height: 3000 });
    const alice = factory.person({ name: 'Alice Johnson' });
    const bob = factory.person({ name: 'Bob Smith' });
    const faces = [factory.face({ person: alice }), factory.face({ person: bob })];
    data.addAssets(asset).addPeople([alice, bob]).addFaces(asset.id, faces);
    await page.goto(Route.viewAsset({ id: asset.id }));
    await app.viewer.waitForAsset(asset);
    await app.viewer.openDetailPanel();
    await app.viewer.groupFacesAction.click();
    await app.viewer.selectableFace('Alice Johnson').click();
    await app.viewer.selectableFace('Bob Smith').click();

    await app.viewer.groupFacesButton.click();
    await app.dialogButton('cancel').click();
    expect(api.groupFaces).not.toHaveBeenCalled();

    await app.viewer.groupFacesButton.click();
    await app.dialogButton('merge').click();

    await expect(app.viewer.selectableFace('Bob Smith')).toHaveCount(0);
    expect(api.groupFaces).toHaveBeenCalledWith({ body: { faceIds: faces.map(({ id }) => id) } });
  });

  test('shows where the selected people appear and warns when they are seen together', async ({ page, data, app }) => {
    const video = factory.asset({
      type: AssetTypeEnum.Video,
      originalFileName: 'party.mp4',
      duration: 60_000,
      width: 4000,
      height: 3000,
    });
    const other = factory.asset({ type: AssetTypeEnum.Video, originalFileName: 'beach.mp4', duration: 30_000 });
    const alice = factory.person({ name: 'Alice Johnson' });
    data
      .addAssets([video, other])
      .addPeople(alice)
      .addFaces(video.id, [
        factory.face({ person: alice, frameTimestamp: 6000, appearances: [6000, 30_000] }),
        factory.face({ frameTimestamp: 12_000, appearances: [12_000, 42_000] }),
        factory.face({ frameTimestamp: 30_000, appearances: [30_000] }),
      ])
      .addFaces(other.id, factory.face({ person: alice, frameTimestamp: 3000, appearances: [3000] }));
    await page.goto(Route.viewAsset({ id: video.id }));
    await app.viewer.openDetailPanel();
    await app.viewer.groupFacesAction.click();
    const appearances = page.getByTestId('appearances');

    await app.viewer.selectableFace('face_unassigned').first().click();
    await expect(appearances).toContainText('party.mp4');
    await expect(appearances).toContainText('0:12 +1');
    await app.viewer.selectableFace('Alice Johnson').click();
    await expect(appearances).toContainText('beach.mp4');
    await expect(appearances.getByText('faces_seen_together_at')).toHaveCount(0);

    await appearances.getByRole('group', { name: 'Alice Johnson' }).first().getByRole('button').last().click();
    await expect(appearances.locator('video')).toHaveAttribute('src', /#t=30$/);

    await app.viewer.selectableFace('face_unassigned').last().click();
    await expect(appearances.getByText('faces_seen_together_at')).toBeVisible();
  });
});
