// Models and pictures for the 3D layer, each loaded once and shared.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const models = new Map()
const sheets = new Map()

/**
 * A model file's scene (a .glb imported with `?url`). Shared: clone it (`scene.clone()`) before
 * changing it; clones share its geometry and materials.
 * @returns {Promise<THREE.Group>}
 */
export function loadModel(url) {
  if (!models.has(url)) models.set(url, new GLTFLoader().loadAsync(url).then((gltf) => gltf.scene))
  return models.get(url)
}

/**
 * A picture as a texture laid out like a glTF model's (not flipped), repeating. SVG sheets are drawn
 * to a canvas of the given size first: an SVG has no pixels of its own to make smaller copies from.
 * @param {string} url  imported with `?url`
 * @param {{ width?: number, height?: number, color?: boolean }} [options]  color: a picture seen as
 *   colour (true), or numbers such as a bump map's heights (false)
 * @returns {Promise<THREE.CanvasTexture>}
 */
export function loadSheet(url, { width = 2048, height = 2048, color = true } = {}) {
  const key = url + '|' + width + 'x' + height + '|' + color
  if (!sheets.has(key)) {
    sheets.set(
      key,
      (async () => {
        const image = new Image()
        image.src = url
        await image.decode()
        const canvas = Object.assign(document.createElement('canvas'), { width, height })
        canvas.getContext('2d').drawImage(image, 0, 0, width, height)
        const texture = new THREE.CanvasTexture(canvas)
        texture.flipY = false
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping
        texture.anisotropy = 8
        if (color) texture.colorSpace = THREE.SRGBColorSpace
        return texture
      })()
    )
  }
  return sheets.get(key)
}
