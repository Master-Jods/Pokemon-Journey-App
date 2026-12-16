// Adapted from Master-Jods/Among-the-Shadows at 281663d9285a4224c2db2d6d46921a27f2b3c854.
import * as T from 'three';
import { DRACOLoader } from '/vendor/loaders/DRACOLoader.js';
import { MeshoptDecoder } from '/vendor/libs/meshopt_decoder.module.js';
import { GLTFLoader } from '/vendor/loaders/GLTFLoader.js';
import { clone as skeletonClone } from '/vendor/utils/SkeletonUtils.js';
import { pokemonAsset, assetCandidates, ensurePokemonAssets } from './pokemonAssets.js';
import { boundedLocomotionRate } from './spriteAnimation.js';
/** All network assets share one bounded queue, including prefetches. */
export class AssetDownloads {
    limit;
    running = 0;
    queue = [];
    constructor(limit = 4) {
        this.limit = limit;
    }
    run(work) { return new Promise((resolve, reject) => { this.queue.push(() => { this.running++; work().then(resolve, reject).finally(() => { this.running--; this.pump(); }); }); this.pump(); }); }
    pump() { while (this.running < this.limit && this.queue.length)
        this.queue.shift()(); }
    get diagnostics() { return { running: this.running, queued: this.queue.length, limit: this.limit }; }
}
export const assetDownloads = new AssetDownloads();
let modelTextureLoader
export function setPokemonTextureLoader(loader) {modelTextureLoader=loader}
const draco = new DRACOLoader().setDecoderPath('/vendor/draco/').setWorkerLimit(2);
export class CharacterAssetCache {
    concurrency;
    idleLimit;
    entries = new Map();
    running = 0;
    queue = [];
    constructor(concurrency = 2, idleLimit = 8) {
        this.concurrency = concurrency;
        this.idleLimit = idleLimit;
    }
    acquire(spec) { const key = spec.id + ':' + spec.path; let entry = this.entries.get(key); if (!entry) {
        let resolve, reject;
        const promise = new Promise((a, b) => { resolve = a; reject = b; });
        entry = { refs: 0, promise, used: Date.now(), controller: new AbortController() };
        this.entries.set(key, entry);
        const selected = entry;
        this.queue.push(() => { this.running++; void this.load(spec, selected.controller.signal).then(v => { if (selected.controller.signal.aborted || selected.refs === 0) {
            v.dispose();
            reject(Error('Asset lease cancelled.'));
            return;
        } selected.value = v; resolve(v); }, e => { if (this.entries.get(key) === selected)
            this.entries.delete(key); reject(e); }).finally(() => { this.running--; this.pump(); this.trim(); }); });
    } entry.refs++; entry.used = Date.now(); this.pump(); let released = false; return { promise: entry.promise, release: () => { if (released)
            return; released = true; entry.refs--; entry.used = Date.now(); if (!entry.refs && !entry.value) {
            entry.controller.abort();
            if (this.entries.get(key) === entry)
                this.entries.delete(key);
        } this.trim(); } }; }
    pump() { while (this.running < this.concurrency && this.queue.length)
        this.queue.shift()(); }
    async load(spec, signal) {
        signal.throwIfAborted();
        if (!spec.verified || spec.representation !== 'gltf')
            throw Error('No compatible 3D model.');
        const data = await assetDownloads.run(async () => { const r = await fetch(spec.path, { signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) }); if (!r.ok)
            throw Error('Model HTTP ' + r.status); const data = await r.arrayBuffer(); if (data.byteLength > 32 * 1024 * 1024 || spec.model?.bytes && data.byteLength !== spec.model.bytes)
            throw Error('Invalid model size'); if (spec.model?.gitBlobSha1 && globalThis.crypto?.subtle) {
            const head = new TextEncoder().encode('blob ' + data.byteLength + '\0'), bytes = new Uint8Array(head.length + data.byteLength);
            bytes.set(head);
            bytes.set(new Uint8Array(data), head.length);
            const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-1', bytes))].map(v => v.toString(16).padStart(2, '0')).join('');
            if (hash !== spec.model.gitBlobSha1)
                throw Error('Model source checksum mismatch');
        } return data; });
        const loader = new GLTFLoader().setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder);
        if(modelTextureLoader) loader.setKTX2Loader(modelTextureLoader);
        const gltf = await loader.parseAsync(data, new URL('.', new URL(spec.path, location.href)).href);
        for (const name of Object.values(spec.clips))
            if (!gltf.animations.some(c => c.name === name))
                throw Error('Model clip reference is missing.');
        return { kind: 'gltf', root: gltf.scene, clips: gltf.animations, dispose() { gltf.scene.traverse(o => { if (o instanceof T.Mesh) {
                o.geometry.dispose();
                for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
                    for (const v of Object.values(m))
                        if (v instanceof T.Texture)
                            v.dispose();
                    m.dispose();
                }
            } }); } };
    }
    trim() { const unused = [...this.entries.entries()].filter(([, e]) => e.refs === 0 && e.value).sort((a, b) => a[1].used - b[1].used); while (unused.length > this.idleLimit) {
        const [key, e] = unused.shift();
        e.value.dispose();
        this.entries.delete(key);
    } }
    get diagnostics() { return { entries: this.entries.size, references: [...this.entries.values()].reduce((n, e) => n + e.refs, 0), loading: this.running, queued: this.queue.length, downloads: assetDownloads.diagnostics }; }
    clearUnused() { for (const [k, e] of this.entries)
        if (!e.refs && e.value) {
            e.value.dispose();
            this.entries.delete(k);
        } }
}
export const characterAssets = new CharacterAssetCache();
const logical = (s) => s === 'victory' ? 'resolve' : s === 'interact' || s === 'assist' ? 'assist' : s === 'contain' ? 'attack' : s === 'reaction' ? 'hit' : s === 'run' ? 'run' : ['attack', 'guard', 'hit', 'recover'].includes(s) ? s : 'idle';
async function bestLease(id, signal) { let last; for (const spec of assetCandidates(id).filter(candidate=>candidate.representation==='gltf')) {
    signal?.throwIfAborted();
    const lease = characterAssets.acquire(spec), cancel = () => lease.release();
    signal?.addEventListener('abort', cancel, { once: true });
    try {
        const template = await lease.promise;
        signal?.throwIfAborted();
        return { spec, template, release() { signal?.removeEventListener('abort', cancel); lease.release(); } };
    }
    catch (e) {
        signal?.removeEventListener('abort', cancel);
        lease.release();
        last = e;
    }
} throw last || Error('No compatible 3D asset for this exact form.'); }
export async function prefetchPokemon(ids, signal) { await ensurePokemonAssets(); signal?.throwIfAborted(); const outcomes = await Promise.allSettled([...new Set(ids)].filter(id => assetCandidates(id).length).map(id => bestLease(id, signal))); let closed = false; const result = { outcomes, release() { if (closed)
        return; closed = true; for (const row of outcomes)
        if (row.status === 'fulfilled')
            row.value.release(); } }; if (signal?.aborted)
    result.release(); return result; }
export function createPokemonCharacter(id) {
    let spec = pokemonAsset(id);
    const root = new T.Group(), cancellation = new AbortController();
    let release;
    let dead = false, template, model, mixer, current = '', action;
    const ownedMaterials = [], actions = new Map();
    root.name = 'pokemon-' + id;
    root.userData = { speciesId: id, representation: spec.representation, ready: false, state: 'idle', movement: spec.movement };
    const ready = ensurePokemonAssets().then(async () => {
        try {
            return await bestLease(id, cancellation.signal);
        } catch(error) {
            if (!/HTTP (429|5[0-9]{2})|timeout|fetch/i.test(error.message)) throw error;
            return bestLease(id, cancellation.signal);
        }
    }).then(result => {
        release = result.release;
        spec = result.spec;
        const value = result.template;
        if (dead) {
            release();
            return false;
        }
        template = value;
        root.userData.representation = spec.representation;
        model = skeletonClone(value.root);
        model.updateMatrixWorld(true);
        const bounds = new T.Box3().setFromObject(model), height = bounds.max.y - bounds.min.y;
        if (!Number.isFinite(height) || height <= 0)
            throw Error('Invalid model bounds');
        const fit = spec.scale / height;
        model.scale.multiplyScalar(fit);
        model.position.x -= (bounds.min.x + bounds.max.x) * .5 * fit;
        model.position.z -= (bounds.min.z + bounds.max.z) * .5 * fit;
        model.position.y += spec.groundOffset - bounds.min.y * fit;
        model.traverse(o => { if (o instanceof T.Mesh) {
            o.castShadow = true;
            o.receiveShadow = true;
            o.material = (Array.isArray(o.material) ? o.material : [o.material]).map(m => { const a = m.clone(); a.userData.baseOpacity = m.opacity; a.userData.baseTransparent = m.transparent; ownedMaterials.push(a); return a; });
            if (o.material.length === 1)
                o.material = o.material[0];
        } });
        root.add(model);
        mixer = new T.AnimationMixer(model);
        for (const [state, name] of Object.entries(spec.clips)) {
            const clip = value.clips.find(c => c.name === name);
            if (clip)
                actions.set(state, mixer.clipAction(clip));
        }
        root.userData.ready = true;
        return true;
    }).catch(error => { if (!dead) {
        root.userData.failed = true;
        root.userData.error = error.message;
        console.error('Pokémon asset ' + id + ': ' + error.message);
    } return false; });
    return { root, get spec() { return spec; }, ready, update(yaw, state, time, dt, speed, age, reduced = false, alpha = 1) {
            if (!template)
                return;
            const next = spec.clips[state] ? state : logical(state);
            let requested = next === 'run' && speed < 3 ? 'idle' : next;
            if (mixer && model) {
                if (requested === 'idle' && ['attack', 'hit'].includes(current)) {
                    const prior = actions.get(current), duration = prior?.getClip().duration || 0, rate = Math.min(1.8, Math.max(.5, duration / (current === 'hit' ? .6 : .85)));
                    if (age * rate < duration)
                        requested = current;
                }
                root.rotation.y = -yaw + spec.facingCorrection;
                const mapped = actions.has(requested) ? requested : actions.has('idle') ? 'idle' : '', selected = actions.get(mapped), oneShot = ['attack', 'hit', 'resolve'].includes(requested) && mapped === requested;
                const duration = selected?.getClip().duration || 1, rate = oneShot ? Math.min(1.8, Math.max(.5, duration / (requested === 'hit' ? .6 : requested === 'resolve' ? 1.2 : .85))) : requested === 'run' && mapped === 'run' ? boundedLocomotionRate(speed, spec.referenceSpeed) : 1;
                if (selected && current !== requested) {
                    selected.reset().setLoop(oneShot ? T.LoopOnce : T.LoopRepeat, Infinity);
                    selected.clampWhenFinished = true;
                    selected.time = oneShot ? Math.min(duration, Math.max(0, age) * rate) : 0;
                    selected.play();
                    if (action && action !== selected)
                        action.crossFadeTo(selected, .14, false);
                    action = selected;
                    current = requested;
                }
                if (action)
                    action.timeScale = reduced && requested === 'idle' ? 0 : rate;
                mixer.update(Math.max(0, Math.min(.06, dt)));
                for (const m of ownedMaterials) {
                    m.opacity = (m.userData.baseOpacity ?? 1) * alpha;
                    m.transparent = alpha < 1 || !!m.userData.baseTransparent;
                }
                root.userData.animationOrigin = selected ? 'native' : 'static';
                root.userData.clip = selected?.getClip().name ?? 'Static';
                root.userData.clipTime = selected?.time ?? 0;
                root.userData.actionFallback = !actions.has(requested);
                const bones = [];
                model.traverse(o => { if (o instanceof T.Bone && bones.length < 48)
                    bones.push(...o.quaternion.toArray().map(v => Math.round(v * 10000) / 10000)); });
                root.userData.pose = bones;
            }
            root.userData.worldTime = time;
        }, dispose() { if (dead)
            return; dead = true; cancellation.abort(); mixer?.stopAllAction(); if (model)
            mixer?.uncacheRoot(model); model?.traverse(o => { if (o instanceof T.SkinnedMesh)
            o.skeleton.dispose(); }); ownedMaterials.forEach(m => m.dispose()); root.clear(); release?.(); } };
}
