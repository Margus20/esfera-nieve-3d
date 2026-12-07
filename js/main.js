import * as dom from './dom.js';
import { state, GENERATION_PRICE_USD, VIDEO_DURATION_MS } from './state.js';
import { initThree, updatePhoto, updateBaseText, updateBaseModel, updateRibbonModel, shake3DSnow, getRendererCanvas, clearFrost3D, addFrost3D, assembleGlobe } from './three-scene.js';
import { iniciarProcesoVideo } from './payment.js';

initThree();

dom.photoInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (event) => {
    const img = new Image();
    img.onload = () => {
      state.userImage = img;
      updatePhoto(img);
      shake3DSnow();
      dom.setStatus("Foto cargada. Personaliza y pulsa 'Armar Esfera'.");
    };
    img.src = event.target.result;
  };
  reader.readAsDataURL(file);
});

dom.dedicationInput.addEventListener("input", (e) => {
  const text = e.target.value.trim() || "Feliz Navidad";
  state.lastText = text;
  const currentRibbon = state.currentRibbon || 'gold';
  updateBaseText(text, currentRibbon);
});

dom.ribbonChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    dom.ribbonChips.forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    state.currentRibbon = chip.dataset.ribbon;
    updateRibbonModel(chip.dataset.ribbon);
    dom.setStatus(`Cinta cambiada a ${chip.textContent.toLowerCase()}.`);
  });
});

dom.baseChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    dom.baseChips.forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    state.currentBase = chip.dataset.base;
    updateBaseModel(chip.dataset.base);
    dom.setStatus(`Soporte cambiado a ${chip.textContent.toLowerCase()}.`);
  });
});

dom.shakeBtn.addEventListener("click", () => {
  shake3DSnow();
  addFrost3D();
  dom.setStatus("¡Nieve agitada! La escarcha ha vuelto.");
});

dom.frostBtn.addEventListener("click", () => {
  clearFrost3D();
  dom.setStatus("Limpiando la escarcha... ¡Mira cómo se revela la foto!");
});

// Botón empañar de nuevo (nuevo)
let refrostBtn = document.getElementById('refrostBtn');
if (!refrostBtn) {
  refrostBtn = document.createElement('button');
  refrostBtn.id = 'refrostBtn';
  refrostBtn.className = 'btn btn-frost';
  refrostBtn.textContent = 'Empañar de nuevo';
  refrostBtn.style.cssText = 'background: linear-gradient(145deg, #94a3b8, #64748b); color: white;';
  const actionGrid = document.querySelector('.action-grid');
  if (actionGrid) {
    actionGrid.appendChild(refrostBtn);
  }
}
refrostBtn.addEventListener("click", () => {
  addFrost3D();
  dom.setStatus("Esfera empañada nuevamente. Desliza el dedo para limpiar.");
});

let lastAccel = { x: 0, y: 0, z: 0 };
let lastShakeTime = 0;
window.addEventListener("devicemotion", (e) => {
  const acc = e.accelerationIncludingGravity;
  if (!acc) return;
  const delta = Math.abs(acc.x - lastAccel.x) + Math.abs(acc.y - lastAccel.y) + Math.abs(acc.z - lastAccel.z);
  const now = Date.now();
  if (delta > 28 && now - lastShakeTime > 1000) {
    shake3DSnow();
    addFrost3D();
    dom.setStatus("¡Agitado por movimiento!");
    lastShakeTime = now;
  }
  lastAccel = { x: acc.x, y: acc.y, z: acc.z };
});

if (dom.assembleBtn) {
  dom.assembleBtn.addEventListener("click", () => {
    assembleGlobe();
    dom.setStatus("¡Esfera ensamblada! Ahora puedes girarla con el dedo.");
    dom.assembleBtn.style.display = 'none';
    document.querySelectorAll('.carousel-container').forEach(el => el.style.display = 'none');
    document.querySelectorAll('.selector-label').forEach(el => el.style.display = 'none');
    dom.dedicationInput.blur();
  });
}

dom.shareBtn.addEventListener("click", async () => {
  try {
    const canvas3D = getRendererCanvas();
    const blob = await new Promise((resolve) => canvas3D.toBlob(resolve, "image/png"));
    if (!blob) return dom.setStatus("No se pudo generar la vista previa.");

    const file = new File([blob], "esfera-navidad-3d.png", { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: "Mi Esfera de Nieve 3D",
        text: dom.dedicationInput.value.trim() || "¡Feliz Navidad!",
        files: [file]
      });
      dom.setStatus("Compartido correctamente.");
    } else {
      const link = document.createElement("a");
      link.download = "esfera-navidad-3d.png";
      link.href = canvas3D.toDataURL("image/png");
      link.click();
      dom.setStatus("Compartir directo no disponible; imagen descargada.");
    }
  } catch (err) {
    dom.setStatus("Envío cancelado.");
  }
});

function getSupportedMimeType() {
  if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) return "";
  const candidates = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || "";
}

async function recordAndDownloadVideo(durationMs = VIDEO_DURATION_MS) {
  const canvas3D = getRendererCanvas();
  if (!canvas3D.captureStream || typeof MediaRecorder === "undefined") {
    return dom.setStatus("Tu navegador no soporta grabación de video 3D.");
  }

  const mimeType = getSupportedMimeType();
  const stream = canvas3D.captureStream(30);
  const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  const chunks = [];

  state.isRecording = true;
  dom.videoBtn.disabled = true;
  dom.setStatus("Grabando video de 5 segundos...");
  shake3DSnow();

  // Configurar rotación automática de la cámara
  const camera = window.__threeCamera;
  const controls = window.__threeControls;
  let rotationAngle = 0;
  const rotationSpeed = (Math.PI * 2) / (durationMs / 1000); // 360 grados en durationMs segundos
  let animationId = null;

  if (camera && controls) {
    // Desactivar controles durante la grabación
    controls.enabled = false;
    const startPos = camera.position.clone();
    const radius = Math.sqrt(startPos.x ** 2 + startPos.z ** 2);
    const startAngle = Math.atan2(startPos.x, startPos.z);
    const startTime = Date.now();

    function rotateCamera() {
      const elapsed = Date.now() - startTime;
      const progress = elapsed / durationMs;
      const angle = startAngle + progress * Math.PI * 2;
      
      camera.position.x = Math.sin(angle) * radius;
      camera.position.z = Math.cos(angle) * radius;
      camera.lookAt(0, 0, 0);
      
      if (elapsed < durationMs) {
        animationId = requestAnimationFrame(rotateCamera);
      }
    }
    rotateCamera();
  }

  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) chunks.push(event.data);
  };

  recorder.onstop = () => {
    if (animationId) cancelAnimationFrame(animationId);
    if (controls) controls.enabled = true;
    
    const finalType = recorder.mimeType || mimeType || "video/webm";
    const extension = finalType.includes("mp4") ? "mp4" : "webm";
    const blob = new Blob(chunks, { type: finalType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `esfera-3d-navidad.${extension}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    state.isRecording = false;
    dom.videoBtn.disabled = false;
    dom.setStatus(`¡Video de 5 segundos descargado!`);
  };

  recorder.start();
  setTimeout(() => {
    if (recorder.state === "recording") recorder.stop();
  }, durationMs);
}

dom.videoBtn.addEventListener("click", () => {
  if (state.isRecording) return;
  iniciarProcesoVideo(recordAndDownloadVideo);
});
