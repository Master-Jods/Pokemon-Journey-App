// Adapted from Master-Jods/Among-the-Shadows at 281663d9285a4224c2db2d6d46921a27f2b3c854.
import { registry } from './registry.js';
export const CHARACTER_CLIPS = ['idle', 'run', 'follow', 'attack', 'assist', 'guard', 'hit', 'recover', 'resolve'];
export const POKEMON_ASSETS = {};
let manifest = null, revision = 0;
const listeners = new Set();
export const subscribeAssets = (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const assetRegistryVersion = () => revision;
export function installAssetRegistry(data) {
    if (data.schema !== 2 || data.entries.length !== data.catalogCount || new Set(data.entries.map(e => e.id)).size !== data.catalogCount)
        throw Error('Invalid catalog asset registry.');
    const next = {};
    for (const e of data.entries) {
        if (!Number.isInteger(e.id) || e.id < 1 || e.name !== e.form || !Number.isFinite(e.scale) || e.scale < .1 || e.scale > 12)
            throw Error('Invalid exact identity/transform.');
        const sprite = e.sprite;
        if (sprite && (!sprite.artists.length || sprite.license !== 'CC-BY-NC-4.0' || !sprite.clips[sprite.mappings.run || '']))
            throw Error('Invalid verified sprite declaration.');
        next[e.id] = { ...e, path: sprite ? '/pokemon-sprites/' + sprite.sourcePath : '/pokemon/' + e.id + '-art.png', clips: sprite ? { ...sprite.mappings, follow: sprite.mappings.run } : {}, source: sprite?.sourceUrl || 'Existing exact-ID PokeAPI reference artwork', license: sprite?.license || 'Existing reference artwork; original Pokemon rights retained.', verified: !!sprite };
    }
    const modelIds = new Set();
    for (const m of data.models || []) {
        if (modelIds.has(m.id))
            throw Error('Duplicate model ID.');
        modelIds.add(m.id);
        if (m.representation !== 'gltf' || !next[m.id] || m.name !== next[m.id].name || m.form !== next[m.id].form || m.speciesId !== next[m.id].speciesId)
            throw Error('Mismatched 3D model.');
        next[m.id] = { ...m, sprite: next[m.id].sprite, verified: true };
    }
    for (const k of Object.keys(POKEMON_ASSETS))
        delete POKEMON_ASSETS[Number(k)];
    Object.assign(POKEMON_ASSETS, next);
    manifest = data;
    revision++;
    listeners.forEach(fn => fn());
    return data;
}
export async function ensurePokemonAssets() { return manifest ?? installAssetRegistry(registry); }
export function pokemonAsset(id) { return POKEMON_ASSETS[id] || { id, name: 'pokemon-' + id, speciesId: null, species: null, form: 'pokemon-' + id, path: '/pokemon/' + id + '-art.png', representation: 'portrait', clips: {}, scale: 30, groundOffset: 0, facingCorrection: 0, movement: 'species-authored', referenceSpeed: 185, source: 'Existing exact-ID reference artwork', license: 'Existing reference artwork; original Pokemon rights retained.', verified: false, availability: 'registry-pending', fallbackReason: 'Registry unavailable; retain exact selected ID.' }; }
export function assetCoverage(ids) { return (ids || Object.keys(POKEMON_ASSETS).map(Number)).map(id => { const a = pokemonAsset(id); return { id, name: a.name, representation: a.representation, movement: a.movement, clips: Object.keys(a.clips), source: a.source, license: a.license, verified: a.verified, availability: a.availability, fallbackReason: a.fallbackReason, artists: a.sprite?.artists || [], limitations: a.model?.limitations || a.sprite?.limitations || [] }; }); }
export function coverageCounts() { const rows = Object.values(POKEMON_ASSETS); return { catalog: rows.length, models3D: rows.filter(a => a.representation === 'gltf').length, staticOrIdle3D: rows.filter(a => a.representation === 'gltf' && !a.clips.run).length, animated3DLocomotion: rows.filter(a => a.representation === 'gltf' && a.clips.run).length, animated3DAttacks: rows.filter(a => a.representation === 'gltf' && a.clips.attack).length, animatedSprites: rows.filter(a => a.representation === 'directional-sprite').length, spriteAttacks: rows.filter(a => a.representation === 'directional-sprite' && a.clips.attack).length, staticFallback: rows.filter(a => a.representation === 'portrait').length }; }
export function assetCandidates(id) { const first = pokemonAsset(id), rows = []; if (first.representation === 'gltf')
    rows.push(first); if (first.sprite)
    rows.push({ ...first, path: '/pokemon-sprites/' + first.sprite.sourcePath, representation: 'directional-sprite', clips: { ...first.sprite.mappings, follow: first.sprite.mappings.run }, source: first.sprite.sourceUrl, license: first.sprite.license, verified: true }); return rows; }
