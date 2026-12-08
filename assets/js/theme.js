(function() {
  var STORAGE_KEY = "cemlab-theme";
  var PREFERENCES = ["system", "light", "dark"];
  var systemTheme = window.matchMedia("(prefers-color-scheme: dark)");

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

  function resolveTheme(preference) {
    return preference === "system"
      ? (systemTheme.matches ? "dark" : "light")
      : preference;
  }

  function applyTheme(preference) {
    var theme = resolveTheme(preference);

    var lightEl = document.getElementById("theme-stylesheet-light");
    var darkEl = document.getElementById("theme-stylesheet-dark");
    if (lightEl) lightEl.disabled = theme === "dark";
    if (darkEl) darkEl.disabled = theme === "light";

    document.documentElement.dataset.theme = theme;
    writePreference(preference);
    updateControls(preference);
    switchBrandingAssets(theme);
  }

  function switchBrandingAssets(theme) {
    var imageDir = "/assets/images/" + theme + "/";

    var logoImg = document.querySelector(".site-logo img");
    if (logoImg) {
      var src = logoImg.getAttribute("src");
      if (src) {
        logoImg.setAttribute("src", src.replace(/\/images\/(light|dark)\//, imageDir));
      }
    }

    var heroEl = document.querySelector(".page__hero--overlay");
    if (heroEl) {
      var currentBg = heroEl.style.backgroundImage;
      if (currentBg && currentBg.includes("/images/light/")) {
        heroEl.style.backgroundImage = currentBg.replace(
          /\/images\/light\//g,
          imageDir
        );
      } else if (heroEl.dataset.heroSrc) {
        heroEl.style.backgroundImage =
          "linear-gradient(rgba(0, 0, 0, 0.2), rgba(0, 0, 0, 0.2)), url('" +
          imageDir +
          heroEl.dataset.heroSrc +
          "')";
      }
    }
  }

  function cyclePreference(current) {
    return PREFERENCES[
      (PREFERENCES.indexOf(current) + 1) % PREFERENCES.length
    ];
  }

  function updateControls(preference) {
    var buttons = document.querySelectorAll(".appearance-switch [data-preference]");
    buttons.forEach(function(button) {
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.preference === preference)
      );
    });
  }

  function setPreference(preference) {
    applyTheme(preference);
  }

  function init() {
    var preference = readPreference();
    var theme = resolveTheme(preference);
    document.documentElement.dataset.theme = theme;

    var lightEl = document.getElementById("theme-stylesheet-light");
    var darkEl = document.getElementById("theme-stylesheet-dark");
    if (lightEl) lightEl.disabled = theme === "dark";
    if (darkEl) darkEl.disabled = theme === "light";

    writePreference(preference);
    updateControls(preference);
    switchBrandingAssets(theme);

    // Appearance switch button handlers (DOM-dependent)
    var buttons = document.querySelectorAll(".appearance-switch [data-preference]");
    buttons.forEach(function(button) {
      button.addEventListener("click", function() {
        setPreference(button.dataset.preference);
      });
    });
  }

  // Initialize once DOM is ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  // Respond to system preference changes when in system mode
  systemTheme.addEventListener("change", function() {
    var currentPref = readPreference();
    if (currentPref === "system") {
      var theme = resolveTheme("system");
      document.documentElement.dataset.theme = theme;
      var lightEl = document.getElementById("theme-stylesheet-light");
      var darkEl = document.getElementById("theme-stylesheet-dark");
      if (lightEl) lightEl.disabled = theme === "dark";
      if (darkEl) darkEl.disabled = theme === "light";
      switchBrandingAssets(theme);
      updateControls("system");
    }
  });

  // Expose API
  window.cemlabTheme = {
    getPreference: readPreference,
    setPreference: setPreference,
    cycle: function() {
      var current = readPreference();
      setPreference(cyclePreference(current));
    },
  };
})();
