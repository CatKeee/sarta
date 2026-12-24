import { lt } from "drizzle-orm"
import { db } from "../../core/db/index.ts"
import { defineJob } from "../../core/jobs.ts"
import { userSessions, userVerifications } from "./users.table.ts"

defineJob({
  name: "users.cleanup",
  schedule: "27 3 * * *",
  async handler() {
    await db.delete(userSessions).where(lt(userSessions.expiresAt, new Date()))
    await db.delete(userVerifications).where(lt(userVerifications.expiresAt, new Date()))
  },
})
