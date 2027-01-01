import type { Kysely } from 'kysely';
import { trim } from 'lodash-es';
import { InjectKysely } from 'nestjs-kysely';
import { DummyValue, GenerateSql } from 'src/decorators.js';
import { AssetVisibility } from 'src/enum.js';
import { withPerson } from 'src/repositories/person.repository.js';
import { DB } from 'src/schema/index.js';
import { asUuid, withEdits, withExif } from 'src/utils/database.js';

const escapeLikePattern = (value: string) => value.replaceAll(/[\\%_]/g, String.raw`\$&`);

const getFolderPrefix = (partialPath: string) => {
  const directory = trim(partialPath, '/');
  return escapeLikePattern(directory ? `/${directory}/` : '/');
};

export class ViewRepository {
  constructor(@InjectKysely() private db: Kysely<DB>) {}

  @GenerateSql({ params: [DummyValue.UUID] })
  async getUniqueOriginalPaths(userId: string) {
    const results = await this.db
      .selectFrom('asset')
      .select((eb) => eb.fn<string>('substring', ['asset.originalPath', eb.val('^(.*/)[^/]*$')]).as('directoryPath'))
      .distinct()
      .where('ownerId', '=', asUuid(userId))
      .where('visibility', '=', AssetVisibility.Timeline)
      .where('deletedAt', 'is', null)
      .where('fileCreatedAt', 'is not', null)
      .where('fileModifiedAt', 'is not', null)
      .where('localDateTime', 'is not', null)
      .orderBy('directoryPath', 'asc')
      .execute();

    return results.map((row) => row.directoryPath.replaceAll(/\/$/g, ''));
  }

  @GenerateSql({ params: [DummyValue.UUID, DummyValue.STRING] })
  async getAssetsByOriginalPath(userId: string, partialPath: string) {
    const prefix = getFolderPrefix(partialPath);

    return this.db
      .selectFrom('asset')
      .selectAll('asset')
      .$call(withExif)
      .where('ownerId', '=', asUuid(userId))
      .where('visibility', '=', AssetVisibility.Timeline)
      .where('deletedAt', 'is', null)
      .where('fileCreatedAt', 'is not', null)
      .where('fileModifiedAt', 'is not', null)
      .where('localDateTime', 'is not', null)
      .where('originalPath', 'like', `${prefix}%`)
      .where('originalPath', 'not like', `${prefix}%/%`)
      .orderBy(
        (eb) => eb.fn('regexp_replace', ['asset.originalPath', eb.val('.*/(.+)'), eb.val(String.raw`\1`)]),
        'asc',
      )
      .execute();
  }

  @GenerateSql({ params: [DummyValue.UUID, DummyValue.STRING] })
  getFacesByOriginalPath(userId: string, partialPath: string) {
    const prefix = getFolderPrefix(partialPath);

    return this.db
      .selectFrom('asset')
      .innerJoin('asset_face', 'asset_face.assetId', 'asset.id')
      .leftJoin('asset_exif', 'asset_exif.assetId', 'asset.id')
      .selectAll('asset_face')
      .select([
        'asset.type as assetType',
        'asset_exif.exifImageHeight',
        'asset_exif.exifImageWidth',
        'asset_exif.orientation',
      ])
      .select(withEdits)
      .select(withPerson({ viewingUserId: userId }))
      .where('asset.ownerId', '=', asUuid(userId))
      .where('asset.visibility', '=', AssetVisibility.Timeline)
      .where('asset.deletedAt', 'is', null)
      .where('asset.originalPath', 'like', `${prefix}%`)
      .where('asset.originalPath', 'not like', `${prefix}%/%`)
      .where('asset_face.deletedAt', 'is', null)
      .where('asset_face.isVisible', 'is', true)
      .orderBy('asset.originalPath')
      .orderBy('asset_face.frameTimestamp')
      .orderBy('asset_face.boundingBoxX1')
      .execute();
  }
}
