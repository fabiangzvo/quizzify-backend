const { Router } = require("express");

const { BaseRequestHandler } = require("../../utilities/http/HttpUtils");
const {
  validateAccess,
  optionalValidateAccess,
} = require("../../middlewares/AuthMiddlewares");
const {
  createRoom,
  getMyRooms,
  joinRoomByCode,
  getRoomResults,
  updateRoom,
  deleteRoom,
} = require("./controllers/RoomController");

const roomsRoutes = Router();

roomsRoutes.post("/", validateAccess, BaseRequestHandler(createRoom));
roomsRoutes.get("/", validateAccess, BaseRequestHandler(getMyRooms));
roomsRoutes.get(
  "/join/:code",
  optionalValidateAccess,
  BaseRequestHandler(joinRoomByCode)
);
roomsRoutes.get(
  "/:roomId/results",
  validateAccess,
  BaseRequestHandler(getRoomResults)
);
roomsRoutes.patch("/:roomId", validateAccess, BaseRequestHandler(updateRoom));
roomsRoutes.delete("/:roomId", validateAccess, BaseRequestHandler(deleteRoom));

module.exports = roomsRoutes;
