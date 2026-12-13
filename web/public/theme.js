(function () {
  let theme;
  try {
    theme = localStorage.getItem("theme");
  } catch {
    theme = null;
  }
  if (theme !== "light" && theme !== "dark") {
    theme = "dark";
  }
  document.documentElement.dataset.theme = theme;
})();
