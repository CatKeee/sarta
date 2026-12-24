import pino from "pino"
import { env, isProd } from "./env.ts"

export const logger = pino({
  level: env.NODE_ENV === "test" ? "silent" : env.LOG_LEVEL,
  redact: ["password", "*.password", "apiKey", "*.apiKey", "authorization", "cookie"],
  ...(isProd || env.NODE_ENV === "test"
    ? {}
    : {
        transport: { target: "pino-pretty", options: { ignore: "pid,hostname", translateTime: "HH:MM:ss" } },
      }),
})
