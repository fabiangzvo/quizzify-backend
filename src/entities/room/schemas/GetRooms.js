module.exports = {
  additionalProperties: false,
  type: "object",
  properties: {
    isActive: {
      type: "string",
      enum: ["true", "false"],
    },
  },
};
