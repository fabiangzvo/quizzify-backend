const OptionModel = require("../models/OptionModel");
const { getLogger } = require("log4js");

const logger = getLogger();

async function insertManyOptions(options) {
  logger.info("OptionService.InsertManyOptions starts");
  const response = await OptionModel.insertMany(options);

  logger.info("OptionService.InsertManyOptions finished");
  return response.map((option) => option._id);
}

async function upsertManyOptions(options) {
  logger.info("OptionService.upsertManyOptions starts");

  const optionIds = await Promise.all(
    options.map(async ({ _id, id, description, isCorrect }) => {
      const optionId = _id || id;
      const optionFields = {};
      if (description !== undefined) optionFields.description = description;
      if (isCorrect !== undefined) optionFields.isCorrect = isCorrect;

      if (optionId) {
        const updated =
          Object.keys(optionFields).length > 0
            ? await OptionModel.findByIdAndUpdate(
                optionId,
                { $set: optionFields },
                { new: true }
              )
            : await OptionModel.findById(optionId);
        if (updated) return updated._id;
      }

      const created = await OptionModel.create(optionFields);
      return created._id;
    })
  );

  logger.info("OptionService.upsertManyOptions finished");
  return optionIds;
}

module.exports = { insertManyOptions, upsertManyOptions };
