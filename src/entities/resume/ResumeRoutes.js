const { Router } = require("express");

const { BaseRequestHandler } = require("../../utilities/http/HttpUtils");
const {
  validateAccess,
  optionalValidateAccess,
} = require("../../middlewares/AuthMiddlewares");
const {
  postResume,
  getResumeById,
  getAllResumes,
} = require("./controllers/ResumeController");

const resumeRoutes = Router();

resumeRoutes.post("/", optionalValidateAccess, BaseRequestHandler(postResume));
resumeRoutes.get("/", validateAccess, BaseRequestHandler(getAllResumes));
resumeRoutes.get("/:resumeId", validateAccess, BaseRequestHandler(getResumeById));

module.exports = resumeRoutes;
