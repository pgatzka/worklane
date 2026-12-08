// Turns the OpenAPI document of the backend into the types, the lists of
// enum values and the limits that the frontend uses. Gradle runs it with
// the path of the document.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import openapiTS, { astToString } from 'openapi-typescript'

const document = JSON.parse(await readFile(process.argv[2], 'utf8'))
const target = new URL('../src/api/generated/', import.meta.url)

// The generator knows no limits of a text, so they are read here.
const limits = {}
for (const [name, schema] of Object.entries(document.components.schemas)) {
  for (const [property, { maxLength }] of Object.entries(
    schema.properties ?? {},
  )) {
    if (maxLength !== undefined) {
      limits[name] = { ...limits[name], [property]: maxLength }
    }
  }
}

await mkdir(target, { recursive: true })
await writeFile(
  new URL('schema.ts', target),
  astToString(await openapiTS(document, { enumValues: true })),
)
await writeFile(
  new URL('limits.ts', target),
  `/** The longest text each field of a request takes. */\nexport const limits = ${JSON.stringify(limits, null, 2)} as const\n`,
)
