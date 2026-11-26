const { getLogger } = require("log4js");

const {
  insertManyOptions,
  upsertManyOptions,
} = require("../../option/services/OptionService");

const QuestionModel = require("../models/QuestionModel");

const logger = getLogger();

async function insertManyQuestions(questions) {
  logger.info("QuestionService.InsertManyQuestions starts");

  const response = await questions.reduce(async (accum, question) => {
    const accumulator = await accum;
    const {
      options,
      description,
      explanation,
      timeLimit,
      points,
      difficulty,
      shuffleOptions,
    } = question;

    const optionIds = await insertManyOptions(options);

    const [response] = await QuestionModel.insertMany([
      {
        description,
        explanation,
        timeLimit,
        points,
        difficulty,
        shuffleOptions,
        options: optionIds,
      },
    ]);

    return Promise.resolve([...accumulator, response]);
  }, Promise.resolve([]));

  logger.info("QuestionService.InsertManyQuestions finished");
  return response.map((option) => option._id);
}

async function upsertManyQuestions(questions) {
  logger.info("QuestionService.upsertManyQuestions starts");

  const questionIds = await Promise.all(
    questions.map(async (question) => {
      const {
        _id,
        id,
        options,
        description,
        explanation,
        timeLimit,
        points,
        difficulty,
        shuffleOptions,
      } = question;

      const questionId = _id || id;

      const optionIds =
        options !== undefined ? await upsertManyOptions(options) : undefined;
      const questionFields = {};

      if (description !== undefined) questionFields.description = description;
      if (explanation !== undefined) questionFields.explanation = explanation;
      if (timeLimit !== undefined) questionFields.timeLimit = timeLimit;
      if (points !== undefined) questionFields.points = points;
      if (difficulty !== undefined) questionFields.difficulty = difficulty;
      if (shuffleOptions !== undefined) {
        questionFields.shuffleOptions = shuffleOptions;
      }

      if (questionId) {
        const existing = await QuestionModel.findById(questionId);
        if (existing) {
          if (optionIds !== undefined) {
            const existingOptSet = new Set(
              existing.options.map((optId) => optId.toString())
            );
            const newOptIds = optionIds.filter(
              (optId) => !existingOptSet.has(optId.toString())
            );
            if (newOptIds.length > 0) {
              questionFields.options = [...existing.options, ...newOptIds];
            }
          }

          if (Object.keys(questionFields).length > 0) {
            await QuestionModel.findByIdAndUpdate(
              questionId,
              { $set: questionFields },
              { new: true, runValidators: true }
            );
          }
          return existing._id;
        }
      }

      if (optionIds !== undefined) {
        questionFields.options = optionIds;
      }
      const created = await QuestionModel.create(questionFields);
      return created._id;
    })
  );

  logger.info("QuestionService.upsertManyQuestions finished");
  return questionIds;
}

module.exports = { insertManyQuestions, upsertManyQuestions };
