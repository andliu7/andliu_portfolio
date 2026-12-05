"use client";

import { useEffect, useMemo, useRef } from "react";
import { cn } from "@/lib/utils";
import { useReducedMotion } from "@/components/site/use-reduced-motion";

// Andrew's pasted Cloudscape, kept as given (both shaders byte-identical). Four site additions,
// each marked "site:": it pauses when the tab is hidden or the canvas is off screen, it draws one
// still frame under reduced motion, the host carries a CSS gradient of the same three colours
// so the sky still shows where WebGL is missing (the canvas then stays transparent), and the
// context skips antialiasing, which a single full-canvas quad never uses. A fifth: the canvas
// resolution is capped at 1x (see resize).

// What this file is: a full-size sky with drifting clouds, painted by a WebGL fragment shader
// onto one <canvas>, with any children laid on top.
// Used by: app/sections/hero.tsx (the hero's ground). components/site/ground.tsx copies its sky
// colour but does not import it.
// Leans on: the browser's WebGL 1 API directly (no three.js), cn() in lib/utils.ts,
// components/site/use-reduced-motion.ts.
//
// WebGL in four stages, in the order the effect below runs them:
//   1. compile   two small programs written in GLSL (a C-like language that runs on the graphics
//                card) are compiled and linked: the vertex shader says where the corners go,
//                the fragment shader says what colour each pixel is.
//   2. geometry  one rectangle that covers the whole canvas (four corners) is uploaded once.
//   3. uniforms  values JavaScript hands to the shader each frame: canvas size, time, three
//                colours, speed. A uniform is like a function argument that is the same for
//                every pixel.
//   4. draw loop requestAnimationFrame calls render() before each screen repaint; render sets
//                the time and draws the rectangle, and the fragment shader runs once per pixel.
//
// The GLSL lives in template strings (backticks), so nothing can be commented inside them without
// changing the string. In words:
//   vertex shader    passes each corner through unchanged (the corners are already in WebGL's
//                    own -1..1 screen coordinates).
//   hash, noise      a repeatable pseudo-random number per grid cell, then a smooth blend between
//                    the four cells around a point ("value noise").
//   fbm              adds six layers of that noise, each at twice the detail and half the
//                    strength of the one before, and nudges each by a small amount that changes
//                    with time. Layering noise this way is what makes a cloud-like texture.
//   main             turns the pixel position into centred coordinates corrected for the canvas
//                    shape, slides the pattern sideways with time (the wind), then uses two
//                    smoothstep thresholds to blend bottom colour -> mid colour -> top colour.
const vertexShaderGLSL = `
attribute vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const fragmentShaderGLSL = `
precision highp float;

uniform vec2 u_resolution;
uniform float u_time;
uniform vec3 u_colorBottom;
uniform vec3 u_colorMid;
uniform vec3 u_colorTop;
uniform float u_speed;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

float fbm(vec2 p, float t) {
  float v = 0.0;
  float a = 0.5;
  float fi = 0.0;
  mat2 rot = mat2(0.86, 0.51, -0.51, 0.86);
  
  for (int i = 0; i < 6; i++) {
    vec2 morph = vec2(sin(t * 0.5 + fi), cos(t * 0.3 - fi)) * 0.05;
    v += a * noise(p + morph);
    p = rot * p * 2.0;
    a *= 0.5;
    fi += 1.0;
  }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution;
  float t = u_time * u_speed;
  vec2 aspect = vec2(u_resolution.x / max(u_resolution.y, 1.0), 1.0);
  vec2 p = (uv - 0.5) * aspect;

  vec2 wind = vec2(t * 0.1, t * 0.02);

  float pattern = fbm(p * 2.2 - wind, t);

  float bandLow = smoothstep(0.3, 0.65, pattern);
  float bandHigh = smoothstep(0.7, 0.95, pattern); 
  
  vec3 color = mix(u_colorBottom, u_colorMid, bandLow);
  color = mix(color, u_colorTop, bandHigh);

  gl_FragColor = vec4(color, 1.0);
}
`;

// The props. TypeScript: `interface X extends HTMLAttributes<HTMLDivElement>` means "every
// attribute a <div> takes, plus these", so a caller may also pass id, onClick and so on.
interface CloudscapeProps extends React.HTMLAttributes<HTMLDivElement> {
  colorBottom?: string;
  colorMid?: string;
  colorTop?: string;
  speed?: number;
  height?: string;
}

// Used when a colour prop is not a six-digit hex string.
const DEFAULT_COLOR = "#0d1117";

const COLOR_HEX_PATTERN = /^#?[0-9a-fA-F]{6}$/;

// Returns the colour with a leading #, or `fallback` if it is not six hex digits.
function normalizeHexColor(value: string, fallback: string) {
  const trimmed = value.trim();
  if (!COLOR_HEX_PATTERN.test(trimmed)) {
    return fallback;
  }
  return trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
}

// "#87ceeb" -> [0.53, 0.81, 0.92]: WebGL wants each colour channel as a number from 0 to 1.
// TypeScript: `[number, number, number]` is a tuple, an array of exactly three numbers.
// Called by render() once per colour per frame.
function hexToRgbNormalized(hex: string): [number, number, number] {
  const normalized = normalizeHexColor(hex, DEFAULT_COLOR).replace("#", "");
  const r = parseInt(normalized.slice(0, 2), 16) / 255;
  const g = parseInt(normalized.slice(2, 4), 16) / 255;
  const b = parseInt(normalized.slice(4, 6), 16) / 255;
  return [r, g, b];
}

// The component. Everything after the named props lands in `...props` and goes onto the outer
// <div> (see button.tsx for that pattern).
const Cloudscape = ({
  colorBottom = "#87ceeb",
  colorMid = "#f8f8f8",
  colorTop = "#ffffff",
  speed = 1,
  height = "100vh",
  className,
  style,
  children,
  ...props
}: CloudscapeProps) => {
  // Pattern: useRef gives a box (`.current`) that React fills with the real DOM element once it
  // exists (see `ref={canvasRef}` in the JSX at the bottom). Unlike useState, writing to a ref
  // never re-renders the component. TypeScript: `<HTMLCanvasElement | null>` is a generic, as in
  // Java; the box holds a canvas or null.
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  // site: html[data-motion="reduced"], read through a hook so the menu's Motion switch re-runs the effect
  const reduced = useReducedMotion();

  // Pattern: useMemo keeps the same object between renders until one of the listed values changes.
  // The effect below lists `settings` as a dependency, so without this it would see a brand new
  // object on every render and rebuild the whole WebGL program each time.
  const settings = useMemo(
    () => ({
      colorBottom,
      colorMid,
      colorTop,
      speed,
    }),
    [colorBottom, colorMid, colorTop, speed],
  );

  // Pattern: useEffect runs after the component is on the page, in the browser only. The function
  // it returns (at the bottom) is the cleanup: React calls it before running the effect again and
  // when the component leaves the page. The array at the end, [settings, reduced], lists what the
  // effect depends on; it runs again only when one of those changes.
  useEffect(() => {
    const canvas = canvasRef.current;
    const host = hostRef.current;
    if (!canvas || !host) {
      return;
    }

    // site: antialias off. It only smooths triangle edges, and the one quad covers the whole
    // canvas, so it changes no pixel; it did cost a multisampled copy of the canvas (4x the pixels
    // at up to 2x DPR) resolved every frame.
    const gl = canvas.getContext("webgl", { antialias: false, alpha: true });
    if (!gl) {
      console.error("WebGL not supported");
      return;
    }

    // Stage 1, compile. Turns GLSL source text into a shader object, or null (with the compiler's
    // message in the console) if the source has an error.
    const compileGLSLShader = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) {
        return null;
      }
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error("Shader compile error:", gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vertexShaderObject = compileGLSLShader(
      gl.VERTEX_SHADER,
      vertexShaderGLSL,
    );
    const fragmentShaderObject = compileGLSLShader(
      gl.FRAGMENT_SHADER,
      fragmentShaderGLSL,
    );
    if (!vertexShaderObject || !fragmentShaderObject) {
      return;
    }

    // A "program" is the vertex and fragment shader linked together, like linking object files.
    const glProgram = gl.createProgram();
    if (!glProgram) {
      return;
    }

    gl.attachShader(glProgram, vertexShaderObject);
    gl.attachShader(glProgram, fragmentShaderObject);
    gl.linkProgram(glProgram);

    if (!gl.getProgramParameter(glProgram, gl.LINK_STATUS)) {
      console.error("Program link error:", gl.getProgramInfoLog(glProgram));
      gl.deleteProgram(glProgram);
      gl.deleteShader(vertexShaderObject);
      gl.deleteShader(fragmentShaderObject);
      return;
    }

    gl.useProgram(glProgram);

    // Stage 2, geometry. Four corners, two numbers each: (-1,-1) (1,-1) (-1,1) (1,1). Drawn as a
    // triangle strip they make two triangles that cover the canvas. vertexAttribPointer tells WebGL
    // to read them as pairs of floats into the shader's `position` input.
    const vertexPositionAttribLocation = gl.getAttribLocation(
      glProgram,
      "position",
    );
    const screenQuadVertexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, screenQuadVertexBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(vertexPositionAttribLocation);
    gl.vertexAttribPointer(
      vertexPositionAttribLocation,
      2,
      gl.FLOAT,
      false,
      0,
      0,
    );

    // Stage 3, uniforms. Look up a handle for each `uniform` the fragment shader declares. If any
    // is missing, free what was made and give up (the CSS gradient on the host still shows).
    const resolutionUniformLocation = gl.getUniformLocation(
      glProgram,
      "u_resolution",
    );
    const timeUniformLocation = gl.getUniformLocation(glProgram, "u_time");
    const colorBottomUniformLocation = gl.getUniformLocation(
      glProgram,
      "u_colorBottom",
    );
    const colorMidUniformLocation = gl.getUniformLocation(
      glProgram,
      "u_colorMid",
    );
    const colorTopUniformLocation = gl.getUniformLocation(
      glProgram,
      "u_colorTop",
    );
    const speedUniformLocation = gl.getUniformLocation(glProgram, "u_speed");

    if (
      !resolutionUniformLocation ||
      !timeUniformLocation ||
      !colorBottomUniformLocation ||
      !colorMidUniformLocation ||
      !colorTopUniformLocation ||
      !speedUniformLocation
    ) {
      gl.deleteBuffer(screenQuadVertexBuffer);
      gl.deleteProgram(glProgram);
      gl.deleteShader(vertexShaderObject);
      gl.deleteShader(fragmentShaderObject);
      return;
    }

    // site: repaints a still frame after a resize clears the canvas while the loop is paused
    let redrawStill = () => {};

    // Sizes the canvas's pixel grid to the host element and tells the shader the new size. Runs once
    // now and again whenever the host changes size (the ResizeObserver below).
    const resize = () => {
      // site: drawn at one canvas pixel per CSS pixel at most (was up to 2). The clouds are soft
      // noise with no hard edges, so the browser's upscale looks the same, and a 3x phone shades
      // a quarter of the pixels every frame (2026-10-23)
      const dpr = Math.min(window.devicePixelRatio || 1, 1);
      const { width, height } = host.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(resolutionUniformLocation, canvas.width, canvas.height);
      redrawStill();
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);

    // Stage 4, the draw loop. `start` is the time the clock began; pausing shifts it forward by the
    // length of the pause (see update), so elapsed time never jumps.
    let animationFrameId = 0;
    let start = performance.now();
    // site: the loop runs only while motion is allowed, the tab is visible and the canvas is on
    // screen; time stands still while paused, so the clouds resume where they stopped
    let running = false;
    let onScreen = true;
    let pausedAt = start;

    // One frame. `now` is the timestamp requestAnimationFrame passes in, in milliseconds.
    // Pattern: a requestAnimationFrame loop. render() asks the browser to call render() again before
    // the next repaint (about 60 times a second), and stops asking when `running` is false.
    const render = (now: number) => {
      const elapsedSec = (now - start) / 1000;

      const colorBottom = hexToRgbNormalized(settings.colorBottom);
      const colorMid = hexToRgbNormalized(settings.colorMid);
      const colorTop = hexToRgbNormalized(settings.colorTop);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.uniform1f(timeUniformLocation, elapsedSec);
      gl.uniform3f(
        colorBottomUniformLocation,
        colorBottom[0],
        colorBottom[1],
        colorBottom[2],
      );
      gl.uniform3f(
        colorMidUniformLocation,
        colorMid[0],
        colorMid[1],
        colorMid[2],
      );
      gl.uniform3f(
        colorTopUniformLocation,
        colorTop[0],
        colorTop[1],
        colorTop[2],
      );
      gl.uniform1f(speedUniformLocation, settings.speed);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // site: the first drawn frame fades the clouds in over the gradient, instead of popping in
      if (canvas.style.opacity !== "1") canvas.style.opacity = "1";

      if (running) animationFrameId = requestAnimationFrame(render);
    };

    // Paints one frame at the paused time. Used while the loop is not running: after a resize, and
    // for the single still frame under reduced motion.
    redrawStill = () => {
      if (running) return;
      cancelAnimationFrame(animationFrameId);
      animationFrameId = requestAnimationFrame(() => render(pausedAt));
    };

    // Starts or stops the loop when one of its three conditions changes. Called by the
    // IntersectionObserver (on/off screen), by `visibilitychange` (tab hidden/shown), and once below.
    const update = () => {
      const shouldRun = !reduced && onScreen && document.visibilityState === "visible";
      if (shouldRun === running) return;
      running = shouldRun;
      const now = performance.now();
      cancelAnimationFrame(animationFrameId);
      if (running) {
        start += now - pausedAt;
        animationFrameId = requestAnimationFrame(render);
      } else {
        pausedAt = now;
      }
    };

    // IntersectionObserver calls back when the host scrolls into or out of view. `([entry])` unpacks
    // the first item of the array it passes.
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      update();
    });
    visibilityObserver.observe(host);
    document.addEventListener("visibilitychange", update);

    redrawStill();
    update();

    // The cleanup: stop the loop, drop the observers and listener, free the GPU objects.
    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      document.removeEventListener("visibilitychange", update);
      gl.deleteBuffer(screenQuadVertexBuffer);
      gl.deleteProgram(glProgram);
      gl.deleteShader(vertexShaderObject);
      gl.deleteShader(fragmentShaderObject);
    };
  }, [settings, reduced]);

  return (
    <div
      ref={hostRef}
      className={cn(
        "relative flex w-full items-center justify-center overflow-hidden bg-black",
        className,
      )}
      style={{
        height,
        containerType: "size",
        // site: the fallback sky where WebGL is missing (and before the first frame)
        background: `linear-gradient(180deg, ${colorTop} 0%, ${colorMid} 45%, ${colorBottom} 100%)`,
        ...style,
      }}
      {...props}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
        style={{ width: "100%", height: "100%", display: "block", opacity: 0, transition: reduced ? "none" : "opacity 1.4s ease-out" }}
      />
      {children}
    </div>
  );
};

export default Cloudscape;
