import { spawn } from "child_process";
import fs from "fs/promises";
import path from "path";

/** @type {Set<string>} */
const syncLocks = new Set();

function runProcess(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      ...options,
      windowsHide: true,
    });
    let stdout = "";
    let stderr = "";
    child.stdout?.on("data", (d) => {
      stdout += d.toString();
    });
    child.stderr?.on("data", (d) => {
      stderr += d.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      resolve({ code: code ?? 1, stdout, stderr });
    });
  });
}

async function pathExists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function ensureParentDir(filePath) {
  const parent = path.dirname(filePath);
  await fs.mkdir(parent, { recursive: true });
}

/**
 * @param {string} localPath
 * @returns {Promise<boolean>}
 */
async function hasTargetRemote(localPath) {
  const { code, stdout } = await runProcess("git", ["-C", localPath, "remote"]);
  if (code !== 0) return false;
  return stdout
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .includes("target");
}

/**
 * @param {object} params
 * @param {string} params.sourceUrl
 * @param {string} params.targetUrl
 * @param {string} params.localPath
 * @returns {Promise<{ ok: boolean, stdout: string, stderr: string }>}
 */
export async function runSync({ sourceUrl, targetUrl, localPath }) {
  const out = { stdout: "", stderr: "" };

  const append = (label, r) => {
    out.stdout += r.stdout;
    out.stderr += r.stderr;
    return r;
  };

  if (!(await pathExists(localPath))) {
    await ensureParentDir(localPath);
    const r1 = await runProcess("git", [
      "clone",
      "--mirror",
      sourceUrl,
      localPath,
    ]);
    append("clone", r1);
    if (r1.code !== 0) {
      return { ok: false, ...out };
    }
  } else {
    const r2 = await runProcess("git", ["-C", localPath, "fetch", "-p", "origin"]);
    append("fetch", r2);
    if (r2.code !== 0) {
      return { ok: false, ...out };
    }
  }

  if (!(await hasTargetRemote(localPath))) {
    const r3 = await runProcess("git", [
      "-C",
      localPath,
      "remote",
      "add",
      "target",
      targetUrl,
    ]);
    append("remote add", r3);
    if (r3.code !== 0) {
      return { ok: false, ...out };
    }
  }

  const r4 = await runProcess("git", [
    "-C",
    localPath,
    "push",
    "--mirror",
    "target",
  ]);
  append("push", r4);
  if (r4.code !== 0) {
    return { ok: false, ...out };
  }

  return { ok: true, ...out };
}

/**
 * @param {string} repoId
 * @returns {boolean}
 */
export function isSyncLocked(repoId) {
  return syncLocks.has(String(repoId));
}

/**
 * @param {string} repoId
 * @param {() => Promise<T>} fn
 * @template T
 * @returns {Promise<T>}
 */
export async function withRepoLock(repoId, fn) {
  const id = String(repoId);
  if (syncLocks.has(id)) {
    throw new Object.assign(new Error("Sync already in progress for this repository"), {
      code: "SYNC_IN_PROGRESS",
      status: 409,
    });
  }
  syncLocks.add(id);
  try {
    return await fn();
  } finally {
    syncLocks.delete(id);
  }
}
