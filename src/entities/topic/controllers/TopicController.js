const TopicModel = require("../models/TopicModel");
const { findOrCreateTopic } = require("../services/TopicService");

async function getAllTopics(req, res) {
  const { logger } = req;
  logger.info("TopicController.getAllTopics starts");

  const topics = await TopicModel.find({}).sort({ name: 1 });

  logger.info("TopicController.getAllTopics finished");
  return res.json(topics);
}

async function postTopic(req, res) {
  const { body, logger } = req;
  logger.info("TopicController.postTopic starts");

  const { name } = body;
  const topicId = await findOrCreateTopic(name);
  const topic = await TopicModel.findById(topicId);

  logger.info("TopicController.postTopic finished");
  return res.json(topic);
}

module.exports = { getAllTopics, postTopic };
