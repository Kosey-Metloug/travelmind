(function () {
  try {
    var stored = localStorage.getItem("travelmind-theme");
    var dark = stored
      ? stored === "dark"
      : window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
  } catch {
    /* storage may be unavailable; the app still sets the theme after mount */
  }
})();
