// Shared between the server layout (inline <head> script) and the client prefs store.
export const THEME_KEY = "thedavid-theme";

/** Runs before first paint: stored theme, else the OS preference (see Next docs: preventing flash before hydration). */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;
