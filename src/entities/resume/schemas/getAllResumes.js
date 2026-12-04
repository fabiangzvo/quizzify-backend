module.exports = {
  additionalProperties: false,
  type: "object",
  required: ["userId"],
  properties: {
    userId: { type: "string" },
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
