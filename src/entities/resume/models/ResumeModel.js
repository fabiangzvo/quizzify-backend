const { Schema } = require("mongoose");
const aggregatePaginate = require("mongoose-aggregate-paginate-v2");

const { db } = require("../../../configs/DatabaseConfig");

const schema = new Schema(
  {
    time: {
      type: Schema.Types.Number,
    },
    correctAnswers: {
      type: Schema.Types.Number,
    },
    rating: {
      type: Schema.Types.Number,
    },
    test: { type: Schema.Types.ObjectId, ref: "tests" },
    user: { type: Schema.Types.ObjectId, ref: "users" },
    room: { type: Schema.Types.ObjectId, ref: "rooms", default: null },
    participantName: { type: Schema.Types.String },
    presentedAt: { type: Date },
    answers: {
      type: [
        {
          questionId: Schema.Types.String,
          optionId: Schema.Types.String,
          isCorrect: Schema.Types.Boolean,
        },
      ],
    },
  },
  {
    collection: "resume",
    timestamps: true,
  }
);

schema.plugin(aggregatePaginate);

module.exports = db.model("resume", schema);
