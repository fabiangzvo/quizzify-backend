const { Schema } = require("mongoose");
const aggregatePaginate = require("mongoose-aggregate-paginate-v2");

const { db } = require("../../../configs/DatabaseConfig");

const schema = new Schema(
  {
    title: {
      type: Schema.Types.String,
      trim: true,
    },
    test: {
      type: Schema.Types.ObjectId,
      ref: "tests",
      required: true,
    },
    owner: {
      type: Schema.Types.ObjectId,
      ref: "users",
      required: true,
    },
    code: {
      type: Schema.Types.String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    startDate: {
      type: Schema.Types.Date,
      required: true,
    },
    endDate: {
      type: Schema.Types.Date,
      required: true,
    },
    isActive: {
      type: Schema.Types.Boolean,
      default: true,
    },
    maxAttempts: {
      type: Schema.Types.Number,
      default: 1,
    },
    allowGuest: {
      type: Schema.Types.Boolean,
      default: true,
    },
  },
  {
    collection: "rooms",
    timestamps: true,
  }
);

schema.plugin(aggregatePaginate);

module.exports = db.model("rooms", schema);
