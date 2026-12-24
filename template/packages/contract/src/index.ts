import type {
  ContractRouterClient,
  InferContractRouterInputs,
  InferContractRouterOutputs,
} from "@orpc/contract"
import type { z } from "zod"
import type { SettingDef } from "./base.ts"
import { contract, permissionGroups, settingDefs } from "./contract.gen.ts"

export { contract, permissionGroups }
export * from "./base.ts"

export type Contract = typeof contract
export type ApiClient = ContractRouterClient<Contract>
export type ApiInputs = InferContractRouterInputs<Contract>
export type ApiOutputs = InferContractRouterOutputs<Contract>

export type Permission = (typeof permissionGroups)[keyof typeof permissionGroups][number]
export const allPermissions = Object.values(permissionGroups).flat() as Permission[]

type Defs = typeof settingDefs
export type SettingKey = keyof Defs
export type SettingValue<K extends SettingKey> = z.output<Defs[K]["schema"]>
export type PublicSettings = {
  [K in SettingKey as Defs[K] extends { public: true } ? K : never]: SettingValue<K>
}
export const settings: Record<SettingKey, SettingDef> = settingDefs
