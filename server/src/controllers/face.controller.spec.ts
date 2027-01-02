import request from 'supertest';
import { FaceController } from 'src/controllers/face.controller.js';
import { PersonService } from 'src/services/person.service.js';
import { errorDto } from 'test/medium/responses.js';
import { newUuid } from 'test/small.factory.js';
import { ControllerContext, controllerSetup, mockBaseService } from 'test/utils.js';

describe(FaceController.name, () => {
  let ctx: ControllerContext;
  const service = mockBaseService(PersonService);

  beforeAll(async () => {
    ctx = await controllerSetup(FaceController, [{ provide: PersonService, useValue: service }]);
    return () => ctx.close();
  });

  beforeEach(() => {
    service.resetAllMocks();
    ctx.reset();
  });

  describe('POST /faces/group', () => {
    it('should be an authenticated route', async () => {
      await request(ctx.getHttpServer()).post('/faces/group');
      expect(ctx.authenticate).toHaveBeenCalled();
    });

    it('should require a second face or a person', async () => {
      const { status } = await request(ctx.getHttpServer())
        .post('/faces/group')
        .send({ faceIds: [newUuid()] });
      expect(status).toBe(400);
      expect(service.groupFaces).not.toHaveBeenCalled();
    });

    it('should reject duplicate faces', async () => {
      const id = newUuid();
      const { status, body } = await request(ctx.getHttpServer())
        .post('/faces/group')
        .send({ faceIds: [id, id] });
      expect(status).toBe(400);
      expect(body).toEqual(errorDto.validationError([{ path: ['faceIds'], message: 'Items must be unique' }]));
    });

    it('should accept a single face with a person', async () => {
      const dto = { faceIds: [newUuid()], personIds: [newUuid()] };
      const { status } = await request(ctx.getHttpServer()).post('/faces/group').send(dto);
      expect(status).toBe(200);
      expect(service.groupFaces).toHaveBeenCalledWith(undefined, dto);
    });

    it('should require a face', async () => {
      const { status } = await request(ctx.getHttpServer())
        .post('/faces/group')
        .send({ faceIds: [], personIds: [newUuid(), newUuid()] });
      expect(status).toBe(400);
      expect(service.groupFaces).not.toHaveBeenCalled();
    });

    it('should group faces', async () => {
      const faceIds = [newUuid(), newUuid()];
      const { status } = await request(ctx.getHttpServer()).post('/faces/group').send({ faceIds });
      expect(status).toBe(200);
      expect(service.groupFaces).toHaveBeenCalledWith(undefined, { faceIds });
    });
  });
});
