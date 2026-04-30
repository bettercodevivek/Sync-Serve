import mongoose from "mongoose";

const repoSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    localPath: { type: String, required: true, trim: true },
    sourceUrl: { type: String, required: true },
    targetUrl: { type: String, required: true },
    lastRunAt: { type: Date, default: null },
    lastStatus: {
      type: String,
      enum: ["success", "failed", null],
      default: null,
    },
    lastLog: { type: String, default: "" },
  },
  { timestamps: true }
);

export const Repo = mongoose.model("Repo", repoSchema);
