const { schemasValidation } = require("../utilities/http/SchemasValidator");
const {
  ForbiddenError,
  UnauthorizedError,
} = require("../utilities/http/HttpErrors");
const {
  validateRoomAccessByCode,
} = require("../entities/room/services/RoomService");
const TestModel = require("../entities/test/models/TestModel");
const getTestDetailsSchema = require("../entities/test/schemas/GetTestDetails");

function validateRoomAccess({
  checkQuestion = false,
  checkTest = false,
  allowPublic = false,
} = {}) {
  return async (req, _res, next) => {
    try {
      const { params, query, user } = req;
      schemasValidation(getTestDetailsSchema, query);

      const { roomCode, participantName } = query;

      if (!roomCode && !user && !allowPublic) {
        throw new UnauthorizedError();
      }

      if (roomCode) {
        const room = await validateRoomAccessByCode({
          roomCode,
          testId: checkTest ? params.testId : undefined,
          user,
          participantName,
        });

        if (checkQuestion && params.questionId) {
          const test = await TestModel.findById(room.test).select("questions");
          if (
            !test ||
            !test.questions.some(
              (id) => String(id) === String(params.questionId)
            )
          ) {
            throw new ForbiddenError(
              "Question does not belong to this room's test"
            );
          }
        }

        req.room = room;
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
}

module.exports = { validateRoomAccess };
