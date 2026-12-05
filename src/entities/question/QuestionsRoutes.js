const { Router } = require("express");

const { BaseRequestHandler } = require("../../utilities/http/HttpUtils");
const { optionalValidateAccess } = require("../../middlewares/AuthMiddlewares");
const { validateRoomAccess } = require("../../middlewares/RoomAccessMiddleware");
const { getQuestionById } = require("./controllers/QuestionController");

const questionsRoutes = Router();

questionsRoutes.get(
  "/:questionId",
  optionalValidateAccess,
  validateRoomAccess({ checkQuestion: true }),
  BaseRequestHandler(getQuestionById)
);

module.exports = questionsRoutes;
