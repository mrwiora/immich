import cv2
import numpy as np
from immich_model.constants import FACE_DETECTION_SIZE as DET_SIZE
from numpy.typing import NDArray

from immich_ml.models.base import InferenceModel
from immich_ml.models.transforms import decode_pil, letterbox, normalize, widen
from immich_ml.schemas import FaceDetectionOptions, FaceDetectionOutput, ModelSource, ModelTask, ModelType, Shape
from immich_ml.sessions.policy import ShapePolicy

from ._ops import decode_scrfd, nms

TILE_OVERLAP = 160  # px shared by neighbouring tiles, so a face cut by one tile is whole in the next
# a tile detection this close (px) to an inner tile border is cut off by it; a neighbouring tile
# or the whole-image pass sees that face whole, so the cut box is dropped
TILE_BORDER_MARGIN = 4

Detections = tuple[NDArray[np.float32], NDArray[np.float32], NDArray[np.float32]]


def tile_origins(length: int, tile: int, overlap: int) -> list[int]:
    step = tile - overlap
    origins = list(range(0, max(length - tile, 0) + 1, step))
    if origins[-1] + tile < length:
        origins.append(length - tile)
    return origins


class FaceDetector(InferenceModel[FaceDetectionOptions]):
    depends = []
    identity = (ModelType.DETECTION, ModelTask.FACIAL_RECOGNITION)
    sources = (ModelSource.INSIGHTFACE,)
    shape_policy = ShapePolicy(dims=(Shape(batch=1, height=DET_SIZE, width=DET_SIZE),))

    def _predict(self, inputs: NDArray[np.uint8] | bytes, options: FaceDetectionOptions) -> FaceDetectionOutput:
        image = np.asarray(decode_pil(inputs))
        canvas, scale = letterbox(image, DET_SIZE)
        scores, boxes, kps = self._detect(canvas, options.min_score)
        boxes, kps = boxes / scale, kps / scale

        if options.tiled_detection:
            t_scores, t_boxes, t_kps = self._detect_tiles(image, options.min_score, options.tile_scale)
            scores = np.concatenate([scores, t_scores])
            boxes = np.concatenate([boxes, t_boxes])
            kps = np.concatenate([kps, t_kps])

        keep = nms(boxes, scores)

        return {
            "boxes": boxes[keep].round(),
            "scores": scores[keep],
            "landmarks": kps[keep].reshape(-1, 5, 2),
        }

    def _detect(self, canvas: NDArray[np.uint8], min_score: float) -> Detections:
        """One detector pass on a DET_SIZE x DET_SIZE canvas; scores, boxes and landmarks in canvas pixels."""
        session = self.session.for_shape(self.shape_policy.dims[0])
        blob: NDArray[np.float32] | NDArray[np.uint8] = (
            canvas[None]
            if session.normalizes_input
            else normalize(canvas.astype(np.float32), 127.5, 128).transpose(2, 0, 1)[None]
        )

        heads = [widen(head) for head in session.run(None, {session.get_inputs()[0].name: blob})]
        scores, boxes, kps = decode_scrfd(heads, DET_SIZE)

        candidates = scores >= min_score
        return scores[candidates], boxes[candidates], kps[candidates]

    def _detect_tiles(self, image: NDArray[np.uint8], min_score: float, tile_scale: float) -> Detections:
        """Detector passes on overlapping DET_SIZE tiles; results in image pixels."""
        if tile_scale != 1.0:
            interpolation = cv2.INTER_AREA if tile_scale < 1.0 else cv2.INTER_LINEAR
            image = np.asarray(
                cv2.resize(image, None, fx=tile_scale, fy=tile_scale, interpolation=interpolation), np.uint8
            )
        height, width = image.shape[:2]
        empty = (np.zeros(0, np.float32), np.zeros((0, 4), np.float32), np.zeros((0, 10), np.float32))
        if height <= DET_SIZE and width <= DET_SIZE:
            return empty  # the whole-image pass already sees the image at this scale or larger

        overlap = TILE_OVERLAP
        found = [empty]
        canvas = np.zeros((DET_SIZE, DET_SIZE, 3), dtype=np.uint8)
        for y0 in tile_origins(height, DET_SIZE, overlap):
            for x0 in tile_origins(width, DET_SIZE, overlap):
                crop = image[y0 : y0 + DET_SIZE, x0 : x0 + DET_SIZE]
                canvas.fill(0)
                canvas[: crop.shape[0], : crop.shape[1]] = crop
                scores, boxes, kps = self._detect(canvas, min_score)

                cut = np.zeros(len(boxes), dtype=bool)
                if x0 > 0:
                    cut |= boxes[:, 0] < TILE_BORDER_MARGIN
                if y0 > 0:
                    cut |= boxes[:, 1] < TILE_BORDER_MARGIN
                if x0 + DET_SIZE < width:
                    cut |= boxes[:, 2] > DET_SIZE - TILE_BORDER_MARGIN
                if y0 + DET_SIZE < height:
                    cut |= boxes[:, 3] > DET_SIZE - TILE_BORDER_MARGIN

                offset = np.array([x0, y0], dtype=np.float32)
                found.append(
                    (
                        scores[~cut],
                        (boxes[~cut] + np.tile(offset, 2)) / tile_scale,
                        (kps[~cut] + np.tile(offset, 5)) / tile_scale,
                    )
                )

        scores, boxes, kps = (np.concatenate(parts) for parts in zip(*found))
        return scores, boxes, kps
