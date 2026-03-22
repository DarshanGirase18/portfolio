const hasGsap = typeof window.gsap !== "undefined";
const hasScrollTrigger = typeof window.ScrollTrigger !== "undefined";
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (hasGsap && hasScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
}

const cursorGlow = document.querySelector(".cursor-glow");
const particleCanvas = document.querySelector(".particle-canvas");
const heroVisual = document.querySelector(".hero-visual");
const threeContainer = document.getElementById("three-container");
const skillBars = document.querySelectorAll(".skill-bar span");

let scene;
let camera;
let renderer;
let sphere;
let glowMesh;
let starField;
let animationFrameId;
let mouseX = 0;
let mouseY = 0;
let targetX = 0;
let targetY = 0;
let pointerX = window.innerWidth * 0.5;
let pointerY = window.innerHeight * 0.5;

function enableStaticOrb() {
  if (!threeContainer) return;

  threeContainer.setAttribute("data-static-orb", "true");
}

function initThreeScene() {
  if (!threeContainer) return;
  if (typeof THREE === "undefined" || prefersReducedMotion) {
    enableStaticOrb();
    return;
  }

  scene = new THREE.Scene();

  const width = threeContainer.clientWidth;
  const height = threeContainer.clientHeight;

  camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);
  camera.position.z = 4.2;

  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  } catch (error) {
    enableStaticOrb();
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  threeContainer.appendChild(renderer.domElement);

  const ambientLight = new THREE.AmbientLight(0xffffff, 1.2);
  scene.add(ambientLight);

  const pointLightA = new THREE.PointLight(0x7ef9ff, 18, 20);
  pointLightA.position.set(2.8, 2.4, 4);
  scene.add(pointLightA);

  const pointLightB = new THREE.PointLight(0xff7ad9, 16, 20);
  pointLightB.position.set(-2.6, -2.2, 3.6);
  scene.add(pointLightB);

  const starGeometry = new THREE.BufferGeometry();
  const starCount = 900;
  const starPositions = new Float32Array(starCount * 3);

  for (let i = 0; i < starCount; i += 1) {
    starPositions[i * 3] = (Math.random() - 0.5) * 22;
    starPositions[i * 3 + 1] = (Math.random() - 0.5) * 18;
    starPositions[i * 3 + 2] = (Math.random() - 0.5) * 12 - 3;
  }

  starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));

  const starMaterial = new THREE.PointsMaterial({
    color: 0xbcefff,
    size: 0.03,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  starField = new THREE.Points(starGeometry, starMaterial);
  scene.add(starField);

  // A dense sphere helps the iridescent material feel smoother under light.
  const geometry = new THREE.SphereGeometry(1.18, 128, 128);
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.08,
    roughness: 0.08,
    transmission: 1,
    thickness: 1.1,
    transparent: true,
    opacity: 0.94,
    iridescence: 1,
    iridescenceIOR: 1.3,
    reflectivity: 1,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    sheen: 1,
    sheenColor: new THREE.Color(0x9a7bff)
  });

  sphere = new THREE.Mesh(geometry, material);
  scene.add(sphere);

  const glowGeometry = new THREE.SphereGeometry(1.42, 64, 64);
  const glowMaterial = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 }
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec2 vUv;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float time;
      varying vec3 vNormal;
      varying vec2 vUv;
      void main() {
        float fresnel = pow(1.0 - max(dot(vNormal, vec3(0.0, 0.0, 1.0)), 0.0), 2.5);
        vec3 colorA = vec3(0.49, 0.98, 1.0);
        vec3 colorB = vec3(1.0, 0.48, 0.85);
        vec3 colorC = vec3(0.59, 0.42, 1.0);
        float wave = 0.5 + 0.5 * sin(time * 1.2 + vUv.y * 9.0);
        vec3 color = mix(colorA, colorB, wave);
        color = mix(color, colorC, vUv.x);
        gl_FragColor = vec4(color, fresnel * 0.35);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  glowMesh = new THREE.Mesh(glowGeometry, glowMaterial);
  scene.add(glowMesh);

  animateOrb();
}

function animateOrb() {
  const renderFrame = () => {
    animationFrameId = requestAnimationFrame(renderFrame);

    targetX += (mouseX - targetX) * 0.05;
    targetY += (mouseY - targetY) * 0.05;

    if (sphere && glowMesh) {
      sphere.rotation.y += 0.004;
      sphere.rotation.x += 0.0025;
      sphere.position.x = targetX * 0.18;
      sphere.position.y = targetY * 0.16;
      glowMesh.rotation.y -= 0.0025;
      glowMesh.rotation.x += 0.0015;
      glowMesh.position.x = sphere.position.x * 0.8;
      glowMesh.position.y = sphere.position.y * 0.8;
      glowMesh.material.uniforms.time.value += 0.02;
    }

    if (starField) {
      starField.rotation.y += 0.0008;
      starField.rotation.x += 0.00035;
      starField.position.x = targetX * -0.12;
      starField.position.y = targetY * -0.1;
    }

    if (camera) {
      camera.position.x += ((targetX * 0.2) - camera.position.x) * 0.03;
      camera.position.y += ((targetY * 0.16) - camera.position.y) * 0.03;
      camera.lookAt(0, 0, 0);
    }

    if (renderer && scene && camera) {
      renderer.render(scene, camera);
    }
  };

  renderFrame();
}

function onPointerMove(event) {
  pointerX = event.clientX;
  pointerY = event.clientY;

  if (cursorGlow) {
    cursorGlow.style.opacity = "1";

    if (hasGsap) {
      gsap.to(cursorGlow, {
        x: event.clientX,
        y: event.clientY,
        duration: 0.3,
        ease: "power3.out"
      });
    } else {
      cursorGlow.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
    }
  }

  if (!heroVisual) return;

  const rect = heroVisual.getBoundingClientRect();
  mouseX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
  mouseY = ((event.clientY - rect.top) / rect.height - 0.5) * -2;
}

function onPointerLeave() {
  mouseX = 0;
  mouseY = 0;

  if (cursorGlow) {
    cursorGlow.style.opacity = "0";
  }
}

function handleResize() {
  if (!renderer || !camera || !threeContainer) return;

  const width = threeContainer.clientWidth;
  const height = threeContainer.clientHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}

function initAnimations() {
  skillBars.forEach((bar) => {
    if (prefersReducedMotion || !hasGsap) {
      bar.style.width = bar.dataset.width;
    }
  });

  if (!hasGsap || prefersReducedMotion) return;

  gsap.fromTo(
    ".reveal",
    { opacity: 0, y: 40 },
    {
      opacity: 1,
      y: 0,
      duration: 1.05,
      ease: "power3.out",
      stagger: 0.12
    }
  );

  gsap.utils.toArray(".fade-section").forEach((section) => {
    const animation = {
      opacity: 1,
      y: 0,
      duration: 0.9,
      ease: "power3.out"
    };

    if (hasScrollTrigger) {
      animation.scrollTrigger = {
        trigger: section,
        start: "top 82%"
      };
    }

    gsap.fromTo(section, { opacity: 0, y: 34 }, animation);
  });

  skillBars.forEach((bar) => {
    const animation = {
      width: bar.dataset.width,
      duration: 1.2,
      ease: "power2.out"
    };

    if (hasScrollTrigger) {
      animation.scrollTrigger = {
        trigger: bar,
        start: "top 88%"
      };
    }

    gsap.to(bar, animation);
  });

  gsap.to(".orb-shell", {
    y: 10,
    repeat: -1,
    yoyo: true,
    duration: 3.5,
    ease: "sine.inOut"
  });
}

function initParticles() {
  if (!particleCanvas) return;

  const context = particleCanvas.getContext("2d");
  if (!context) return;

  let width = particleCanvas.width = window.innerWidth;
  let height = particleCanvas.height = window.innerHeight;
  const particleCount = Math.min(170, Math.floor(width / 10));
  const particles = Array.from({ length: particleCount }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    radius: Math.random() * 2.4 + 0.5,
    speedX: (Math.random() - 0.5) * 0.55,
    speedY: (Math.random() - 0.5) * 0.55,
    depth: Math.random() * 0.8 + 0.4,
    alpha: Math.random() * 0.45 + 0.12,
    orbit: Math.random() * Math.PI * 2
  }));

  function drawParticles() {
    context.clearRect(0, 0, width, height);
    const normalizedX = pointerX / width - 0.5;
    const normalizedY = pointerY / height - 0.5;

    particles.forEach((particle, index) => {
      particle.orbit += 0.01 * particle.depth;
      const driftX = Math.cos(particle.orbit + index * 0.1) * 0.18 * particle.depth;
      const driftY = Math.sin(particle.orbit + index * 0.12) * 0.16 * particle.depth;
      const pointerForceX = normalizedX * 0.7 * particle.depth;
      const pointerForceY = normalizedY * 0.55 * particle.depth;

      particle.x += particle.speedX + driftX + pointerForceX;
      particle.y += particle.speedY + driftY + pointerForceY;

      if (particle.x > width + 30) particle.x = -30;
      if (particle.x < -30) particle.x = width + 30;
      if (particle.y > height + 30) particle.y = -30;
      if (particle.y < -30) particle.y = height + 30;

      const dx = pointerX - particle.x;
      const dy = pointerY - particle.y;
      const distance = Math.hypot(dx, dy);
      const influence = Math.max(0, 1 - distance / 180);

      if (influence > 0) {
        particle.x -= (dx / Math.max(distance, 1)) * influence * 1.6;
        particle.y -= (dy / Math.max(distance, 1)) * influence * 1.6;
      }

      context.beginPath();
      context.fillStyle = `rgba(160, 230, 255, ${particle.alpha + influence * 0.22})`;
      context.arc(particle.x, particle.y, particle.radius * (1 + influence * 0.5), 0, Math.PI * 2);
      context.fill();
    });

    for (let i = 0; i < particles.length; i += 1) {
      const particleA = particles[i];

      for (let j = i + 1; j < Math.min(i + 6, particles.length); j += 1) {
        const particleB = particles[j];
        const dx = particleA.x - particleB.x;
        const dy = particleA.y - particleB.y;
        const distance = Math.hypot(dx, dy);

        if (distance < 100) {
          context.beginPath();
          context.strokeStyle = `rgba(126, 249, 255, ${0.08 * (1 - distance / 100)})`;
          context.lineWidth = 0.6;
          context.moveTo(particleA.x, particleA.y);
          context.lineTo(particleB.x, particleB.y);
          context.stroke();
        }
      }
    });

    requestAnimationFrame(drawParticles);
  }

  window.addEventListener("resize", () => {
    width = particleCanvas.width = window.innerWidth;
    height = particleCanvas.height = window.innerHeight;
    pointerX = width * 0.5;
    pointerY = height * 0.5;
  });

  drawParticles();
}

function initTiltCards() {
  if (!hasGsap || prefersReducedMotion) return;

  document.querySelectorAll(".project-card, .skill-card, .education-card, .hero-panel").forEach((card) => {
    card.addEventListener("pointermove", (event) => {
      const rect = card.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const rotateY = ((x / rect.width) - 0.5) * 8;
      const rotateX = (0.5 - (y / rect.height)) * 8;

      gsap.to(card, {
        rotateX,
        rotateY,
        transformPerspective: 900,
        transformOrigin: "center",
        duration: 0.35,
        ease: "power2.out"
      });
    });

    card.addEventListener("pointerleave", () => {
      gsap.to(card, {
        rotateX: 0,
        rotateY: 0,
        duration: 0.45,
        ease: "power3.out"
      });
    });
  });
}

document.addEventListener("pointermove", onPointerMove);
document.addEventListener("pointerleave", onPointerLeave);
window.addEventListener("resize", handleResize);

initThreeScene();
initAnimations();
initParticles();
initTiltCards();

window.addEventListener("beforeunload", () => {
  if (animationFrameId) cancelAnimationFrame(animationFrameId);

  if (renderer) {
    renderer.dispose();
  }
});
