import mongoose from "mongoose";
import { Repo } from "../db/models/Repo.js";
import { SyncLog } from "../db/models/SyncLog.js";
import { redactUrl } from "../utils/redactUrl.js";
import { runSync, withRepoLock } from "../services/gitService.js";

function serializeRepo(doc) {
  const o = doc.toObject ? doc.toObject() : { ...doc };
  return {
    id: o._id?.toString(),
    name: o.name,
    localPath: o.localPath,
    sourceUrl: redactUrl(o.sourceUrl),
    targetUrl: redactUrl(o.targetUrl),
    lastRunAt: o.lastRunAt,
    lastStatus: o.lastStatus,
    lastLog: o.lastLog ?? "",
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  };
}

export async function listRepos(req, res, next) {
  try {
    const repos = await Repo.find().sort({ updatedAt: -1 }).lean();
    res.json(repos.map((r) => serializeRepo(r)));
  } catch (e) {
    next(e);
  }
}

export async function createRepo(req, res, next) {
  try {
    const { name, localPath, sourceUrl, targetUrl } = req.body ?? {};
    if (!name || !localPath || !sourceUrl || !targetUrl) {
      res.status(400).json({
        error: "name, localPath, sourceUrl, and targetUrl are required",
      });
      return;
    }
    const repo = await Repo.create({
      name: String(name).trim(),
      localPath: String(localPath).trim(),
      sourceUrl: String(sourceUrl),
      targetUrl: String(targetUrl),
    });
    res.status(201).json(serializeRepo(repo));
  } catch (e) {
    next(e);
  }
}

export async function deleteRepo(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const deleted = await Repo.findByIdAndDelete(id);
    if (!deleted) {
      res.status(404).json({ error: "Repository not found" });
      return;
    }
    await SyncLog.deleteMany({ repo: id });
    res.status(204).send();
  } catch (e) {
    next(e);
  }
}

export async function triggerSync(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }

    await withRepoLock(id, async () => {
      const repo = await Repo.findById(id);
      if (!repo) {
        res.status(404).json({ error: "Repository not found" });
        return;
      }

      const result = await runSync({
        sourceUrl: repo.sourceUrl,
        targetUrl: repo.targetUrl,
        localPath: repo.localPath,
      });

      const status = result.ok ? "success" : "failed";
      const summary = result.ok
        ? "Sync completed successfully."
        : "Sync failed; see logs for details.";
      const combinedLog =
        (result.stdout || "") +
        (result.stderr ? `\n--- stderr ---\n${result.stderr}` : "");

      await SyncLog.create({
        repo: repo._id,
        stdout: result.stdout || "",
        stderr: result.stderr || "",
        status,
        ranAt: new Date(),
      });

      repo.lastRunAt = new Date();
      repo.lastStatus = status;
      repo.lastLog = combinedLog.slice(0, 16000);
      await repo.save();

      res.json({
        status,
        message: summary,
        logPreview: combinedLog.slice(0, 2000),
      });
    });
  } catch (e) {
    if (e.code === "SYNC_IN_PROGRESS") {
      res.status(409).json({ error: "A sync is already running for this repository" });
      return;
    }
    next(e);
  }
}

export async function listRepoLogs(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const exists = await Repo.exists({ _id: id });
    if (!exists) {
      res.status(404).json({ error: "Repository not found" });
      return;
    }
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const logs = await SyncLog.find({ repo: id })
      .sort({ ranAt: -1 })
      .limit(limit)
      .lean();

    res.json(
      logs.map((l) => ({
        id: l._id.toString(),
        repoId: l.repo.toString(),
        stdout: l.stdout,
        stderr: l.stderr,
        status: l.status,
        ranAt: l.ranAt,
        createdAt: l.createdAt,
      }))
    );
  } catch (e) {
    next(e);
  }
}
