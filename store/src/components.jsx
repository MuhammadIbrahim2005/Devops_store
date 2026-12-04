import { useState } from "react";
import { stars5, price, submitReview } from "./api.js";

export const Stars = ({ value = 0 }) => (
  <span className="stars" role="img" aria-label={`${value} out of 5`}>
    {[1, 2, 3, 4, 5].map((i) => <i key={i} className={value >= i - 0.25 ? "on" : ""}>★</i>)}
  </span>
);

export const Status = ({ s, children }) =>
  s.loading ? <p className="note">Loading…</p>
  : s.error ? <p className="note err">Couldn’t reach the store: {s.error.message}</p>
  : children;

export function ProductCard({ p }) {
  return (
    <a className="card" href={`#/product/${p.url_key}`}>
      <img src={p.small_image?.url} alt={p.small_image?.label || p.name} loading="lazy" />
      <h3>{p.name}</h3>
      <div className="row"><Stars value={stars5(p.rating_summary)} /><span>({p.review_count})</span></div>
      <strong>{price(p)}</strong>
    </a>
  );
}

export function Slider({ images, alt }) {
  const [i, setI] = useState(0);
  const n = images.length;
  if (!n) return <div className="slider empty">No images yet</div>;
  const go = (d) => setI((x) => (x + d + n) % n);
  return (
    <div className="slider" onKeyDown={(e) => e.key === "ArrowRight" ? go(1) : e.key === "ArrowLeft" && go(-1)} tabIndex={0}>
      <div className="stage">
        <div className="track" style={{ transform: `translateX(-${i * 100}%)` }}>
          {images.map((m, k) => <img key={k} src={m.url} alt={m.label || `${alt} ${k + 1}`} />)}
        </div>
        {n > 1 && <>
          <button className="nav l" onClick={() => go(-1)} aria-label="Previous image">‹</button>
          <button className="nav r" onClick={() => go(1)} aria-label="Next image">›</button>
        </>}
      </div>
      <div className="thumbs">
        {images.map((m, k) => (
          <button key={k} className={k === i ? "on" : ""} onClick={() => setI(k)} aria-label={`Image ${k + 1}`}>
            <img src={m.url} alt="" />
          </button>
        ))}
      </div>
    </div>
  );
}

export const ReviewCard = ({ r }) => (
  <article className="review">
    <Stars value={r.average_rating / 20} />
    <h4>{r.summary}</h4>
    <p>{r.text}</p>
    <footer>{r.nickname}{r.product ? ` on ${r.product}` : ""}</footer>
  </article>
);

export function ReviewForm({ sku, onDone }) {
  const [f, setF] = useState({ nickname: "", summary: "", text: "", stars: 5 });
  const [st, setSt] = useState({ busy: false, msg: "", err: false });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const send = async (e) => {
    e.preventDefault();
    setSt({ busy: true, msg: "", err: false });
    try {
      await submitReview({ sku, ...f, stars: Number(f.stars) });
      setSt({ busy: false, msg: "Thanks! Your review will appear once it’s approved.", err: false });
      setF({ nickname: "", summary: "", text: "", stars: 5 });
      onDone?.();
    } catch (er) { setSt({ busy: false, msg: er.message, err: true }); }
  };
  return (
    <div className="rform">
      <h3>Write a review</h3>
      <label>Rating
        <select value={f.stars} onChange={set("stars")}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} stars</option>)}</select>
      </label>
      <label>Name<input required value={f.nickname} onChange={set("nickname")} /></label>
      <label>Headline<input required value={f.summary} onChange={set("summary")} /></label>
      <label>Review<textarea required rows={4} value={f.text} onChange={set("text")} /></label>
      <button className="btn dark" onClick={send} disabled={st.busy}>{st.busy ? "Sending…" : "Post review"}</button>
      {st.msg && <p className={st.err ? "note err" : "note"}>{st.msg}</p>}
    </div>
  );
}
