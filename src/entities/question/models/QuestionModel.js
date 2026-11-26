const { Schema } = require("mongoose");

const { db } = require("../../../configs/DatabaseConfig");

const schema = new Schema(
  {
    description: {
      type: Schema.Types.String,
    },
    explanation: {
      type: Schema.Types.String,
      default: "",
    },
    timeLimit: {
      type: Schema.Types.Number,
      default: 30,
    },
    points: {
      type: Schema.Types.Number,
      default: 1000,
    },
    difficulty: {
      type: Schema.Types.String,
      enum: ["easy", "medium", "hard"],
      default: "medium",
    },
    shuffleOptions: {
      type: Schema.Types.Boolean,
      default: true,
    },
    options: {
      type: [Schema.Types.ObjectId],
      ref: "options",
    },
    createdAt: { type: Date },
  },
  {
    collection: "questions",
    timestamps: true,
  },
);

module.exports = db.model("questions", schema);
