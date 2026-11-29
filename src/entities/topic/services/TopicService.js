const { Types } = require("mongoose");
const { getLogger } = require("log4js");

const { NotFoundError } = require("../../../utilities/http/HttpErrors");
const TopicModel = require("../models/TopicModel");

const logger = getLogger();

function isValidObjectId(value) {
  return (
    typeof value === "string" &&
    Types.ObjectId.isValid(value) &&
    String(new Types.ObjectId(value)) === value
  );
}

async function findOrCreateTopic(topicInput) {
  if (isValidObjectId(topicInput)) {
    const existingById = await TopicModel.findById(topicInput);
    if (!existingById) {
      throw new NotFoundError(`Topic ${topicInput} not found`);
    }
    return existingById._id;
  }

  const normalizedName = String(topicInput).trim().toLowerCase();
  const existingByName = await TopicModel.findOne({ name: normalizedName });
  if (existingByName) {
    return existingByName._id;
  }

  const created = await TopicModel.create({ name: normalizedName });
  return created._id;
}

async function resolveTopicIds(topics) {
  logger.info("TopicService.resolveTopicIds starts");

  const resolvedIds = await Promise.all(
    topics.map((topic) => findOrCreateTopic(topic))
  );

  const uniqueIds = [];
  const seen = new Set();
  for (const id of resolvedIds) {
    const key = id.toString();
    if (!seen.has(key)) {
      seen.add(key);
      uniqueIds.push(id);
    }
  }

  logger.info("TopicService.resolveTopicIds finished");
  return uniqueIds;
}

module.exports = { findOrCreateTopic, resolveTopicIds };
