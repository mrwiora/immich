import { Kysely } from 'kysely';
import { AssetType } from 'src/enum.js';
import { LoggingRepository } from 'src/repositories/logging.repository.js';
import { ViewRepository } from 'src/repositories/view-repository.js';
import { DB } from 'src/schema/index.js';
import { BaseService } from 'src/services/base.service.js';
import { newMediumService } from 'test/medium.factory.js';
import { newUuid } from 'test/small.factory.js';
import { getKyselyDB } from 'test/utils.js';

let defaultDatabase: Kysely<DB>;

const setup = () => {
  const { ctx } = newMediumService(BaseService, {
    database: defaultDatabase,
    real: [],
    mock: [LoggingRepository],
  });
  return { ctx, sut: ctx.get(ViewRepository) };
};

beforeAll(async () => {
  defaultDatabase = await getKyselyDB();
});

describe(ViewRepository.name, () => {
  describe('getAssetsByOriginalPath', () => {
    it('should only return assets directly in the folder', async () => {
      const { ctx, sut } = setup();
      const { user } = await ctx.newUser();
      const { asset } = await ctx.newAsset({ ownerId: user.id, originalPath: '/photos/a_b/1.jpg' });
      await ctx.newAsset({ ownerId: user.id, originalPath: '/photos/a_b/sub/2.jpg' });
      await ctx.newAsset({ ownerId: user.id, originalPath: '/photos/a-b/3.jpg' });
      await ctx.newAsset({ ownerId: user.id, originalPath: '/backup/photos/a_b/4.jpg' });
      const { asset: rootAsset } = await ctx.newAsset({ ownerId: user.id, originalPath: '/5.jpg' });

      const getIds = async (path: string) => {
        const assets = await sut.getAssetsByOriginalPath(user.id, path);
        return assets.map(({ id }) => id);
      };

      for (const path of ['/photos/a_b', '/photos/a_b/', 'photos/a_b']) {
        await expect(getIds(path)).resolves.toEqual([asset.id]);
      }
      await expect(getIds('/')).resolves.toEqual([rootAsset.id]);
    });
  });

  describe('getFacesByOriginalPath', () => {
    it('should only return visible faces of assets directly in the folder', async () => {
      const { ctx, sut } = setup();
      const { user } = await ctx.newUser();
      const { user: user2 } = await ctx.newUser();
      const { person } = await ctx.newPerson({ ownerId: user.id, name: 'Alice' });
      const { asset } = await ctx.newAsset({ ownerId: user.id, originalPath: '/photos/trip/1.jpg' });
      const { asset: video } = await ctx.newAsset({
        ownerId: user.id,
        originalPath: '/photos/trip/2.mp4',
        type: AssetType.Video,
      });
      const { asset: nested } = await ctx.newAsset({ ownerId: user.id, originalPath: '/photos/trip/sub/3.jpg' });
      const { asset: foreign } = await ctx.newAsset({ ownerId: user2.id, originalPath: '/photos/trip/4.jpg' });
      const { assetFace } = await ctx.newAssetFace({
        id: newUuid(),
        assetId: asset.id,
        personGroupId: person.personGroupId,
      });
      const { assetFace: videoFace } = await ctx.newAssetFace({
        id: newUuid(),
        assetId: video.id,
        frameTimestamp: 1500,
      });
      await ctx.newAssetFace({ assetId: asset.id, isVisible: false });
      await ctx.newAssetFace({ assetId: asset.id, deletedAt: new Date() });
      await ctx.newAssetFace({ assetId: nested.id });
      await ctx.newAssetFace({ assetId: foreign.id });

      await expect(sut.getFacesByOriginalPath(user.id, '/photos/trip')).resolves.toEqual([
        expect.objectContaining({
          id: assetFace.id,
          assetId: asset.id,
          assetType: AssetType.Image,
          person: expect.objectContaining({ personGroupId: person.personGroupId, name: 'Alice' }),
        }),
        expect.objectContaining({
          id: videoFace.id,
          assetId: video.id,
          assetType: AssetType.Video,
          frameTimestamp: 1500,
          originalFileName: video.originalFileName,
          person: null,
        }),
      ]);
    });
  });
});
