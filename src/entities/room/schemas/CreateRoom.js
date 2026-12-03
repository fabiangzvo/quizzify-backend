module.exports = {
  additionalProperties: false,
  type: "object",
  required: ["test", "startDate", "endDate"],
  properties: {
    title: { type: "string", minLength: 1 },
    test: { type: "string", minLength: 1 },
    startDate: { type: "string", format: "date-time" },
    endDate: { type: "string", format: "date-time" },
    isActive: { type: "boolean" },
    maxAttempts: { type: ["number", "null"], minimum: 1 },
    allowGuest: { type: "boolean" },
  },
};
