const { Schema } = require("mongoose");

const { db } = require("../../../configs/DatabaseConfig");

const schema = new Schema(
  {
    name: {
      type: Schema.Types.String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
  },
  {
    collection: "topics",
    timestamps: true,
  }
);

module.exports = db.model("topics", schema);
