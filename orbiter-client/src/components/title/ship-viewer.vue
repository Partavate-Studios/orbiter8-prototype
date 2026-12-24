<template>
  <!-- Dev only (router.js): one ship at a time, to turn round and look at (Koda, 2026-12-23, after
       Heirloom looked see-through in the game). The ship is built as the game builds it
       (three/bodies/ship.js), with the game's lights or a plain studio light, and three ways to look
       for holes: both faces drawn, the faces' normals as colors, and the wireframe. -->
  <div class="ship-viewer">
    <canvas ref="canvas" />
    <aside class="panel">
      <h1>Ship viewer</h1>
      <div class="row">
        <button v-for="look in SHIP_LOOKS" :key="look.key" type="button" :class="{ on: look.key === current }" @click="current = look.key">{{ look.name }}</button>
      </div>
      <label>Light
        <select v-model="light">
          <option value="game">The game's (a star's light from the side, purple night)</option>
          <option value="studio">Studio (even, from all round)</option>
        </select>
      </label>
      <label>Look
        <select v-model="mode">
          <option value="normal">As in the game</option>
          <option value="double">Both faces drawn (holes close up if faces are turned inside out)</option>
          <option value="normals">Normals as colors (inside-out faces show dark or odd)</option>
          <option value="backs">Back faces pink (pink seen from outside = inside out)</option>
          <option value="wire">Wireframe</option>
        </select>
      </label>
      <label><input v-model="engines" type="checkbox" /> Engines burning</label>
      <label><input v-model="spinning" type="checkbox" /> Turn slowly</label>
      <label><input v-model="ortho" type="checkbox" /> Flat camera (orthographic, as the game's)</label>
      <div class="row">
        <button type="button" @click="view('top')">From above (the game's view)</button>
        <button type="button" @click="view('side')">Side</button>
        <button type="button" @click="view('front')">Nose on</button>
      </div>
      <p class="hint">{{ stats }}</p>
      <router-link to="/">Back to the title</router-link>
    </aside>
  </div>
</template>

<script>
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { SHIP_LOOKS } from '@/stores/config'
import { LIFT, STRENGTH, NIGHT } from '@/three/stage.js'
import { createShip } from '@/three/bodies/ship.js'
import { createSpots } from '@/three/spots.js'

const rad = (degrees) => (degrees * Math.PI) / 180

export default {
  name: 'ShipViewer',
  data() {
    return { SHIP_LOOKS, current: new URLSearchParams(location.search).get('ship') ?? 'boba', light: 'game', mode: 'normal', engines: false, spinning: false, ortho: false, stats: '' }
  },
  watch: {
    current() {
      this.build()
    },
    mode() {
      this.applyMode()
    },
    light() {
      this.applyLight()
    },
    ortho() {
      this.pickCamera()
    }
  },
  mounted() {
    const canvas = this.$refs.canvas
    const renderer = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true }))
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    renderer.setClearColor(0x140c26)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    const scene = (this.scene = new THREE.Scene())
    // the game's lights (three/lone-ship.js): a star off to the side, lifted a little, and the night's purple
    this.starLight = new THREE.DirectionalLight(0xffffff, STRENGTH * Math.cos(rad(LIFT)))
    this.lifted = new THREE.DirectionalLight(0xffffff, STRENGTH * Math.sin(rad(LIFT)))
    this.night = new THREE.AmbientLight(NIGHT.color, NIGHT.strength)
    // the studio's
    this.studio = [new THREE.HemisphereLight(0xffffff, 0x554477, 1.6), new THREE.DirectionalLight(0xffffff, 1.2)]
    scene.add(this.starLight, this.lifted, this.night, ...this.studio)
    this.spots = createSpots(scene, 1)
    this.stage = { bodyOf: () => null, shine: this.spots.shine }
    this.persp = new THREE.PerspectiveCamera(35, 1, 0.1, 100000)
    this.orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, -100000, 100000)
    this.controls = new OrbitControls(this.persp, canvas)
    this.controls.enableDamping = true
    this.onResize = () => this.resize()
    window.addEventListener('resize', this.onResize)
    this.applyLight()
    this.build()
    const tick = (now) => {
      this.raf = requestAnimationFrame(tick)
      this.frame(now)
    }
    this.raf = requestAnimationFrame(tick)
  },
  unmounted() {
    cancelAnimationFrame(this.raf)
    window.removeEventListener('resize', this.onResize)
    this.ship?.dispose?.()
    this.controls.dispose()
    this.renderer.dispose()
  },
  methods: {
    build() {
      if (this.ship) {
        this.scene.remove(this.ship.group)
        this.ship.dispose?.()
      }
      const ship = (this.ship = createShip({ fitted: null }, { look: this.current === 'orbiter8' ? undefined : this.current }))
      this.scene.add(ship.group)
      this.originals = new Map()
      Promise.resolve(ship.ready).then(() => {
        if (this.ship !== ship) return
        // (one frame so the parts settle, then frame it)
        ship.update(this.frameArgs(performance.now()))
        // (the hull only: the engines' plumes reach far behind it)
        const box = new THREE.Box3()
        ship.group.updateMatrixWorld(true)
        ship.group.traverse((o) => {
          if (o.isMesh && !o.userData.engineLight) box.expandByObject(o)
        })
        this.radius = box.getSize(new THREE.Vector3()).length() / 2 || 1
        this.center = box.getCenter(new THREE.Vector3())
        let meshes = 0
        let triangles = 0
        let transparent = 0
        ship.group.traverse((o) => {
          if (!o.isMesh || o.userData.engineLight) return
          meshes++
          triangles += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3
          if (o.material.transparent) transparent++
        })
        this.stats = `${meshes} meshes · ${Math.round(triangles).toLocaleString('en-US')} triangles · ${transparent} transparent`
        this.view('three')
        this.applyMode()
      })
    },
    frameArgs(now) {
      return { sprite: { transit: this.engines, power: 1, spin: 0 }, sprites: {}, objects: {}, stage: this.stage, now, scale: 1 }
    },
    /** Puts the camera at a standard angle round the ship. */
    view(which) {
      if (!this.center) return
      const d = this.radius * 3.2
      // (the game's ship lies in the x–y plane, seen from +z; its nose down the screen, -y)
      const dirs = { top: [0, 0.001, 1], side: [1, 0, 0.15], front: [0, -1, 0.15], three: [0.8, -0.7, 0.6] }
      const dir = new THREE.Vector3(...dirs[which]).normalize()
      this.persp.position.copy(this.center).addScaledVector(dir, d)
      this.persp.up.set(0, 0, 1)
      if (which === 'top') this.persp.up.set(0, 1, 0)
      this.controls.target.copy(this.center)
      this.controls.update()
      this.pickCamera()
    },
    pickCamera() {
      const camera = this.ortho ? this.orthoCam : this.persp
      if (this.ortho) {
        this.orthoCam.position.copy(this.persp.position)
        this.orthoCam.quaternion.copy(this.persp.quaternion)
        this.orthoCam.up.copy(this.persp.up)
      }
      this.controls.object = camera
      this.controls.update()
      this.resize()
    },
    resize() {
      const w = window.innerWidth
      const h = window.innerHeight
      this.renderer.setSize(w, h, false)
      this.persp.aspect = w / h
      this.persp.updateProjectionMatrix()
      const r = (this.radius ?? 1) * 1.3
      Object.assign(this.orthoCam, { left: (-r * w) / h, right: (r * w) / h, top: r, bottom: -r })
      this.orthoCam.updateProjectionMatrix()
    },
    applyLight() {
      const game = this.light === 'game'
      this.starLight.visible = this.lifted.visible = this.night.visible = game
      for (const l of this.studio) l.visible = !game
    },
    applyMode() {
      if (!this.ship) return
      this.ship.group.traverse((o) => {
        if (!o.isMesh || o.userData.engineLight) return
        if (!this.originals.has(o)) this.originals.set(o, o.material)
        const base = this.originals.get(o)
        if (this.mode === 'normal') o.material = base
        else if (this.mode === 'double') {
          o.material = base.clone()
          o.material.side = THREE.DoubleSide
        } else if (this.mode === 'normals') o.material = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide })
        else if (this.mode === 'backs') {
          // front faces as they are; back faces pink: seen from outside, pink is a face turned inside out
          const front = base.clone()
          front.side = THREE.FrontSide
          o.material = front
          if (!o.userData.backFace) {
            const back = new THREE.Mesh(o.geometry, new THREE.MeshBasicMaterial({ color: 0xff4fa8, side: THREE.BackSide }))
            back.userData.engineLight = true
            back.userData.backFace = true
            o.add(back)
            o.userData.backFace = back
          }
        } else if (this.mode === 'wire') o.material = new THREE.MeshBasicMaterial({ color: 0xc8b8ff, wireframe: true })
        if (o.userData.backFace && o.userData.backFace.isMesh) o.userData.backFace.visible = this.mode === 'backs'
      })
    },
    frame(now) {
      if (!this.ship) return
      if (this.spinning && this.center) {
        const offset = this.controls.object.position.clone().sub(this.center)
        offset.applyAxisAngle(new THREE.Vector3(0, 0, 1), 0.004)
        this.controls.object.position.copy(this.center).add(offset)
      }
      this.controls.update()
      // the game's star light comes from the side, a little above (fixed to the world, not the camera)
      this.starLight.position.set(-1, 0.6, 0).multiplyScalar(1000)
      this.lifted.position.set(0, 0, 1000)
      this.studio[1].position.copy(this.controls.object.position)
      this.spots.reset()
      this.ship.update(this.frameArgs(now))
      this.spots.settle(0, 0)
      this.renderer.render(this.scene, this.controls.object)
    }
  }
}
</script>

<style scoped>
.ship-viewer {
  position: fixed;
  inset: 0;
  background: #140c26;
  color: #e6dcf5;
  font-family: inherit;
}
canvas {
  display: block;
  width: 100%;
  height: 100%;
}
.panel {
  position: absolute;
  top: 16px;
  left: 16px;
  display: grid;
  gap: 10px;
  width: 300px;
  padding: 14px 16px;
  border: 1px solid #5a4c8c;
  border-radius: 12px;
  background: #130d27e6;
  font-size: 13px;
}
h1 {
  margin: 0;
  font-size: 16px;
  font-weight: 500;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
button {
  padding: 5px 10px;
  border: 1px solid #5a4c8c;
  border-radius: 14px;
  background: #1d1538;
  color: #e6dcf5;
  font: inherit;
  cursor: pointer;
}
button.on {
  border-color: #efe7ff;
  background: #3b2a73;
}
label {
  display: grid;
  gap: 4px;
}
label:has(input[type='checkbox']) {
  display: flex;
  align-items: center;
  gap: 6px;
}
select {
  padding: 4px;
  border: 1px solid #5a4c8c;
  border-radius: 6px;
  background: #1d1538;
  color: #e6dcf5;
  font: inherit;
}
.hint {
  margin: 0;
  color: #9088aa;
}
a {
  color: #c3b3da;
}
</style>
