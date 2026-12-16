import { useEffect, useRef, useState } from 'react'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { buildModel } from './models'

export default function Viewer({ product }) {
  const stage = useRef(null),
    controller = useRef(null)
  const [playing, setPlaying] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [failed, fail] = useState(false)
  useEffect(() => {
    const host = stage.current
    const gl = host
      .querySelector('canvas')
      .getContext('webgl2', { alpha: true, antialias: true })
    if (!gl) {
      queueMicrotask(() => fail(true))
      return
    }
    const renderer = new T.WebGLRenderer({
      context: gl,
      canvas: gl.canvas,
      alpha: true,
      antialias: true,
    })
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    const scene = new T.Scene()
    const model = buildModel(product.image_key)
    scene.add(model, new T.HemisphereLight(0xf1f6ff, 0x8ba6d4, 2.1))
    for (const [x, y, z, tint, power] of [
      [3, 6, 4, 0xffffff, 3],
      [-4, 2, -4, 0x65e9ff, 4],
      [4, -2, -4, 0x9a7dff, 3],
    ]) {
      const lamp = new T.DirectionalLight(tint, power)
      lamp.position.set(x, y, z)
      scene.add(lamp)
    }
    const camera = new T.PerspectiveCamera(36, 1, 0.1, 100)
    const controls = new OrbitControls(camera, gl.canvas)
    controls.enablePan = false
    controls.autoRotateSpeed = 1.45
    controls.minDistance = 4
    controls.maxDistance = 22
    const tall = ['monitor', 'laptop'].includes(product.image_key)
    const home = () => {
      camera.position
        .set(-0.65, tall ? 0.32 : 1, product.image_key === 'mouse' ? -1 : 1)
        .normalize()
        .multiplyScalar((tall ? 10.6 : 9.4) * Math.max(1, 1 / camera.aspect))
      controls.update()
    }
    const resize = () => {
      renderer.setSize(host.clientWidth, host.clientHeight, false)
      camera.aspect = host.clientWidth / host.clientHeight
      camera.updateProjectionMatrix()
      home()
    }
    const render = () => renderer.render(scene, camera)
    controls.addEventListener('change', render)
    controls.addEventListener('start', () => setPlaying(false))
    const observer = new ResizeObserver(resize)
    observer.observe(host)
    resize()
    render()
    controller.current = { controls, home, renderer, camera }
    return () => {
      observer.disconnect()
      renderer.setAnimationLoop(null)
      controls.dispose()
      model.traverse((m) => {
        m.geometry?.dispose()
        m.material?.map?.dispose()
        m.material?.dispose()
      })
      renderer.dispose()
      controller.current = null
    }
  }, [product.image_key])
  useEffect(() => {
    if (!controller.current) return
    const { controls, renderer } = controller.current
    controls.autoRotate = playing
    let previous
    renderer.setAnimationLoop(
      playing
        ? (t) => {
            controls.update(
              previous ? Math.min(0.05, (t - previous) / 1000) : 0,
            )
            previous = t
          }
        : null,
    )
  }, [playing])
  function turn(angle) {
    setPlaying(false)
    const { camera, controls } = controller.current
    camera.position.applyAxisAngle(new T.Vector3(0, 1, 0), angle)
    controls.update()
  }
  return (
    <>
      <div className="turntable" ref={stage}>
        <canvas
          aria-label={'Rotatable model of ' + product.name}
          tabIndex={0}
          onKeyDown={(e) => {
            if (!failed && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
              e.preventDefault()
              turn(e.key === 'ArrowLeft' ? -0.35 : 0.35)
            }
          }}
        />
        {failed && (
          <p role="alert">
            3D needs a browser with WebGL 2 enabled. Close this view to return
            to the product image.
          </p>
        )}
      </div>
      {!failed && (
        <div className="spinControls">
          <button onClick={() => turn(-Math.PI / 4)} aria-label="Rotate left">
            ↶
          </button>
          <button onClick={() => setPlaying(!playing)}>
            {playing ? 'Pause rotation' : 'Auto rotate'}
          </button>
          <button onClick={() => turn(Math.PI / 4)} aria-label="Rotate right">
            ↷
          </button>
          <button
            className="plain"
            onClick={() => {
              setPlaying(false)
              controller.current.home()
            }}
          >
            Reset view
          </button>
        </div>
      )}
      <p>Drag to rotate · Pinch or scroll to zoom · Illustrative 3D model</p>
      {product.image_key === 'mouse' &&
        product.sku === 'DEMO-OFFICE-5' &&
        product.specifications?.includes('USB Bluetooth adapter included') && (
          <div className="power">
            <b>Bluetooth mouse + USB adapter</b>
            <p>
              Pair directly with a Bluetooth computer. Use the included USB
              adapter if your computer lacks Bluetooth.
            </p>
            <b>Built-in rechargeable battery</b>
            <p>Charge via USB-C. No disposable batteries required.</p>
          </div>
        )}
    </>
  )
}
