const { Router } = require("express");

const { BaseRequestHandler } = require("../../utilities/http/HttpUtils");
const {
  validateAccess,
  optionalValidateAccess,
} = require("../../middlewares/AuthMiddlewares");
const { validateRoomAccess } = require("../../middlewares/RoomAccessMiddleware");
const {
  postTest,
  getTestById,
  getAllTests,
  updateTest,
  getTestDetails,
  updateTestPublishStatus,
} = require("./controllers/TestController");

const testsRoutes = Router();

testsRoutes.post("/", validateAccess, BaseRequestHandler(postTest));
testsRoutes.get("/", validateAccess, BaseRequestHandler(getAllTests));
testsRoutes.get(
  "/:testId/details",
  optionalValidateAccess,
  validateRoomAccess({ checkTest: true }),
  BaseRequestHandler(getTestDetails)
);
testsRoutes.get("/:testId", validateAccess, BaseRequestHandler(getTestById));
testsRoutes.put("/:testId", validateAccess, BaseRequestHandler(updateTest));
testsRoutes.patch(
  "/:testId/publish",
  validateAccess,
  BaseRequestHandler(updateTestPublishStatus)
);
testsRoutes.put(
  "/:testId/publish",
  validateAccess,
  BaseRequestHandler(updateTestPublishStatus)
);

module.exports = testsRoutes;
