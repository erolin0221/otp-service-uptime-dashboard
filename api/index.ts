import express from "express";
import type { IncomingMessage, ServerResponse } from "http";

const app = express();

app.get(["/", "/api/index"], (_req, res) => {
  res.send("Express on Vercel");
});

export default (req: IncomingMessage, res: ServerResponse): void => {
  (app as unknown as (req: IncomingMessage, res: ServerResponse) => void)(req, res);
};