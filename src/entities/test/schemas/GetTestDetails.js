module.exports = {
  additionalProperties: false,
  type: "object",
  properties: {
    roomCode: { type: "string", minLength: 1 },
    participantName: { type: "string", minLength: 1 },
  },
};
