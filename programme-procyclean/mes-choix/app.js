// Une page ancienne mise en cache doit charger le nouveau balisage avant le moteur.
if (document.querySelector("#content, #round-panel")) {
  import("./collaborative.js");
} else {
  const destination = new URL(location.href);
  destination.searchParams.set("version", "2");
  location.replace(destination.href);
}
