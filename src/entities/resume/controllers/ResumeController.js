const { Types } = require("mongoose");

const ResumeModel = require("../../resume/models/ResumeModel");
const TestModel = require("../../test/models/TestModel");
const RoomModel = require("../../room/models/RoomModel");
const {
  schemasValidation,
} = require("../../../utilities/http/SchemasValidator");
const {
  BadRequestError,
  UnauthorizedError,
} = require("../../../utilities/http/HttpErrors");
const { validateRoomAvailability } = require("../../room/services/RoomService");

const createResumeSchema = require("../schemas/CreateResume");
const getAllResumesSchema = require("../schemas/getAllResumes");

async function postResume(req, res) {
  const { body, user: authUser, logger } = req;
  logger.info("ResumeController.postResume starts");

  schemasValidation(createResumeSchema, body);
  const {
    time,
    correctAnswers,
    rating,
    test,
    presentedAt,
    answers,
    user,
    room,
    participantName,
  } = body;

  const resolvedUserId = (authUser && authUser._id) || user || null;

  if (room) {
    const existingRoom = await RoomModel.findById(room);
    await validateRoomAvailability(
      existingRoom,
      resolvedUserId,
      participantName
    );

    if (!existingRoom.allowGuest && !resolvedUserId) {
      throw new UnauthorizedError("Authentication required for this room");
    }

    if (!resolvedUserId && (!participantName || !participantName.trim())) {
      throw new BadRequestError(
        "participantName is required for guest participants",
      );
    }
  } else if (!resolvedUserId) {
    throw new UnauthorizedError("Authentication required");
  }

  const resumePayload = {
    time,
    correctAnswers,
    rating,
    test,
    presentedAt,
    answers,
  };

  if (resolvedUserId) resumePayload.user = resolvedUserId;
  if (room) resumePayload.room = room;
  if (participantName) resumePayload.participantName = participantName.trim();

  const insertedResume = await ResumeModel.insertMany([resumePayload]);

  const resume = await insertedResume.reduce(
    async (
      accum,
      { time, correctAnswers, rating, test: testId, presentedAt, answers, _id },
    ) => {
      const accumulator = await accum;

      const test = await TestModel.findById(testId);

      return [
        ...accumulator,
        {
          time,
          correctAnswers,
          rating,
          presentedAt,
          answers,
          test,
          _id: _id,
        },
      ];
    },
    Promise.resolve([]),
  );

  logger.info("ResumeController.postResume finished");
  return res.json(resume);
}

async function getResumeById(req, res) {
  const { query, logger } = req;
  logger.info("ResumeController.getResumeById starts");

  const { resumeId } = query;

  const test = await ResumeModel.findById(resumeId);

  logger.info("ResumeController.getResumeById finished");
  return res.json(test);
}

async function getAllResumes(req, res) {
  const { logger, query } = req;
  logger.info("ResumeController.getAllResumes starts");

  schemasValidation(getAllResumesSchema, query);

  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));

  const pipeline = [
    { $match: { user: new Types.ObjectId(query.userId) } },
    {
      $lookup: {
        from: "tests",
        localField: "test",
        foreignField: "_id",
        as: "test",
      },
    },
    {
      $unwind: {
        path: "$test",
        preserveNullAndEmptyArrays: true,
      },
    },
  ];

  if (query.search && query.search.trim()) {
    const escapedSearch = query.search
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    pipeline.push({
      $match: {
        "test.title": { $regex: escapedSearch, $options: "i" },
      },
    });
  }

  const result = await ResumeModel.aggregatePaginate(
    ResumeModel.aggregate(pipeline),
    {
      page,
      limit,
      sort: { createdAt: -1 },
    },
  );

  logger.info("ResumeController.getAllResumes finished");

  return res.json(result);
}

module.exports = { getAllResumes, getResumeById, postResume };
