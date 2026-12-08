(function() {
  var STORAGE_KEY = "cemlab-theme";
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
    updateToggle(theme);
    switchBrandingAssets(theme);
  }

  function switchBrandingAssets(theme) {
    var imageDir = "/assets/images/" + theme + "/";

    var logoImg = document.querySelector(".site-logo img");
    if (logoImg) {
      var src = logoImg.getAttribute("src");
      if (src) {
        logoImg.setAttribute("src", src.replace(/\/assets\/images\/(light|dark)\//, imageDir));
      }
    }

    var heroEl = document.querySelector(".page__hero--overlay");
    if (heroEl) {
      var currentBg = heroEl.style.backgroundImage;
      if (currentBg && currentBg.includes("/assets/images/light/")) {
        heroEl.style.backgroundImage = currentBg.replace(
          /\/assets\/images\/light\//g,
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

    var heroImg = document.querySelector(".page__hero-image");
    if (heroImg) {
      var src = heroImg.getAttribute("src");
      if (src) {
        heroImg.setAttribute("src", src.replace(/\/assets\/images\/(light|dark)\//, imageDir));
      }
    }

    // Switch GitHub button logo
    var githubImg = document.querySelector(".github-button img");
    if (githubImg) {
      var src = githubImg.getAttribute("src");
      if (src) {
        githubImg.setAttribute("src", src.replace(/\/assets\/images\/(light|dark)\//, imageDir));
      }
    }
  }

  function updateToggle(theme) {
    var button = document.querySelector(".theme-toggle");
    if (!button) return;
    var icon = button.querySelector("i");
    if (!icon) return;

    if (theme === "dark") {
      icon.className = "fas fa-sun";
      button.setAttribute("aria-label", "Switch to light mode");
    } else {
      icon.className = "fas fa-moon";
      button.setAttribute("aria-label", "Switch to dark mode");
    }
  }

  function togglePreference() {
    var currentPref = readPreference();
    var currentTheme = resolveTheme(currentPref);
    var nextTheme = currentTheme === "dark" ? "light" : "dark";
    var nextPref = currentPref === "system" ? nextTheme : nextTheme;
    applyTheme(nextPref);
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
    var button = document.querySelector(".theme-toggle");
    if (button) {
      iconEl = button.querySelector("i");
      updateToggle(theme);
      button.addEventListener("click", togglePreference);
    }
    switchBrandingAssets(theme);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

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
      updateToggle(theme);
    }
  });

  window.cemlabTheme = {
    getPreference: readPreference,
    setPreference: applyTheme,
  };
})();