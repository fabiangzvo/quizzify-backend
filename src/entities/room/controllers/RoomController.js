const dayjs = require("dayjs");
const { Types } = require("mongoose");

const {
  schemasValidation,
} = require("../../../utilities/http/SchemasValidator");
const {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} = require("../../../utilities/http/HttpErrors");
const RoomModel = require("../models/RoomModel");
const TestModel = require("../../test/models/TestModel");
const ResumeModel = require("../../resume/models/ResumeModel");
const {
  generateUniqueRoomCode,
  validateDateRange,
  formatRoomDates,
  validateRoomAvailability,
} = require("../services/RoomService");

const createRoomSchema = require("../schemas/CreateRoom");
const updateRoomSchema = require("../schemas/UpdateRoom");
const getRoomsSchema = require("../schemas/GetRooms");

async function createRoom(req, res) {
  const { body, user, logger } = req;
  logger.info("RoomController.createRoom starts");

  schemasValidation(createRoomSchema, body);

  const { title, test, startDate, endDate, isActive, maxAttempts, allowGuest } =
    body;

  const existingTest = await TestModel.findById(test);
  if (!existingTest) {
    throw new NotFoundError("Test not found");
  }

  const parsedDates = validateDateRange(startDate, endDate);
  const code = await generateUniqueRoomCode();

  const roomPayload = {
    title: title || existingTest.title,
    test,
    owner: user._id,
    code,
    startDate: parsedDates.startDate,
    endDate: parsedDates.endDate,
  };

  if (isActive !== undefined) roomPayload.isActive = isActive;
  if (maxAttempts !== undefined) roomPayload.maxAttempts = maxAttempts;
  if (allowGuest !== undefined) roomPayload.allowGuest = allowGuest;

  const createdRoom = await RoomModel.create(roomPayload);

  return res.json(formatRoomDates(createdRoom));
  logger.info("RoomController.createRoom finished");
}

async function getMyRooms(req, res) {
  const { user, query, logger } = req;
  logger.info("RoomController.getMyRooms starts");

  schemasValidation(getRoomsSchema, query);

  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));

  const matchStage = { owner: new Types.ObjectId(user._id) };
  if (query.isActive !== undefined) {
    matchStage.isActive = query.isActive === "true";
  }

  const pipeline = [
    { $match: matchStage },
    {
      $lookup: {
        from: "tests",
        localField: "test",
        foreignField: "_id",
        pipeline: [
          { $project: { title: 1, description: 1, topics: 1, isPublished: 1 } },
        ],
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
    const searchRegex = new RegExp(escapedSearch, "i");
    pipeline.push({
      $match: {
        $or: [{ title: searchRegex }, { "test.title": searchRegex }],
      },
    });
  }

  pipeline.push(
    {
      $lookup: {
        from: "resume",
        localField: "_id",
        foreignField: "room",
        pipeline: [
          {
            $group: {
              _id: {
                $cond: [
                  { $ifNull: ["$user", false] },
                  { $concat: ["user:", { $toString: "$user" }] },
                  {
                    $concat: [
                      "guest:",
                      {
                        $toLower: {
                          $trim: {
                            input: { $ifNull: ["$participantName", "guest"] },
                          },
                        },
                      },
                    ],
                  },
                ],
              },
              attempts: { $sum: 1 },
            },
          },
          {
            $group: {
              _id: null,
              totalParticipants: { $sum: 1 },
              totalAttempts: { $sum: "$attempts" },
            },
          },
        ],
        as: "participantsMeta",
      },
    },
    {
      $addFields: {
        totalParticipants: {
          $ifNull: [
            { $arrayElemAt: ["$participantsMeta.totalParticipants", 0] },
            0,
          ],
        },
        totalAttempts: {
          $ifNull: [
            { $arrayElemAt: ["$participantsMeta.totalAttempts", 0] },
            0,
          ],
        },
      },
    },
    {
      $project: {
        participantsMeta: 0,
      },
    },
  );

  const aggregate = RoomModel.aggregate(pipeline);

  const result = await RoomModel.aggregatePaginate(aggregate, {
    page,
    limit,
    sort: { createdAt: -1 },
  });

  logger.info("RoomController.getMyRooms finished");
  return res.json({
    ...result,
    data: result.data.map(formatRoomDates),
  });
}

async function joinRoomByCode(req, res) {
  const { params, query, user, logger } = req;
  logger.info("RoomController.joinRoomByCode starts");

  const normalizedCode = String(params.code || "")
    .trim()
    .toUpperCase();

  const room = await RoomModel.findOne({ code: normalizedCode }).populate({
    path: "test",
  });

  if (!room) {
    throw new NotFoundError("Room not found");
  }

  if (!room.allowGuest && !user) {
    throw new UnauthorizedError("Authentication required to join this room");
  }

  await validateRoomAvailability(
    room,
    user ? user._id : null,
    query.participantName
  );

  logger.info("RoomController.joinRoomByCode finished");
  return res.json({
    _id: room._id,
    title: room.title,
    code: room.code,
    startDate: dayjs(room.startDate).toISOString(),
    endDate: dayjs(room.endDate).toISOString(),
    allowGuest: room.allowGuest,
    maxAttempts: room.maxAttempts,
    test: room.test,
  });
}

async function getRoomResults(req, res) {
  const { params, user, logger } = req;
  logger.info("RoomController.getRoomResults starts");

  const { roomId } = params;

  const room = await RoomModel.findById(roomId).populate(
    "test",
    "title topics",
  );
  if (!room) {
    throw new NotFoundError("Room not found");
  }

  if (String(room.owner) !== String(user._id)) {
    throw new ForbiddenError(
      "You do not have permission to view these results",
    );
  }

  const resumes = await ResumeModel.find({ room: roomId })
    .populate("user", "fullName userName email")
    .sort({ rating: -1, time: 1 });

  const totalAttempts = resumes.length;
  let sumRating = 0;
  let sumTime = 0;
  let highestRating = 0;
  let lowestRating = totalAttempts > 0 ? resumes[0].rating || 0 : 0;
  const questionStatsMap = new Map();
  const participantsMap = new Map();

  for (const resume of resumes) {
    const rating = resume.rating || 0;
    const time = resume.time || 0;
    sumRating += rating;
    sumTime += time;
    if (rating > highestRating) highestRating = rating;
    if (rating < lowestRating) lowestRating = rating;

    for (const ans of resume.answers || []) {
      const qId = ans.questionId;
      if (!questionStatsMap.has(qId)) {
        questionStatsMap.set(qId, { questionId: qId, total: 0, correct: 0 });
      }
      const stat = questionStatsMap.get(qId);
      stat.total += 1;
      if (ans.isCorrect) stat.correct += 1;
    }

    const displayName =
      resume.participantName ||
      (resume.user ? resume.user.fullName : "Guest");
    const groupKey = resume.user
      ? `user:${resume.user._id}`
      : `guest:${displayName.trim().toLowerCase()}`;

    const attemptEntry = {
      _id: resume._id,
      rating,
      correctAnswers: resume.correctAnswers,
      time,
      presentedAt: resume.presentedAt
        ? dayjs(resume.presentedAt).toISOString()
        : null,
      answers: resume.answers,
    };

    if (!participantsMap.has(groupKey)) {
      participantsMap.set(groupKey, {
        _id: resume._id,
        user: resume.user || null,
        participantName: displayName,
        isGuest: !resume.user,
        totalAttempts: 1,
        rating,
        bestRating: rating,
        correctAnswers: resume.correctAnswers,
        time,
        presentedAt: attemptEntry.presentedAt,
        attempts: [attemptEntry],
      });
    } else {
      const existing = participantsMap.get(groupKey);
      existing.totalAttempts += 1;
      existing.attempts.push(attemptEntry);

      if (
        attemptEntry.presentedAt &&
        (!existing.presentedAt ||
          dayjs(attemptEntry.presentedAt).isAfter(dayjs(existing.presentedAt)))
      ) {
        existing.presentedAt = attemptEntry.presentedAt;
      }
    }
  }

  const participants = Array.from(participantsMap.values());
  const totalParticipants = participants.length;

  const questionStats = Array.from(questionStatsMap.values()).map((stat) => ({
    ...stat,
    accuracy:
      stat.total > 0
        ? Number(((stat.correct / stat.total) * 100).toFixed(2))
        : 0,
  }));

  logger.info("RoomController.getRoomResults finished");
  return res.json({
    room: formatRoomDates(room),
    metrics: {
      totalParticipants,
      totalAttempts,
      averageRating:
        totalAttempts > 0
          ? Number((sumRating / totalAttempts).toFixed(2))
          : 0,
      highestRating,
      lowestRating,
      averageTime:
        totalAttempts > 0
          ? Number((sumTime / totalAttempts).toFixed(2))
          : 0,
    },
    questionStats,
    participants,
  });
}

async function updateRoom(req, res) {
  const { params, body, user, logger } = req;
  logger.info("RoomController.updateRoom starts");

  schemasValidation(updateRoomSchema, body);

  const { roomId } = params;
  const room = await RoomModel.findById(roomId);
  if (!room) {
    throw new NotFoundError("Room not found");
  }

  if (String(room.owner) !== String(user._id)) {
    throw new ForbiddenError("You do not have permission to update this room");
  }

  const { title, startDate, endDate, isActive, maxAttempts, allowGuest } = body;
  const updateFields = {};

  if (title !== undefined) updateFields.title = title;
  if (isActive !== undefined) updateFields.isActive = isActive;
  if (maxAttempts !== undefined) updateFields.maxAttempts = maxAttempts;
  if (allowGuest !== undefined) updateFields.allowGuest = allowGuest;

  if (startDate !== undefined || endDate !== undefined) {
    const nextStart = startDate !== undefined ? startDate : room.startDate;
    const nextEnd = endDate !== undefined ? endDate : room.endDate;
    const parsedDates = validateDateRange(nextStart, nextEnd);
    updateFields.startDate = parsedDates.startDate;
    updateFields.endDate = parsedDates.endDate;
  }

  const updatedRoom = await RoomModel.findByIdAndUpdate(
    roomId,
    { $set: updateFields },
    { new: true },
  );

  logger.info("RoomController.updateRoom finished");
  return res.json(formatRoomDates(updatedRoom));
}

async function deleteRoom(req, res) {
  const { params, user, logger } = req;
  logger.info("RoomController.deleteRoom starts");

  const { roomId } = params;
  const room = await RoomModel.findById(roomId);
  if (!room) {
    throw new NotFoundError("Room not found");
  }

  if (String(room.owner) !== String(user._id)) {
    throw new ForbiddenError("You do not have permission to delete this room");
  }

  const deletedRoom = await RoomModel.findByIdAndUpdate(
    roomId,
    { $set: { isActive: false } },
    { new: true },
  );

  logger.info("RoomController.deleteRoom finished");
  return res.json(formatRoomDates(deletedRoom));
}

module.exports = {
  createRoom,
  getMyRooms,
  joinRoomByCode,
  getRoomResults,
  updateRoom,
  deleteRoom,
};
