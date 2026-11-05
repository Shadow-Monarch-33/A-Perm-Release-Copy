import { useEffect, useState } from "react";
type Theme = "light" | "dark";
function preferred(): Theme {
  try {
    const saved = localStorage.getItem("cubelab-theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    /* Private storage can be unavailable. */
  }
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
export function useTheme() {
  const [theme, setTheme] = useState(preferred);
  const [error, setError] = useState("");
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", theme === "dark" ? "#171c1c" : "#f2f5f4");
  }, [theme]);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const update = () => {
      try {
        if (!localStorage.getItem("cubelab-theme"))
          setTheme(media.matches ? "dark" : "light");
      } catch {
        setTheme(media.matches ? "dark" : "light");
      }
    };
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  function toggle() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    try {
      localStorage.setItem("cubelab-theme", next);
      setError("");
    } catch {
      setError(
        "Theme changed for this visit. Your browser could not save the preference.",
      );
    }
  }
  return { theme, toggle, error };
}
