const crypto = require("crypto");
const dayjs = require("dayjs");

const {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} = require("../../../utilities/http/HttpErrors");
const RoomModel = require("../models/RoomModel");
const ResumeModel = require("../../resume/models/ResumeModel");

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function createRandomCode(length = 6) {
  const bytes = crypto.randomBytes(length);
  let code = "";
  for (let i = 0; i < length; i += 1) {
    code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return code;
}

async function generateUniqueRoomCode(length = 6) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const code = createRandomCode(length);
    const exists = await RoomModel.exists({ code });
    if (!exists) return code;
  }
  return createRandomCode(length + 2);
}

function validateDateRange(startDate, endDate) {
  const start = dayjs(startDate);
  const end = dayjs(endDate);

  if (!start.isValid() || !end.isValid()) {
    throw new BadRequestError("Invalid startDate or endDate");
  }

  if (!end.isAfter(start)) {
    throw new BadRequestError("endDate must be after startDate");
  }

  return { startDate: start.toDate(), endDate: end.toDate() };
}

function getRoomStatus(room) {
  if (!room.isActive) return "closed";

  const now = dayjs();
  if (now.isBefore(dayjs(room.startDate))) return "scheduled";
  if (now.isAfter(dayjs(room.endDate))) return "finished";
  return "active";
}

function formatRoomDates(room) {
  const obj = typeof room.toObject === "function" ? room.toObject() : { ...room };
  return {
    ...obj,
    startDate: dayjs(obj.startDate).toISOString(),
    endDate: dayjs(obj.endDate).toISOString(),
    status: getRoomStatus(obj),
  };
}

async function validateRoomAvailability(room, userId, participantName) {
  if (!room) {
    throw new NotFoundError("Room not found");
  }

  const startDate = dayjs(room.startDate);
  const endDate = dayjs(room.endDate);
  const now = dayjs();

  if (!room.isActive) {
    throw new ForbiddenError("Room is closed", {
      endDate: endDate.toISOString(),
    });
  }

  if (now.isBefore(startDate)) {
    throw new ForbiddenError("Room has not started yet", {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    });
  }

  if (now.isAfter(endDate)) {
    throw new ForbiddenError("Room has already ended", {
      endDate: endDate.toISOString(),
    });
  }

  const normalizedName =
    typeof participantName === "string" ? participantName.trim() : "";

  if (room.maxAttempts != null && (userId || normalizedName)) {
    const attemptFilter = { room: room._id };
    if (userId) {
      attemptFilter.user = userId;
    } else {
      const escapedName = normalizedName.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );
      attemptFilter.user = null;
      attemptFilter.participantName = new RegExp(`^${escapedName}$`, "i");
    }

    const attempts = await ResumeModel.countDocuments(attemptFilter);
    if (attempts >= room.maxAttempts) {
      throw new ForbiddenError("Maximum attempts reached for this room", {
        maxAttempts: room.maxAttempts,
        endDate: endDate.toISOString(),
      });
    }
  }
}

async function validateRoomAccessByCode({
  roomCode,
  testId,
  user,
  participantName,
}) {
  const normalizedCode = String(roomCode).trim().toUpperCase();
  const room = await RoomModel.findOne({ code: normalizedCode });

  await validateRoomAvailability(
    room,
    user ? user._id : null,
    participantName
  );

  if (testId && String(room.test) !== String(testId)) {
    throw new ForbiddenError("Room does not match this test");
  }

  if (!room.allowGuest && !user) {
    throw new UnauthorizedError("Authentication required to join this room");
  }

  return room;
}

module.exports = {
  generateUniqueRoomCode,
  validateDateRange,
  getRoomStatus,
  formatRoomDates,
  validateRoomAvailability,
  validateRoomAccessByCode,
};
