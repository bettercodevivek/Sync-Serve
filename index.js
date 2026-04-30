import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { connectDb } from "./src/db/connect.js";
import { repoRouter } from "./src/routes/repoRoutes.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uiDir = path.join(__dirname, "src", "ui");

const app = express();
app.use(express.json({ limit: "512kb" }));

app.use("/repos", repoRouter);
app.use(express.static(uiDir));

app.get("/", (req, res) => {
  res.sendFile(path.join(uiDir, "index.html"));
});

app.use((err, req, res, next) => {
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({ error: err.message || "Internal Server Error" });
});

const port = Number(process.env.PORT) || 3000;
const mongoUri = process.env.MONGODB_URI;

await connectDb(mongoUri);
app.listen(port, () => {
  console.log(`Sync-Serve listening on http://localhost:${port}`);
});
