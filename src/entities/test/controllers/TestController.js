const TestModel = require("../../test/models/TestModel");
const ResumeModel = require("../../resume/models/ResumeModel");
const {
  schemasValidation,
} = require("../../../utilities/http/SchemasValidator");
const {
  ForbiddenError,
  NotFoundError,
} = require("../../../utilities/http/HttpErrors");
const {
  insertManyQuestions,
  upsertManyQuestions,
} = require("../../question/services/QuestionService");
const { resolveTopicIds } = require("../../topic/services/TopicService");
const { formatRoomDates } = require("../../room/services/RoomService");

const createTestSchema = require("../schemas/CreateTest");
const updateTestSchema = require("../schemas/UpdateTest");
const publishTestSchema = require("../schemas/PublishTest");

async function postTest(req, res) {
  const { body, logger } = req;
  logger.info("TestController.postTest starts");

  schemasValidation(createTestSchema, body);

  const { title, questions, description, topics, isPublished } = body;

  const [insertedQuestions, topicIds] = await Promise.all([
    insertManyQuestions(questions),
    resolveTopicIds(topics),
  ]);

  const testPayload = {
    title,
    description,
    questions: insertedQuestions,
    topics: topicIds,
  };
  if (isPublished !== undefined) {
    testPayload.isPublished = isPublished;
  }

  const insertedTest = await TestModel.insertMany([testPayload]);

  logger.info("TestController.postTest finished");
  return res.json(insertedTest);
}

async function getTestById(req, res) {
  const { params, user, logger } = req;
  logger.info("TestController.getTest starts");

  const { testId } = params;

  const test = await TestModel.findById(testId)
    .populate({
      path: "questions",
      select: "-explanation",
      populate: {
        path: "options",
        select: "-isCorrect",
      },
    })
    .populate("topics");

  if (!test) {
    throw new NotFoundError("Test not found");
  }

  if (!user && !test.isPublished) {
    throw new ForbiddenError("Test is not published");
  }

  logger.info("TestController.getTest finished");
  return res.json(test);
}

async function getAllTests(req, res) {
  const { user, logger } = req;
  logger.info("TestController.getAllTests starts");

  const filter = user ? {} : { isPublished: true };
  const tests = await TestModel.find(filter).populate("topics");

  const response = tests.map(
    ({ title, questions, description, _id, topics, isPublished }) => ({
      id: _id,
      title,
      total: questions.length,
      description,
      topics,
      isPublished: Boolean(isPublished),
    }),
  );

  logger.info("TestController.getTest finished");

  return res.json(response);
}

async function updateTest(req, res) {
  const { params, body, logger } = req;
  logger.info("TestController.updateTest starts");

  schemasValidation(updateTestSchema, body);

  const { testId } = params;
  const existingTest = await TestModel.findById(testId);

  if (!existingTest) {
    throw new NotFoundError("Test not found");
  }

  const { title, description, topics, questions, isPublished } = body;
  const updateFields = {};

  if (title !== undefined) updateFields.title = title;
  if (description !== undefined) updateFields.description = description;
  if (isPublished !== undefined) updateFields.isPublished = isPublished;
  if (topics !== undefined) {
    updateFields.topics = await resolveTopicIds(topics);
  }

  if (questions !== undefined) {
    const upsertedIds = await upsertManyQuestions(questions);
    const existingSet = new Set(
      existingTest.questions.map((id) => id.toString()),
    );
    const newQuestionIds = upsertedIds.filter(
      (id) => !existingSet.has(id.toString()),
    );
    if (newQuestionIds.length > 0) {
      updateFields.questions = [...existingTest.questions, ...newQuestionIds];
    }
  }

  const populateQuery = [
    {
      path: "questions",
      populate: {
        path: "options",
      },
    },
    { path: "topics" },
  ];

  const updatedTest =
    Object.keys(updateFields).length > 0
      ? await TestModel.findByIdAndUpdate(
          testId,
          { $set: updateFields },
          { new: true },
        ).populate(populateQuery)
      : await TestModel.findById(testId).populate(populateQuery);

  logger.info("TestController.updateTest finished");
  return res.json(updatedTest);
}

async function getTestDetails(req, res) {
  const { params, room, user, logger } = req;
  logger.info("TestController.getTestDetails starts");

  const { testId } = params;

  const [test, totalAttempts] = await Promise.all([
    TestModel.findById(testId)
      .populate({
        path: "questions",
        select: "timeLimit points difficulty",
      })
      .populate("topics"),
    ResumeModel.countDocuments({ test: testId }),
  ]);

  if (!test) {
    throw new NotFoundError("Test not found");
  }

  if (!room && !user && !test.isPublished) {
    throw new ForbiddenError("Test is not published");
  }

  const difficultyBreakdown = { easy: 0, medium: 0, hard: 0 };
  let totalTimeLimit = 0;
  let totalPoints = 0;

  for (const question of test.questions) {
    totalTimeLimit += question.timeLimit ?? 30;
    totalPoints += question.points ?? 1000;
    const level = question.difficulty ?? "medium";
    if (difficultyBreakdown[level] !== undefined) {
      difficultyBreakdown[level] += 1;
    }
  }

  logger.info("TestController.getTestDetails finished");
  return res.json({
    _id: test._id,
    title: test.title,
    description: test.description,
    topics: test.topics,
    isPublished: Boolean(test.isPublished),
    totalQuestions: test.questions.length,
    questions: test.questions.map(({ _id }) => _id),
    totalTimeLimit,
    totalPoints,
    difficultyBreakdown,
    totalAttempts,
    ...(room ? { room: formatRoomDates(room) } : {}),
  });
}

async function updateTestPublishStatus(req, res) {
  const { params, body, logger } = req;
  logger.info("TestController.updateTestPublishStatus starts");

  schemasValidation(publishTestSchema, body);

  const { testId } = params;
  const { isPublished } = body;

  const updatedTest = await TestModel.findByIdAndUpdate(
    testId,
    { $set: { isPublished } },
    { new: true }
  );

  if (!updatedTest) {
    throw new NotFoundError("Test not found");
  }

  logger.info("TestController.updateTestPublishStatus finished");
  return res.json(updatedTest);
}

module.exports = {
  postTest,
  getAllTests,
  getTestById,
  updateTest,
  getTestDetails,
  updateTestPublishStatus,
};
