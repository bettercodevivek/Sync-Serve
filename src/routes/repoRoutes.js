import { Router } from "express";
import {
  listRepos,
  createRepo,
  deleteRepo,
  triggerSync,
  listRepoLogs,
} from "../controllers/repoController.js";

export const repoRouter = Router();

repoRouter.get("/", listRepos);
repoRouter.post("/", createRepo);
repoRouter.delete("/:id", deleteRepo);
repoRouter.post("/:id/sync", triggerSync);
repoRouter.get("/:id/logs", listRepoLogs);
