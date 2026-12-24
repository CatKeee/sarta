const signatures: [mime: string, test: (head: Buffer) => boolean][] = [
  ["image/png", (h) => h.subarray(0, 4).toString("hex") === "89504e47"],
  ["image/jpeg", (h) => h.subarray(0, 3).toString("hex") === "ffd8ff"],
  ["image/gif", (h) => h.toString("latin1", 0, 4) === "GIF8"],
  ["image/webp", (h) => h.toString("latin1", 0, 4) === "RIFF" && h.toString("latin1", 8, 12) === "WEBP"],
  ["image/avif", (h) => /^ftypavi[fs]/.test(h.toString("latin1", 4, 12))],
  ["image/x-icon", (h) => h.subarray(0, 4).toString("hex") === "00000100"],
  ["application/pdf", (h) => h.toString("latin1", 0, 5) === "%PDF-"],
  // May start with an XML declaration, a doctype and comments
  [
    "image/svg+xml",
    (h) =>
      /^\uFEFF?\s*(<\?xml|<!doctype svg|<!--|<svg)/i.test(h.toString()) && /<svg[\s>]/i.test(h.toString()),
  ],
]

/** The type according to the first bytes, for the types that uploadPurposes can ask for */
export const detectType = (head: Buffer) => signatures.find(([, test]) => test(head))?.[0]
