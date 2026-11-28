import { Router } from "express";
import { cityQuerySchema, limitQuerySchema } from "../schemas/query.schema.js";
import { recommendSchema } from "../schemas/recommend.schema.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import { recommendRateLimiter } from "../middleware/rateLimit.js";
import { healthController } from "../controllers/health.controller.js";
import { metaController } from "../controllers/meta.controller.js";
import { recommendController } from "../controllers/recommend.controller.js";
import { citiesController, cityController } from "../controllers/city.controller.js";
import { typeController, typesController } from "../controllers/type.controller.js";
import {
  cityClimateController,
  climateClusterController,
  climateMetricsController,
  climateOverviewController,
} from "../controllers/climate.controller.js";
import {
  borderlineController,
  metricsController,
  projectionController,
  unusualController,
} from "../controllers/model.controller.js";

export const apiRouter = Router();

apiRouter.get("/health", healthController);
apiRouter.get("/meta", metaController);

apiRouter.post(
  "/recommend",
  recommendRateLimiter,
  validateBody(recommendSchema),
  recommendController,
);

apiRouter.get("/cities", validateQuery(cityQuerySchema), citiesController);
apiRouter.get("/cities/:id", cityController);
apiRouter.get("/cities/:id/climate", cityClimateController);

apiRouter.get("/types", typesController);
apiRouter.get("/types/:id", typeController);

apiRouter.get("/climate", climateOverviewController);
apiRouter.get("/climate/:id", climateClusterController);
apiRouter.get("/model/climate-metrics", climateMetricsController);

apiRouter.get("/model/metrics", metricsController);
apiRouter.get("/model/projection", projectionController);
apiRouter.get(
  "/model/borderline",
  validateQuery(limitQuerySchema),
  borderlineController,
);
apiRouter.get("/model/unusual", validateQuery(limitQuerySchema), unusualController);
