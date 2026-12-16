import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import test from 'node:test'
import { validatePokemonAssets } from '../pokemon-assets.mjs'

test('sightings accept intact HTTPS models and reject failed or changed responses', async () => {
  const json = JSON.stringify({
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    images: [{ bufferView: 0 }],
  })
  const payload = Buffer.from(json.padEnd(Math.ceil(json.length / 4) * 4, ' '))
  const glb = Buffer.alloc(20 + payload.length)
  glb.write('glTF')
  glb.writeUInt32LE(2, 4)
  glb.writeUInt32LE(glb.length, 8)
  glb.writeUInt32LE(payload.length, 12)
  glb.writeUInt32LE(0x4e4f534a, 16)
  payload.copy(glb, 20)

  const entry = { id: 149, speciesId: 149, form: 'dragonite', name: 'dragonite', habitat: 'glacier' }
  const path = 'https://models.example/149.glb'
  const catalog = {
    entries: [entry],
    models: [{
      ...entry, path, representation: 'gltf', clips: {}, scale: 2, groundOffset: 0, facingCorrection: 0,
      model: {
        bytes: glb.length,
        gitBlobSha1: createHash('sha1').update('blob ' + glb.length + '\0').update(glb).digest('hex'),
        renderVerified: true,
      },
    }],
  }
  const [valid] = await validatePokemonAssets(catalog, async (url, options) => {
    assert.equal(url, path)
    assert.equal(options.redirect, 'error')
    return new Response(glb)
  })
  assert.equal(valid.status, 'limited-3d')

  const [offline] = await validatePokemonAssets(catalog, async () => new Response(null, { status: 404 }))
  assert.equal(offline.reason, 'Model API HTTP 404')

  const changed = Buffer.from(glb)
  changed[20] ^= 1
  const [invalid] = await validatePokemonAssets(catalog, async () => new Response(changed))
  assert.equal(invalid.reason, 'GLB integrity check failed')
})
