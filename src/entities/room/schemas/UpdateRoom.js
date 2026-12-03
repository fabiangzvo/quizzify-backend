module.exports = {
  additionalProperties: false,
  type: "object",
  minProperties: 1,
  properties: {
    title: { type: "string", minLength: 1 },
    startDate: { type: "string", format: "date-time" },
    endDate: { type: "string", format: "date-time" },
    isActive: { type: "boolean" },
    maxAttempts: { type: ["number", "null"], minimum: 1 },
    allowGuest: { type: "boolean" },
  },
};
