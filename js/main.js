import * as dom from './dom.js';
import { state, GENERATION_PRICE_USD, VIDEO_DURATION_MS } from './state.js';
// Importamos todas las funciones del motor 3D
import { initThree, updatePhoto, updateBaseText, updateBaseModel, updateRibbonModel, shake3DSnow, getRendererCanvas, clearFrost3D, addFrost3D, assembleGlobe } from './three-scene.js';
import { iniciarProcesoVideo } from './payment.js';

/* ==========================================================================
   CONSOLA DE DIAGNÓSTICO EN PANTALLA
   ========================================================================== */
function crearConsolaDiagnostico() {
  const consola = document.createElement('div');
  consola.id = 'consola-diagnostico';
  consola.style.cssText = `
    position: fixed;
    top: 10px;
    left: 10px;
    right: 10px;
    background: rgba(0, 0, 0, 0.9);
    color: #00ff00;
    font-family: monospace;
    font-size: 12px;
    padding: 10px;
    border-radius: 8px;
    z-index: 9999;
    max-height: 200px;
    overflow-y: auto;
    border: 2px solid #00ff00;
  `;
  document.body.appendChild(consola);
  return consola;
}

function logDiagnostico(mensaje, tipo = 'info') {
  const consola = document.getElementById('consola-diagnostico');
  if (!consola) return;
  
  const color = tipo === 'error' ? '#ff4444' : tipo === 'warning' ? '#ffaa00' : '#00ff00';
  const linea = document.createElement('div');
  linea.style.color = color;
  linea.style.marginBottom = '4px';
  linea.textContent = `[${tipo.toUpperCase()}] ${mensaje}`;
  consola.appendChild(linea);
  consola.scrollTop = consola.scrollHeight;
}

// Crear la consola al cargar
const consolaDiag = crearConsolaDiagnostico();
logDiagnostico('Consola de diagnóstico iniciada', 'info');

// Verificar si los módulos de Three.js se cargaron
try {
  logDiagnostico('Verificando módulos de Three.js...', 'info');
  
  // Intentar importar Three.js
  import('three').then(() => {
    logDiagnostico('✓ three.module.js cargado correctamente', 'info');
  }).catch((error) => {
    logDiagnostico(`✗ Error al cargar three.module.js: ${error.message}`, 'error');
  });
  
  // Verificar OrbitControls
  import('three/addons/controls/OrbitControls.js').then(() => {
    logDiagnostico('✓ OrbitControls.js cargado correctamente', 'info');
  }).catch((error) => {
    logDiagnostico(`✗ Error al cargar OrbitControls.js: ${error.message}`, 'error');
  });
  
  // Verificar RoomEnvironment
  import('three/addons/environments/RoomEnvironment.js').then(() => {
    logDiagnostico('✓ RoomEnvironment.js cargado correctamente', 'info');
  }).catch((error) => {
    logDiagnostico(`✗ Error al cargar RoomEnvironment.js: ${error.message}`, 'error');
  });
  
} catch (error) {
  logDiagnostico(`✗ Error general: ${error.message}`, 'error');
}

// Verificar si el contenedor del canvas existe
if (document.getElementById('canvas-container')) {
  logDiagnostico('✓ Contenedor canvas-container encontrado', 'info');
} else {
  logDiagnostico('✗ Contenedor canvas-container NO encontrado', 'error');
}

// Verificar si los archivos existen haciendo peticiones
async function verificarArchivosLocales() {
  const archivos = [
    './three.module.js',
    './OrbitControls.js',
    './RoomEnvironment.js'
  ];
  
  for (const archivo of archivos) {
    try {
      const respuesta = await fetch(archivo, { method: 'HEAD' });
      if (respuesta.ok) {
        logDiagnostico(`✓ ${archivo} existe en el servidor`, 'info');
      } else {
        logDiagnostico(`✗ ${archivo} NO encontrado (status: ${respuesta.status})`, 'error');
      }
    } catch (error) {
      logDiagnostico(`✗ Error al verificar ${archivo}: ${error.message}`, 'error');
    }
  }
}

verificarArchivosLocales();

/* ==========================================================================
   1. INICIALIZACIÓN DEL MOTOR 3D
   ========================================================================== */
try {
  logDiagnostico('Iniciando motor 3D...', 'info');
  initThree();
  logDiagnostico('✓ Motor 3D iniciado sin errores', 'info');
} catch (error) {
  logDiagnostico(`✗ Error al iniciar motor 3D: ${error.message}`, 'error');
}

/* ==========================================================================
   2. EVENTOS DE LA INTERFAZ (FOTO Y TEXTO)
   ========================================================================== */
// Cargar foto
dom.photoInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (event) => {
    const img = new Image();
    img.onload = () => {
      state.userImage = img;
      updatePhoto(img); // Manda la foto a Three.js
      
      shake3DSnow();    // Agita la nieve al poner la foto
      dom.setStatus("Foto cargada. Personaliza y pulsa 'Armar Esfera'.");
      logDiagnostico('✓ Foto cargada y enviada a Three.js', 'info');
    };
    img.src = event.target.result;
  };
  reader.readAsDataURL(file);
});

// Actualizar texto de la base en tiempo real
dom.dedicationInput.addEventListener("input", (e) => {
  const text = e.target.value.trim() || "Feliz Navidad";
  state.lastText = text; 
  // Usamos el color de la cinta actual (o 'gold' por defecto)
  const currentRibbon = state.currentRibbon || 'gold';
  updateBaseText(text, currentRibbon); 
});

/* ==========================================================================
   3. PERSONALIZACIÓN: CINTAS Y SOPORTES (CARRUSELES)
   ========================================================================== */
// Selección de Cinta
dom.ribbonChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    dom.ribbonChips.forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    state.currentRibbon = chip.dataset.ribbon;
    updateRibbonModel(chip.dataset.ribbon); 
    dom.setStatus(`Cinta cambiada a ${chip.textContent.toLowerCase()}.`);
  });
});

// Selección de Soporte
dom.baseChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    dom.baseChips.forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    state.currentBase = chip.dataset.base;
    updateBaseModel(chip.dataset.base); 
    dom.setStatus(`Soporte cambiado a ${chip.textContent.toLowerCase()}.`);
  });
});

/* ==========================================================================
   4. ACCIONES 3D (AGITAR, LIMPIAR ESCARCHA Y SENSOR)
   ========================================================================== */
// Botón Agitar: Mueve la nieve y vuelve a empañar el cristal
dom.shakeBtn.addEventListener("click", () => {
  shake3DSnow();
  addFrost3D(); 
  dom.setStatus("¡Nieve agitada! La escarcha ha vuelto.");
});

// Botón Limpiar Escarcha: Hace la animación de transparencia automática
dom.frostBtn.addEventListener("click", () => {
  clearFrost3D();
  dom.setStatus("Limpiando la escarcha... ¡Mira cómo se revela la foto!");
});

// Sensor de movimiento (Agitar el dispositivo físico)
let lastAccel = { x: 0, y: 0, z: 0 };
window.addEventListener("devicemotion", (e) => {
  const acc = e.accelerationIncludingGravity;
  if (!acc) return;
  const delta = Math.abs(acc.x - lastAccel.x) + Math.abs(acc.y - lastAccel.y) + Math.abs(acc.z - lastAccel.z);
  if (delta > 28) {
    shake3DSnow();
    addFrost3D(); 
    dom.setStatus("¡Agitado por movimiento!");
  }
  lastAccel = { x: acc.x, y: acc.y, z: acc.z };
});

/* ==========================================================================
   5. BOTÓN ENSAMBLAR ESFERA (Magia Final y Desbloqueo)
   ========================================================================== */
if (dom.assembleBtn) {
  dom.assembleBtn.addEventListener("click", () => {
    assembleGlobe(); // Llama a la animación y DESBLOQUEA la rotación en Three.js
    dom.setStatus("¡Esfera ensamblada! Ahora puedes girarla con el dedo.");
    
    // Ocultamos el botón de armar
    dom.assembleBtn.style.display = 'none';
    
    // Ocultamos los carruseles completos y sus etiquetas
    document.querySelectorAll('.carousel-container').forEach(el => el.style.display = 'none');
    document.querySelectorAll('.selector-label').forEach(el => el.style.display = 'none');
    
    // Desenfocamos el input para que se vea mejor la esfera
    dom.dedicationInput.blur();
  });
}

/* ==========================================================================
   6. COMPARTIR IMAGEN (CAPTURA 3D)
   ========================================================================== */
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

/* ==========================================================================
   7. GRABACIÓN DE VIDEO Y PAGOS
   ========================================================================== */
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
  dom.setStatus("Grabando clip 3D...");
  
  shake3DSnow(); 

  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) chunks.push(event.data);
  };

  recorder.onstop = () => {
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
    dom.setStatus(`¡Video 3D descargado con éxito!`);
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
