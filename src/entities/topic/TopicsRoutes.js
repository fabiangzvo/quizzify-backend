const { Router } = require("express");

const { BaseRequestHandler } = require("../../utilities/http/HttpUtils");
const { getAllTopics, postTopic } = require("./controllers/TopicController");

const topicsRoutes = Router();

topicsRoutes.get("/", BaseRequestHandler(getAllTopics));
topicsRoutes.post("/", BaseRequestHandler(postTopic));

module.exports = topicsRoutes;
