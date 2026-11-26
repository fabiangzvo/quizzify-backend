const { Router } = require("express");

const { BaseRequestHandler } = require("../../utilities/http/HttpUtils");
const {
  postTest,
  getTestById,
  getAllTests,
  updateTest,
} = require("./controllers/TestController");

const testsRoutes = Router();

testsRoutes.post("/", BaseRequestHandler(postTest));
testsRoutes.get("/", BaseRequestHandler(getAllTests));
testsRoutes.get("/:testId", BaseRequestHandler(getTestById));
testsRoutes.put("/:testId", BaseRequestHandler(updateTest));

module.exports = testsRoutes;
