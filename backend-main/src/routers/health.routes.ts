import express from "express"
import { connection, ConnectionStates } from "mongoose"

const router = express.Router()

// M13 : 200 si l'API répond et que MongoDB est connecté, 503 sinon.
// Route publique : elle est appelée par Docker et par le déploiement, sans jeton.
router.get("/", (_req, res) => {
  const connected = connection.readyState === ConnectionStates.connected

  res
    .status(connected ? 200 : 503)
    .set("Cache-Control", "no-store")
    .json({
      status: connected ? "ok" : "unavailable",
      database: connected ? "connected" : "disconnected",
    })
})

export default router
