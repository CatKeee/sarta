import { uploadPurposes, type UploadedFile, type UploadPurpose } from "@app/contract/modules/files"
import { errorCode } from "@app/contract/client"
import { useCallback, useEffect, useRef, useState } from "react"
import { api, client, queryClient } from "./api.ts"

export interface UploadOptions {
  /** Decides the allowed types and size; see uploadPurposes in the contract */
  purpose?: UploadPurpose
  /** Only for purposes that leave it open. Private by default */
  public?: boolean
  /** 0 to 1 */
  onProgress?: (ratio: number) => void
  signal?: AbortSignal
}

const fail = (code: string) => Object.assign(new Error(code), { code })
export const uploadLimits = () => api.admin.files.limits.queryOptions({ staleTime: Infinity })

// XMLHttpRequest because fetch can't report upload progress
function send(method: string, url: string, file: File, mime: string, { onProgress, signal }: UploadOptions) {
  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open(method, url)
    xhr.setRequestHeader("content-type", mime)
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total)
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve(xhr.responseText)
      let code = "INTERNAL_SERVER_ERROR"
      try {
        code = (JSON.parse(xhr.responseText) as { code?: string }).code ?? code
      } catch {} // the bucket and proxies don't answer with our JSON
      reject(fail(xhr.status === 413 ? "FILE_TOO_LARGE" : code))
    }
    xhr.onerror = () => reject(fail("NETWORK_ERROR"))
    xhr.onabort = () => reject(fail("ABORTED"))
    signal?.addEventListener("abort", () => xhr.abort(), { once: true })
    xhr.send(file)
  })
}

/** Checks the file, then sends it to the API or, when that is set up, straight to the bucket. Throws { code } */
export async function uploadFile(file: File, options: UploadOptions = {}): Promise<UploadedFile> {
  const { purpose = "file", signal } = options
  const { accept, maxMb } = uploadPurposes[purpose]
  const limits = await queryClient.ensureQueryData(uploadLimits())
  // Browsers have two names for .ico
  const mime = file.type.replace("image/vnd.microsoft.icon", "image/x-icon") || "application/octet-stream"
  if (accept && file.type && !accept.includes(mime)) throw fail("FILE_TYPE_NOT_ALLOWED")
  if (file.size > Math.min(maxMb ?? Infinity, limits.maxMb) * 1024 * 1024) throw fail("FILE_TOO_LARGE")
  // Nothing to store, and the API refuses it too
  if (!file.size) throw fail("BAD_REQUEST")
  signal?.throwIfAborted()
  if (limits.direct) {
    const { id, url } = await client.admin.files.createUpload({
      name: file.name.slice(0, 200),
      mime,
      size: file.size,
      purpose,
      public: options.public,
    })
    await send("PUT", url, file, mime, options)
    return client.admin.files.completeUpload({ id })
  }
  const query = new URLSearchParams({ name: file.name, purpose, public: options.public ? "1" : "0" })
  const result = JSON.parse(
    await send("POST", `/api/admin/files?${query}`, file, mime, options),
  ) as UploadedFile
  return { ...result, createdAt: new Date(result.createdAt) }
}

export interface UploadItem {
  key: string
  file: File
  public?: boolean
  status: "waiting" | "uploading" | "done" | "failed" | "canceled"
  progress: number
  /** Error code when failed */
  error?: string
}

/** Queue for several files: three at a time, each with its own progress, cancel and retry. Leaving the page cancels the rest */
export function useUploads(purpose?: UploadPurpose) {
  const [items, setItems] = useState<UploadItem[]>([])
  const running = useRef(new Map<string, AbortController>())
  const patch = useCallback(
    (key: string, values: Partial<UploadItem>) =>
      setItems((list) => list.map((i) => (i.key === key ? { ...i, ...values } : i))),
    [],
  )
  useEffect(() => {
    for (const item of items) {
      if (running.current.size >= 3) break
      if (item.status !== "waiting" || running.current.has(item.key)) continue
      const controller = new AbortController()
      running.current.set(item.key, controller)
      patch(item.key, { status: "uploading", progress: 0, error: undefined })
      uploadFile(item.file, {
        purpose,
        public: item.public,
        signal: controller.signal,
        onProgress: (progress) => patch(item.key, { progress }),
      })
        .then(
          () => {
            patch(item.key, { status: "done", progress: 1 })
            void queryClient.invalidateQueries()
          },
          (error: unknown) =>
            patch(
              item.key,
              controller.signal.aborted
                ? { status: "canceled" }
                : { status: "failed", error: errorCode(error) },
            ),
        )
        // Changing the list also starts the next one waiting
        .finally(() => {
          running.current.delete(item.key)
          setItems((list) => [...list])
        })
    }
  }, [items, patch, purpose])
  useEffect(() => {
    const active = running.current
    return () => active.forEach((c) => c.abort())
  }, [])
  return {
    items,
    busy: items.some((i) => i.status === "waiting" || i.status === "uploading"),
    add: (files: File[], isPublic?: boolean) =>
      setItems((list) => [
        ...list,
        ...files.map((file) => ({
          key: crypto.randomUUID(),
          file,
          public: isPublic,
          status: "waiting" as const,
          progress: 0,
        })),
      ]),
    cancel: (key: string) => {
      const active = running.current.get(key)
      if (active) active.abort()
      else patch(key, { status: "canceled" })
    },
    cancelAll: () => {
      setItems((list) => list.map((i) => (i.status === "waiting" ? { ...i, status: "canceled" } : i)))
      running.current.forEach((c) => c.abort())
    },
    retry: (key: string) => patch(key, { status: "waiting" }),
  }
}
