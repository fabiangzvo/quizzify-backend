const { Router } = require("express");

const { BaseRequestHandler } = require("../../utilities/http/HttpUtils");
const {
  postTest,
  getTestById,
  getAllTests,
  updateTest,
  getTestDetails,
  updateTestPublishStatus,
} = require("./controllers/TestController");

const testsRoutes = Router();

testsRoutes.post("/", BaseRequestHandler(postTest));
testsRoutes.get("/", BaseRequestHandler(getAllTests));
testsRoutes.get("/:testId/details", BaseRequestHandler(getTestDetails));
testsRoutes.get("/:testId", BaseRequestHandler(getTestById));
testsRoutes.put("/:testId", BaseRequestHandler(updateTest));
testsRoutes.patch("/:testId/publish", BaseRequestHandler(updateTestPublishStatus));
testsRoutes.put("/:testId/publish", BaseRequestHandler(updateTestPublishStatus));

module.exports = testsRoutes;
