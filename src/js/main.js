import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const MARKERS = false; // mets false pour cacher les repères

// ───────── 1. Fichiers et bouton ─────────
const modelUrl = new URL("../assets/nintendo_ds_lite.glb", import.meta.url);
const imageUrl = new URL("../assets/globi.jpg", import.meta.url);
const bouton = document.querySelector(".decouverte");

// ───────── 2. Scène, caméra, rendu ─────────
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  45,
  innerWidth / innerHeight,
  0.1,
  1000,
);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 2));
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(3, 5, 4);
scene.add(sun);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

// ───────── 3. Bouton : quitter le mode exploration ─────────
let camDepart, cibleDepart; // remplis après le chargement du modèle

bouton.addEventListener("click", () => {
  if (!camDepart) return;

  controls.enabled = false;
  renderer.domElement.style.pointerEvents = "none";

  // la caméra revient à sa position de départ, puis la page descend
  gsap.to(camera.position, { ...camDepart, duration: 1, ease: "power2.inOut" });
  gsap.to(controls.target, {
    ...cibleDepart,
    duration: 1,
    ease: "power2.inOut",
  });
  gsap.delayedCall(1, () => {
    window.scrollTo({ top: innerHeight, behavior: "smooth" });
  });
});

// ───────── 4. Outil : une timeline liée à une section ─────────
function etape(trigger, start, end) {
  return gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: { trigger, start, end, scrub: true, markers: MARKERS },
  });
}

// ───────── 5. Chargement du modèle ─────────
new GLTFLoader().load(
  modelUrl.href,
  (gltf) => {
    const modele = gltf.scene;
    const haut = modele.getObjectByName("Clamshell"); // écran du haut
    scene.add(modele);
    haut.rotation.x = -Math.PI / 3; // DS ouverte au départ

    // image sur l'écran
    const ecran = modele.getObjectByName("ecran");
    if (ecran) {
      const texture = new THREE.TextureLoader().load(imageUrl.href);
      texture.flipY = false;
      texture.colorSpace = THREE.SRGBColorSpace;
      ecran.material = ecran.material.clone();
      Object.assign(ecran.material, {
        color: new THREE.Color(0xffffff),
        map: texture,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: texture,
        needsUpdate: true,
      });
    }

    // cadrage de la caméra sur le modèle
    const box = new THREE.Box3().setFromObject(modele);
    const centre = box.getCenter(new THREE.Vector3());
    const taille = box.getSize(new THREE.Vector3()).length();
    controls.target.copy(centre);
    camera.position.copy(centre).add(new THREE.Vector3(0, taille, taille));
    camera.near = taille / 100;
    camera.far = taille * 100;
    camera.updateProjectionMatrix();

    camDepart = camera.position.clone();
    cibleDepart = controls.target.clone();

    // ───────── Animations (une étape par section) ─────────

    // La DS glisse pendant tout #suite
    gsap.fromTo(
      modele.position,
      { x: 1, y: 0, z: 0 },
      {
        x: 160,
        ease: "none",
        scrollTrigger: {
          trigger: "#suite",
          start: "top bottom",
          end: "top top",
          scrub: true,
        },
      },
    );

    // Fin de l'intro : l'écran se rabat
    etape("#hero", "bottom bottom", "bottom top").to(
      haut.rotation,
      { x: 1.6 },
      0,
    );

    // Section 2 : la DS se décale et s'incline
    etape("#section2", "top center", "center center")
      .to(modele.position, { x: -100 }, 0)
      .to(modele.rotation, { x: 0.5 }, 0);

    // Section 4 : demi-tour
    etape("#section4", "top bottom", "top center").to(
      modele.rotation,
      { y: Math.PI },
      0,
    );

    // Section 5 : l'écran se rouvre
    etape("#section5", "top bottom", "top center").to(
      haut.rotation,
      { x: 0 },
      0,
    );
  },
  undefined,
  (erreur) => console.error("Erreur de chargement :", erreur),
);

// ───────── 6. Boucle d'affichage et redimensionnement ─────────
renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
});

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
