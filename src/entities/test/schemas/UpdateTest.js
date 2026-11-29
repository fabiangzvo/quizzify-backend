module.exports = {
  additionalProperties: false,
  type: "object",
  minProperties: 1,
  properties: {
    title: { type: "string" },
    topics: {
      type: "array",
      minItems: 1,
      items: { type: "string", minLength: 1 },
    },
    description: { type: "string" },
    isPublished: { type: "boolean" },
    questions: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        additionalProperties: false,
        minProperties: 1,
        properties: {
          _id: { type: "string" },
          id: { type: "string" },
          description: { type: "string" },
          explanation: { type: "string" },
          timeLimit: { type: "number", minimum: 1 },
          points: { type: "number", minimum: 0 },
          difficulty: {
            type: "string",
            enum: ["easy", "medium", "hard"],
          },
          shuffleOptions: { type: "boolean" },
          options: {
            type: "array",
            minItems: 1,
            items: {
              type: "object",
              additionalProperties: false,
              minProperties: 1,
              properties: {
                _id: { type: "string" },
                id: { type: "string" },
                description: { type: "string" },
                isCorrect: { type: "boolean" },
              },
            },
          },
        },
      },
    },
  },
};
