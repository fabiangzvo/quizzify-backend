module.exports = {
  additionalProperties: false,
  type: "object",
  required: ["title", "questions", "description", "topic"],
  properties: {
    title: { type: "string" },
    topic: { type: "string" },
    description: { type: "string" },
    questions: {
      type: "array",
      minItems: 2,
      items: {
        type: "object",
        properties: {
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
            minItems: 2,
            items: {
              type: "object",
              required: ["description", "isCorrect"],
              properties: {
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
