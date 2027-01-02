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
});
