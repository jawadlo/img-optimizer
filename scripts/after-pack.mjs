import { rm } from 'node:fs/promises'
import { join } from 'node:path'

/** Drops the 25 MB shader compiler that Chromium only loads for WebGPU, which this app never uses. */
export default async function afterPack({ appOutDir, electronPlatformName }) {
  if (electronPlatformName !== 'win32') return
  await rm(join(appOutDir, 'dxcompiler.dll'), { force: true })
}
