import nodemailer from "nodemailer"
import { appError } from "./errors.ts"
import { logger } from "./logger.ts"
import { env, isProd } from "./env.ts"
import { getSetting } from "./settings.ts"

export interface Mail {
  to: string
  subject: string
  /** Paragraphs of text; action is the only button */
  text: string
  action?: { label: string; url: string }
}

const escape = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)

function render(mail: Mail, site: string, logo: string) {
  // Mail clients need absolute addresses. The alt text shows the name where images are blocked
  const src = logo.startsWith("/") ? `${env.PUBLIC_API_URL || env.ADMIN_URL}${logo}` : logo
  const heading = src
    ? `<img src="${escape(src)}" alt="${escape(site)}" height="28" style="height:28px">`
    : escape(site)
  const button = mail.action
    ? `<p style="margin:24px 0"><a href="${escape(mail.action.url)}" style="background:#303238;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">${escape(mail.action.label)}</a></p><p style="color:#888;font-size:12px;word-break:break-all">${escape(mail.action.url)}</p>`
    : ""
  return `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:32px 16px;color:#202124"><p style="font-weight:600">${heading}</p><p style="line-height:1.6">${escape(mail.text)}</p>${button}</div>`
}

/** Without SMTP: development prints the message to the log, production throws */
export async function sendMail(mail: Mail) {
  const [host, port, user, pass, from, site, logo] = await Promise.all([
    getSetting("mail.host"),
    getSetting("mail.port"),
    getSetting("mail.user"),
    getSetting("mail.password"),
    getSetting("mail.from"),
    getSetting("site.name"),
    getSetting("site.logo"),
  ])
  if (!host) {
    if (isProd) throw appError("MAIL_NOT_CONFIGURED", 503)
    logger.info(
      { to: mail.to, subject: mail.subject, url: mail.action?.url },
      "SMTP is not configured, so the email is only printed here",
    )
    return
  }
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: user ? { user, pass } : undefined,
    connectionTimeout: 10_000,
  })
  try {
    await transport.sendMail({
      from: from || user,
      to: mail.to,
      subject: mail.subject,
      html: render(mail, site, logo),
      text: [mail.text, mail.action?.url].filter(Boolean).join("\n\n"),
    })
  } catch (error) {
    logger.error({ err: error }, "Could not send the email")
    throw appError("MAIL_FAILED", 502)
  }
}
