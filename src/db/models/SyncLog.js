import mongoose from "mongoose";

const syncLogSchema = new mongoose.Schema(
  {
    repo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Repo",
      required: true,
      index: true,
    },
    stdout: { type: String, default: "" },
    stderr: { type: String, default: "" },
    status: { type: String, enum: ["success", "failed"], required: true },
    ranAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true }
);

export const SyncLog = mongoose.model("SyncLog", syncLogSchema);
