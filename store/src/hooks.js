import { useEffect, useState } from "react";
export function useAsync(fn, deps = []) {
  const [s, set] = useState({ data: null, error: null, loading: true });
  useEffect(() => {
    let live = true;
    set((x) => ({ ...x, loading: true, error: null }));
    fn().then((data) => live && set({ data, error: null, loading: false }))
        .catch((error) => live && set({ data: null, error, loading: false }));
    return () => { live = false; };
  }, deps); // eslint-disable-line
  return s;
}
export function useHashRoute() {
  const [h, setH] = useState(location.hash || "#/");
  useEffect(() => {
    const f = () => { setH(location.hash || "#/"); window.scrollTo(0, 0); };
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  return h.replace(/^#/, "").split("/").filter(Boolean);
}
