// Procedural stance blends and gait from Wednesday arcade src/three/mystery/characters.ts (f0b7c0f).
const damp = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt)
const mix = (a, b, t) => a + (b - a) * t

export function animateWalker(rig, player, dt, clock, backwards) {
  rig.walk = damp(rig.walk, Number(player.speed > .1), 10, dt)
  rig.sprint = damp(rig.sprint, Number(player.stance === 'sprint'), 8, dt)
  rig.crouch = damp(rig.crouch, Number(player.stance === 'crouch'), 8, dt)
  const { walk, sprint, crouch } = rig
  rig.phase += dt * player.speed * (backwards ? -1 : 1) * (Math.PI * 2) / mix(1.5, 1.9, sprint) * (crouch > .5 ? 1.25 : 1)
  let hipHeight = 0
  for (let index = 0; index < 2; index++) {
    const phase = rig.phase + index * Math.PI
    const hip = Math.sin(phase) * mix(.45,.95,sprint) * walk * (1 - crouch * .55) + .95 * crouch
    const knee = Math.min(2, Math.max(0, Math.cos(phase)) * mix(.8,1.5,sprint) * walk * (1 - crouch * .4) + 1.6 * crouch)
    rig.legs[index].upper.rotation.x = hip
    rig.legs[index].lower.rotation.x = -knee
    hipHeight = Math.max(hipHeight, .49 * Math.cos(hip) + .46 * Math.cos(hip - knee))
    const swing = -Math.sin(phase) * mix(.5,1.1,sprint) * walk
    rig.arms[index].upper.rotation.x = swing + Math.sin(clock * 1.3 + index) * .03
    rig.arms[index].lower.rotation.x = .25 + sprint * .9 + Math.max(0,swing) * .5 + crouch * .25
  }
  const lean = .05 * walk + .28 * sprint + .38 * crouch
  rig.body.position.y = hipHeight + Math.sin(rig.phase * 2) * .012 * walk
  rig.chest.rotation.set(-lean + Math.sin(clock * 1.9) * .012 * (1 - walk), Math.sin(rig.phase) * .12 * walk, Math.sin(rig.phase) * .03 * walk)
  rig.head.rotation.x = lean * .8 + Math.sin(clock * .7) * .03
  rig.scarf.rotation.x = -.15 - player.speed * .11 + Math.sin(rig.phase) * .12
}
