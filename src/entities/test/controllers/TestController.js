const TestModel = require("../../test/models/TestModel");
const {
  schemasValidation,
} = require("../../../utilities/http/SchemasValidator");
const { NotFoundError } = require("../../../utilities/http/HttpErrors");
const {
  insertManyQuestions,
  upsertManyQuestions,
} = require("../../question/services/QuestionService");

const createTestSchema = require("../schemas/CreateTest");
const updateTestSchema = require("../schemas/UpdateTest");

async function postTest(req, res) {
  const { body, logger } = req;
  logger.info("TestController.postTest starts");

  schemasValidation(createTestSchema, body);

  const { title, questions, description, topic } = body;

  const insertedQuestions = await insertManyQuestions(questions);

  const insertedTest = await TestModel.insertMany([
    { title, description, questions: insertedQuestions, topic },
  ]);

  logger.info("TestController.postTest finished");
  return res.json(insertedTest);
}

async function getTestById(req, res) {
  const { params, logger } = req;
  logger.info("TestController.getTest starts");

  const { testId } = params;

  const test = await TestModel.findById(testId).populate({
    path: "questions",
    populate: {
      path: "options",
    },
  });

  logger.info("TestController.getTest finished");
  return res.json(test);
}

async function getAllTests(req, res) {
  const { logger } = req;
  logger.info("TestController.getTest starts");

  const tests = await TestModel.find({});

  const response = tests.map(
    ({ title, questions, description, _id, topic }) => ({
      id: _id,
      title,
      total: questions.length,
      description,
      topic,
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

  const { title, description, topic, questions } = body;
  const updateFields = {};

  if (title !== undefined) updateFields.title = title;
  if (description !== undefined) updateFields.description = description;
  if (topic !== undefined) updateFields.topic = topic;

  if (questions !== undefined) {
    const upsertedIds = await upsertManyQuestions(questions);
    const existingSet = new Set(
      existingTest.questions.map((id) => id.toString())
    );
    const newQuestionIds = upsertedIds.filter(
      (id) => !existingSet.has(id.toString())
    );
    if (newQuestionIds.length > 0) {
      updateFields.questions = [...existingTest.questions, ...newQuestionIds];
    }
  }

  const populateQuery = {
    path: "questions",
    populate: {
      path: "options",
    },
  };

  const updatedTest =
    Object.keys(updateFields).length > 0
      ? await TestModel.findByIdAndUpdate(
          testId,
          { $set: updateFields },
          { new: true }
        ).populate(populateQuery)
      : await TestModel.findById(testId).populate(populateQuery);

  logger.info("TestController.updateTest finished");
  return res.json(updatedTest);
}

module.exports = {
  postTest,
  getAllTests,
  getTestById,
  updateTest,
};
