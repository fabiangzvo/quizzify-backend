module.exports = {
  additionalProperties: false,
  type: "object",
  properties: {
    isActive: {
      type: "string",
      enum: ["true", "false"],
    },
    page: {
      type: "string",
      pattern: "^[1-9]\\d*$",
    },
    limit: {
      type: "string",
      pattern: "^[1-9]\\d*$",
    },
    search: {
      type: "string",
    },
  },
};
