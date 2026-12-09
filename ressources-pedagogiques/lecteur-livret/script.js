import * as pdfjsLib from "https://cdn.jsdelivr.net/npm/pdfjs-dist@5.4.624/build/pdf.min.mjs";

pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@5.4.624/build/pdf.worker.min.mjs";
const PDF_URL = "../documents/Livret Santé Performance.pdf";
const $ = selector => document.querySelector(selector);
let pdf = null, totalPages = 0, currentPage = 1, zoom = 1, renderToken = 0;
let touchStartX = 0, touchStartY = 0;
const isSinglePage = () => matchMedia("(max-width: 760px)").matches;

function spreadStart(page) {
  if (isSinglePage() || page === 1 || page === totalPages) return page;
  return page - page % 2;
}

function spreadEnd(page) {
  return isSinglePage() || page === 1 || page === totalPages
    ? page : Math.min(page + 1, totalPages - 1);
}

async function renderCanvas(pageNumber, singlePage, renderZoom) {
  const page = await pdf.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  const availableWidth = singlePage
    ? Math.min(innerWidth - 44, 720) : Math.min((innerWidth - 100) / 2, 620);
  const viewport = page.getViewport({ scale: Math.max(.25, availableWidth / base.width) * renderZoom });
  const ratio = devicePixelRatio || 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(viewport.width * ratio);
  canvas.height = Math.floor(viewport.height * ratio);
  canvas.style.width = `${viewport.width}px`;
  canvas.style.height = `${viewport.height}px`;
  await page.render({
    canvasContext: canvas.getContext("2d"), viewport,
    transform: ratio === 1 ? null : [ratio, 0, 0, ratio, 0, 0]
  }).promise;
  return canvas;
}

async function renderBook() {
  if (!pdf) return;
  currentPage = spreadStart(Math.max(1, Math.min(Math.trunc(currentPage) || 1, totalPages)));
  const start = currentPage, end = spreadEnd(start), token = ++renderToken;
  const singlePage = isSinglePage();
  $("#book").setAttribute("aria-busy", "true");
  try {
    // Garder les pages visibles jusqu'à ce que la nouvelle vue soit entièrement prête.
    const canvases = await Promise.all([
      renderCanvas(start, singlePage, zoom),
      end > start ? renderCanvas(end, singlePage, zoom) : null
    ]);
    if (token !== renderToken) return;
    $("#page-left").replaceChildren(canvases[0]);
    $("#page-left").hidden = false;
    $("#page-right").hidden = !canvases[1];
    if (canvases[1]) $("#page-right").replaceChildren(canvases[1]);
    $("#loading").hidden = true;
    $("#error").hidden = true;
    $("#page-status").textContent = end === start ? `Page ${start}` : `Pages ${start}–${end}`;
    $("#page-input").value = start;
    $("#previous").disabled = start === 1;
    $("#next").disabled = end >= totalPages;
  } catch (error) {
    if (token === renderToken) showError(error);
  } finally {
    if (token === renderToken) $("#book").setAttribute("aria-busy", "false");
  }
}

function move(delta) {
  if (!pdf) return;
  const target = delta > 0 ? spreadEnd(currentPage) + 1 : currentPage - 1;
  if (target < 1 || target > totalPages) return;
  currentPage = target;
  renderBook();
}

function showError(error) {
  console.error(error);
  $("#loading").hidden = true;
  $("#error").hidden = false;
  $("#error").textContent = "Le livret n’a pas pu être affiché. Utilisez le bouton d’ouverture en plein écran.";
}

$("#previous").onclick = () => move(-1);
$("#next").onclick = () => move(1);
$("#zoom-in").onclick = () => { zoom = Math.min(1.5, zoom + .1); renderBook(); };
$("#zoom-out").onclick = () => { zoom = Math.max(.6, zoom - .1); renderBook(); };
$("#fullscreen").onclick = () => document.fullscreenElement
  ? document.exitFullscreen() : document.documentElement.requestFullscreen();
$("#page-input").onchange = event => { currentPage = Number(event.target.value) || 1; renderBook(); };
addEventListener("keydown", event => {
  if (event.target.matches("input, textarea, select") || event.target.isContentEditable) return;
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    move(event.key === "ArrowLeft" ? -1 : 1);
  }
});
$("#book").addEventListener("touchstart", event => {
  touchStartX = event.changedTouches[0].clientX;
  touchStartY = event.changedTouches[0].clientY;
}, { passive: true });
$("#book").addEventListener("touchend", event => {
  const dx = event.changedTouches[0].clientX - touchStartX;
  const dy = event.changedTouches[0].clientY - touchStartY;
  if (zoom <= 1 && Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? -1 : 1);
}, { passive: true });
let resizeTimer;
addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => renderBook(), 180);
});
try {
  pdf = await pdfjsLib.getDocument(PDF_URL).promise;
  totalPages = pdf.numPages;
  $("#page-total").textContent = `sur ${totalPages}`;
  $("#page-input").max = totalPages;
  await renderBook();
} catch (error) { showError(error); }
