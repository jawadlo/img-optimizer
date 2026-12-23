import { rm, writeFile } from 'node:fs/promises'
import { join, parse } from 'node:path'
import {
  defaultOutputFormat,
  fitWithin,
  suggestedExportName,
  type ConvertRequest,
  type ConvertResult
} from '../shared/image'
import { encodeSource, openSource } from './encode'
import { outputFolderFor } from './working'

function errorCode(error: unknown): string | undefined {
  return (error as NodeJS.ErrnoException | null)?.code
}

/** Writes to `fileName`, or `name (2).ext` and so on: an existing file is never replaced. */
export async function writeNew(dir: string, fileName: string, bytes: Uint8Array): Promise<string> {
  const { name, ext } = parse(fileName)
  for (let copy = 1; ; copy++) {
    const path = join(dir, copy === 1 ? fileName : `${name} (${copy})${ext}`)
    try {
      await writeFile(path, bytes, { flag: 'wx' })
      return path
    } catch (error) {
      const code = errorCode(error)
      if (code === 'EEXIST') continue
      if (code === 'ENOSPC') {
        await rm(path, { force: true })
        throw new Error('The disk is full.')
      }
      if (code === 'ENOENT') throw new Error('The output folder no longer exists.')
      if (code === 'EACCES' || code === 'EPERM' || code === 'EROFS') {
        throw new Error('No permission to save in that folder. Choose another one.')
      }
      throw error
    }
  }
}

export async function convertFile(
  request: ConvertRequest,
  fallbackDir: string
): Promise<ConvertResult> {
  const source = await openSource(request.sourcePath)
  const format =
    request.format === 'source' ? defaultOutputFormat(source.info.format) : request.format
  const encoded = await encodeSource(source, {
    format,
    quality: request.quality,
    flattenColor: request.flattenColor,
    resize: request.maxSide ? fitWithin(source.info, request.maxSide) : null
  })
  const path = await writeNew(
    request.outputDir || outputFolderFor(request.sourcePath, fallbackDir),
    suggestedExportName(request.sourcePath, format),
    encoded.bytes
  )
  return {
    path,
    byteLength: encoded.byteLength,
    width: encoded.width,
    height: encoded.height
  }
}
