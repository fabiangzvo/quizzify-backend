const dayjs = require("dayjs");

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

  logger.info("RoomController.createRoom finished");
  return res.json(formatRoomDates(createdRoom));
}

async function getMyRooms(req, res) {
  const { user, query, logger } = req;
  logger.info("RoomController.getMyRooms starts");

  schemasValidation(getRoomsSchema, query);

  const filter = { owner: user._id };
  if (query.isActive !== undefined) {
    filter.isActive = query.isActive === "true";
  }

  const rooms = await RoomModel.find(filter)
    .populate("test", "title description topics isPublished")
    .sort({ createdAt: -1 });

  const enrichedRooms = await Promise.all(
    rooms.map(async (room) => {
      const totalParticipants = await ResumeModel.countDocuments({
        room: room._id,
      });
      return {
        ...formatRoomDates(room),
        totalParticipants,
      };
    }),
  );

  logger.info("RoomController.getMyRooms finished");
  return res.json(enrichedRooms);
}

async function joinRoomByCode(req, res) {
  const { params, user, logger } = req;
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

  await validateRoomAvailability(room, user ? user._id : null);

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

  const totalParticipants = resumes.length;
  let sumRating = 0;
  let sumTime = 0;
  let highestRating = 0;
  let lowestRating = totalParticipants > 0 ? resumes[0].rating || 0 : 0;
  const questionStatsMap = new Map();

  const participants = resumes.map((resume) => {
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

    return {
      _id: resume._id,
      user: resume.user || null,
      participantName:
        resume.participantName ||
        (resume.user ? resume.user.fullName : "Guest"),
      isGuest: !resume.user,
      rating,
      correctAnswers: resume.correctAnswers,
      time,
      presentedAt: resume.presentedAt
        ? dayjs(resume.presentedAt).toISOString()
        : null,
      answers: resume.answers,
    };
  });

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
      averageRating:
        totalParticipants > 0
          ? Number((sumRating / totalParticipants).toFixed(2))
          : 0,
      highestRating,
      lowestRating,
      averageTime:
        totalParticipants > 0
          ? Number((sumTime / totalParticipants).toFixed(2))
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
    { new: true }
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
