export const themeKey = 'inventrix.theme';
export const darkQuery = '(prefers-color-scheme: dark)';

export function preference(value) {
  return value === 'dark' || value === 'light' ? value : 'system';
}

export function readPreference() {
  try {
    return preference(localStorage.getItem(themeKey));
  } catch {
    return 'system';
  }
}

export function applyTheme(value) {
  document.documentElement.dataset.theme = value === 'system'
    ? (window.matchMedia(darkQuery).matches ? 'dark' : 'light')
    : value;
}

// Static first-paint script. Only fixed constants are interpolated, never browser data.
export const themeScript = `(function(){
  var value;
  try { value = localStorage.getItem("${themeKey}"); } catch {}
  document.documentElement.dataset.theme = value === "light" || value === "dark"
    ? value : (matchMedia("${darkQuery}").matches ? "dark" : "light");
})();`;
