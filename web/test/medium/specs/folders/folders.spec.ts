import { Route } from '#lib/route.ts';
import { factory } from '#test/common/factories.ts';
import { expect, test } from '#test/medium/fixtures.ts';
import { AssetTypeEnum } from '@immich/sdk';

test.describe('folders', () => {
  test('trashing the only asset in a folder closes the viewer on the folder', async ({ page, data, api, app }) => {
    const asset = factory.asset({ originalPath: '/library/trip/beach.jpg', originalFileName: 'beach.jpg' });
    data.addAssets(asset);
    const folderUrl = Route.folders({ path: '/library/trip' });
    await page.goto(folderUrl);
    await app.timeline.thumbnail(asset).click();
    await app.viewer.waitForAsset(asset);

    await app.viewer.deleteButton.click();

    await expect(page).toHaveURL(folderUrl);
    await expect(app.viewer.root).toHaveCount(0);
    expect(api.deleteAssets).toHaveBeenCalledWith({ body: { ids: [asset.id], force: false } });
  });

  test('trashing an asset from the viewer removes it from the folder', async ({ page, data, api, app }) => {
    const asset = factory.asset({ originalPath: '/library/trip/a.jpg', originalFileName: 'a.jpg' });
    const next = factory.asset({ originalPath: '/library/trip/b.jpg', originalFileName: 'b.jpg' });
    data.addAssets([asset, next]);
    await page.goto(Route.folders({ path: '/library/trip' }));
    await app.timeline.thumbnail(asset).click();
    await app.viewer.waitForAsset(asset);

    await app.viewer.deleteButton.click();
    await app.viewer.waitForAsset(next);
    await app.viewer.backButton.click();

    await expect(app.timeline.thumbnail(next)).toBeVisible();
    await expect(app.timeline.thumbnail(asset)).toHaveCount(0);
    expect(api.deleteAssets).toHaveBeenCalledWith({ body: { ids: [asset.id], force: false } });
  });

  test('back from the viewer restores the folder scroll position', async ({ page, data, app }) => {
    const assets = data.addTimeline({ years: 1 });
    const asset = assets[200];
    await page.goto(Route.folders({ path: '/photos' }));
    await app.timeline.thumbnail(asset).scrollIntoViewIfNeeded();
    const scrollTopBefore = await app.folders.scrollTop();
    await app.timeline.thumbnail(asset).click();
    await app.viewer.waitForAsset(asset);

    await app.viewer.backButton.click();

    await expect(app.viewer.root).toBeHidden();
    await expect.poll(app.folders.currentScrollTop).toBe(scrollTopBefore);
  });

  test('groups faces of different photos in the folder into one person', async ({ page, data, api, app }) => {
    const photo = factory.asset({ originalPath: '/library/trip/a.jpg', originalFileName: 'a.jpg' });
    const video = factory.asset({
      type: AssetTypeEnum.Video,
      originalPath: '/library/trip/b.mp4',
      originalFileName: 'b.mp4',
    });
    const elsewhere = factory.asset({ originalPath: '/library/home/c.jpg', originalFileName: 'c.jpg' });
    const alice = factory.person({ name: 'Alice Johnson' });
    const aliceFaces = [factory.face({ person: alice }), factory.face({ person: alice })];
    const unassigned = factory.face();
    data
      .addAssets([photo, video, elsewhere])
      .addPeople(alice)
      .addFaces(photo.id, aliceFaces)
      .addFaces(video.id, unassigned)
      .addFaces(elsewhere.id, factory.face());
    await page.goto(Route.folders({ path: '/library/trip' }));
    await app.folders.groupFacesAction.click();

    await expect(app.viewer.selectableFace('face_unassigned')).toHaveCount(1);
    await app.viewer.selectableFace('Alice Johnson').click();
    await expect(app.viewer.groupFacesButton).toBeDisabled();
    await app.viewer.selectableFace('face_unassigned').click();
    await app.viewer.groupFacesButton.click();

    await expect(app.viewer.selectableFace('face_unassigned')).toHaveCount(0);
    await expect(app.viewer.selectableFace('Alice Johnson')).toHaveCount(1);
    expect(api.groupFaces).toHaveBeenCalledWith({ body: { faceIds: [aliceFaces[0].id, unassigned.id] } });
  });
});
