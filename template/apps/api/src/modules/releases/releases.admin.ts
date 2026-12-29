import { os } from "../../core/rpc.ts"
import { newsSources } from "../../core/workbench.ts"
import * as service from "./releases.service.ts"

const ok = { ok: true as const }
newsSources.push({ kind: "releasePublished", permission: "release:read", load: service.publishedSince })

export const handlers = {
  list: os.admin.releases.list.handler(({ input }) => service.listReleases(input)),
  create: os.admin.releases.create.handler(async ({ input, context }) => {
    context.audit({ target: `${input.version} (${input.channel})` })
    return { id: (await service.createRelease(input)).id }
  }),
  update: os.admin.releases.update.handler(async ({ input, context }) => {
    context.audit({ target: (await service.updateRelease(input)).version })
    return ok
  }),
  addArtifact: os.admin.releases.addArtifact.handler(async ({ input, context }) => {
    context.audit({ target: (await service.addArtifact(input)).version })
    return ok
  }),
  removeArtifact: os.admin.releases.removeArtifact.handler(async ({ input }) => {
    await service.removeArtifact(input.id, input.artifactId)
    return ok
  }),
  publish: os.admin.releases.publish.handler(async ({ input, context }) => {
    context.audit({ target: (await service.publishRelease(input.id)).version })
    return ok
  }),
  withdraw: os.admin.releases.withdraw.handler(async ({ input, context }) => {
    context.audit({ target: (await service.withdrawRelease(input.id)).version })
    return ok
  }),
  remove: os.admin.releases.remove.handler(async ({ input, context }) => {
    context.audit({ target: (await service.removeRelease(input.id)).version })
    return ok
  }),
}
