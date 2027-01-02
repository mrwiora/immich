import { mapAsset } from 'src/dtos/asset-response.dto.js';
import { AssetType } from 'src/enum.js';
import { ViewService } from 'src/services/view.service.js';
import { AssetFaceFactory } from 'test/factories/asset-face.factory.js';
import { AssetFactory } from 'test/factories/asset.factory.js';
import { authStub } from 'test/fixtures/auth.stub.js';
import { getForAsset, getForAssetFace } from 'test/mappers.js';
import { ServiceMocks, newTestService } from 'test/utils.js';

describe(ViewService.name, () => {
  let sut: ViewService;
  let mocks: ServiceMocks;

  beforeEach(() => {
    ({ sut, mocks } = newTestService(ViewService));
  });

  it('should work', () => {
    expect(sut).toBeDefined();
  });

  describe('getUniqueOriginalPaths', () => {
    it('should return unique original paths', async () => {
      const mockPaths = ['path1', 'path2', 'path3'];
      mocks.view.getUniqueOriginalPaths.mockResolvedValue(mockPaths);

      const result = await sut.getUniqueOriginalPaths(authStub.admin);

      expect(result).toEqual(mockPaths);
      expect(mocks.view.getUniqueOriginalPaths).toHaveBeenCalledWith(authStub.admin.user.id);
    });
  });

  describe('getAssetsByOriginalPath', () => {
    it('should return assets by original path', async () => {
      const path = '/asset';

      const asset1 = AssetFactory.create({ originalPath: '/asset/path1' });
      const asset2 = AssetFactory.create({ originalPath: '/asset/path2' });

      const mockAssets = [asset1, asset2];

      const mockAssetReponseDto = mockAssets.map((asset) => mapAsset(getForAsset(asset), { auth: authStub.admin }));

      mocks.view.getAssetsByOriginalPath.mockResolvedValue(mockAssets as any);

      const result = await sut.getAssetsByOriginalPath(authStub.admin, path);
      expect(result).toEqual(mockAssetReponseDto);
      await expect(mocks.view.getAssetsByOriginalPath(authStub.admin.user.id, path)).resolves.toEqual(mockAssets);
    });
  });

  describe('getFacesByOriginalPath', () => {
    it('should return faces with the asset they were found in', async () => {
      const face = AssetFaceFactory.create({ frameTimestamp: 1500, appearances: [500, 1500] });
      mocks.view.getFacesByOriginalPath.mockResolvedValue([
        {
          ...getForAssetFace(face),
          assetType: AssetType.Video,
          originalFileName: 'video.mp4',
          duration: 10_000,
          edits: [],
          exifImageHeight: 500,
          exifImageWidth: 400,
          orientation: null,
        },
      ]);

      await expect(sut.getFacesByOriginalPath(authStub.admin, '/videos')).resolves.toEqual([
        expect.objectContaining({
          id: face.id,
          assetId: face.assetId,
          assetType: AssetType.Video,
          frameTimestamp: 1500,
          appearances: [500, 1500],
          originalFileName: 'video.mp4',
          duration: 10_000,
          person: null,
        }),
      ]);
      expect(mocks.view.getFacesByOriginalPath).toHaveBeenCalledWith(authStub.admin.user.id, '/videos');
    });
  });
});
