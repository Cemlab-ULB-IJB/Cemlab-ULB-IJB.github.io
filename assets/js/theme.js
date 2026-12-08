(function() {
  var STORAGE_KEY = "cemlab-theme";
  var systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
  var lightEl = document.getElementById("theme-stylesheet-light");
  var darkEl = document.getElementById("theme-stylesheet-dark");
  var toggleBtn = document.querySelector(".theme-toggle");

  var localStorageAvailable = (function() {
    try {
      var x = "__ls_test__";
      localStorage.setItem(x, x);
      localStorage.removeItem(x);
      return true;
    } catch (e) {
      return false;
    }
  })();

  function readPreference() {
    if (!localStorageAvailable) return "system";
    try {
      return localStorage.getItem(STORAGE_KEY) || "system";
    } catch (e) {
      return "system";
    }
  }

  function writePreference(value) {
    if (!localStorageAvailable) return;
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch (e) {
      // ignore quota/private-mode errors
    }
  }

  function setTheme(theme) {
    if (!lightEl || !darkEl) return;

    if (theme === "dark") {
      lightEl.disabled = true;
      darkEl.disabled = false;
      document.documentElement.dataset.theme = "dark";
    } else {
      lightEl.disabled = false;
      darkEl.disabled = true;
      document.documentElement.dataset.theme = "light";
    }
    writePreference(theme);
    updateToggleAria();
  }

  function resolveTheme(preference) {
    if (preference === "system") {
      return systemTheme.matches ? "dark" : "light";
    }
    return preference;
  }

  function currentPreference() {
    return readPreference();
  }

  function updateToggleAria() {
    if (!toggleBtn) return;
    var preference = currentPreference();
    var resolved = resolveTheme(preference);
    var pressed = resolved === "dark";
    toggleBtn.setAttribute("aria-pressed", pressed);
    toggleBtn.setAttribute(
      "aria-label",
      "Appearance: " + preference + ". Change appearance."
    );
    toggleBtn.setAttribute("data-theme", resolved);
  }

  function onToggleClick() {
    var current = currentPreference();
    var resolved = resolveTheme(current);
    var next = resolved === "light" ? "dark" : "light";
    setTheme(next);
  }

  // Initialize on load
  var preference = currentPreference();
  var theme = resolveTheme(preference);
  setTheme(theme);

  // Respond to system preference changes when in system mode
  systemTheme.addEventListener("change", function() {
    var currentPref = currentPreference();
    if (currentPref === "system") {
      setTheme(resolveTheme(currentPref));
    }
  });

  // Toggle button click handler
  if (toggleBtn) {
    toggleBtn.addEventListener("click", onToggleClick);
    updateToggleAria();
  }

  // Expose API
  window.cemlabTheme = {
    getPreference: currentPreference,
    setPreference: function(pref) {
      writePreference(pref);
      setTheme(resolveTheme(pref));
    },
    toggle: onToggleClick
  };
})();
