import { Router } from "express";
import {
  cityQuerySchema,
  climateFinderQuerySchema,
  climateRulesQuerySchema,
  modelRulesQuerySchema,
} from "../schemas/query.schema.js";
import { recommendSchema } from "../schemas/recommend.schema.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import { recommendRateLimiter } from "../middleware/rateLimit.js";
import { healthController } from "../controllers/health.controller.js";
import { metaController } from "../controllers/meta.controller.js";
import { recommendController } from "../controllers/recommend.controller.js";
import { citiesController, cityController, cityPointsController } from "../controllers/city.controller.js";
import { cityClimateController } from "../controllers/city-climate.controller.js";
import {
  climateBandsController,
  climateFinderController,
  climateMetricsController,
  climateRulesController,
} from "../controllers/climate.controller.js";
import {
  rulesController,
  rulesMetricsController,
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
apiRouter.get("/cities/points", cityPointsController);
apiRouter.get("/cities/:id", cityController);
apiRouter.get("/cities/:id/climate", cityClimateController);

apiRouter.get("/climate/bands", climateBandsController);
apiRouter.get("/climate/rules", validateQuery(climateRulesQuerySchema), climateRulesController);
apiRouter.get("/climate/finder", validateQuery(climateFinderQuerySchema), climateFinderController);
apiRouter.get("/model/climate-metrics", climateMetricsController);

apiRouter.get("/model/rules-metrics", rulesMetricsController);
apiRouter.get("/model/rules", validateQuery(modelRulesQuerySchema), rulesController);
