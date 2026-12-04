import { useEffect, useRef, useState } from "react";
import { useAsync, useHashRoute } from "./hooks.js";
import { getCategories, getProducts, getProduct, getLatestReviews, price, stars5 } from "./api.js";
import { Status, ProductCard, Slider, Stars, ReviewCard, ReviewForm } from "./components.jsx";

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const PINK = ["#e87fc8", "#f2a6da", "#f8c9e8", "#d65bb4"];
const SOFT = ["#f0a9db", "#f7c9e8", "#fbe0f2"];

// Animated ordered-dither pixel field drawn on a canvas.
function PixelField({ colors = PINK, cell = 14, speed = 1, strength = 1 }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current, ctx = c.getContext("2d");
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, raf = 0, last = 0;
    const fit = () => {
      const d = Math.min(devicePixelRatio || 1, 2);
      w = c.clientWidth; h = c.clientHeight;
      c.width = w * d; c.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    };
    const draw = (t) => {
      ctx.clearRect(0, 0, w, h);
      const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell), k = t * 0.0004 * speed;
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const u = x / cols, v = y / rows;
        const n = (Math.sin(u * 5 + k) + Math.sin(v * 4 - k * 0.8) + Math.sin((u + v) * 6 + k * 1.2) +
          Math.sin(Math.hypot(u - 0.5, v - 0.5) * 10 - k * 1.5) + 4) / 8;
        if (n * strength <= BAYER[(y & 3) * 4 + (x & 3)] / 16) continue;
        const s = cell * (0.3 + 0.6 * n), o = (cell - s) / 2;
        ctx.fillStyle = colors[(x * 7 + y * 3) % colors.length];
        ctx.fillRect(x * cell + o, y * cell + o, s, s);
      }
    };
    const loop = (t) => { raf = requestAnimationFrame(loop); if (t - last < 40 || document.hidden) return; last = t; draw(t); };
    fit(); draw(0);
    if (!still) raf = requestAnimationFrame(loop);
    const ro = new ResizeObserver(() => { fit(); draw(performance.now()); });
    ro.observe(c);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [colors, cell, speed, strength]);
  return <canvas ref={ref} className="pixels" aria-hidden="true" />;
}

function Header() {
  return (
    <header className="top">
      <a className="logo" href="#/"><i /><span>Ibrahimos</span></a>
      <nav><a href="#/">Home</a><a href="#/shop">Shop</a><a href="#/#reviews">Reviews</a></nav>
    </header>
  );
}

const WORDS = ["Shirts", "Jackets", "Hoodies", "Glasses", "Watches"];

function Marquee() {
  // each half is wider than any screen, so the -50% loop never shows a gap
  const half = Array.from({ length: 4 }, () => WORDS).flat();
  const row = [...half, ...half];
  return (
    <section className="brands" aria-label="Brands our designers have helped build">
      <h2>Brands our designers have helped build</h2>
      <div className="marquee"><div className="lane">
        {row.map((w, k) => <span key={k} className="word" aria-hidden={k >= half.length}>{w}</span>)}
      </div></div>
    </section>
  );
}

function Home() {
  const cats = useAsync(getCategories);
  const items = useAsync(() => getProducts({ pageSize: 12 }));
  const reviews = useAsync(getLatestReviews);
  return (<>
    <section className="hero">
      <PixelField cell={16} />
      <div className="shade" />
      <div className="inner">
        <h1>Your next drop already designed.</h1>
        <p>Instant access to ready-to-print streetwear from independent designers.</p>
        <div className="actions">
          <a className="btn" href="#/shop">Browse designs</a>
          <a className="btn ghost" href="#/shop">Best selling</a>
        </div>
      </div>
    </section>

    <Marquee />

    <section className="wrap"><h2>Shop by type</h2>
      <Status s={cats}><div className="cats">
        {cats.data?.map((c) => (
          <a key={c.uid} className="tile" href={`#/shop/${c.uid}`}>
            <PixelField colors={PINK} cell={9} strength={0.85} speed={0.7} /><span>{c.name}</span>
          </a>
        ))}
      </div></Status>
    </section>

    <section className="wrap"><div className="between"><h2>Best selling</h2><a href="#/shop">See all</a></div>
      <Status s={items}><div className="grid">{items.data?.slice(0, 8).map((p) => <ProductCard key={p.uid} p={p} />)}</div></Status>
    </section>

    <section className="band" id="reviews">
      <PixelField colors={SOFT} cell={18} strength={0.9} speed={0.6} />
      <div className="wrap"><h2>Trusted by our customers</h2>
        <Status s={reviews}>
          {reviews.data?.length ? <div className="wall">{reviews.data.map((r, k) => <ReviewCard key={k} r={r} />)}</div>
            : <p className="note">No reviews yet.</p>}
        </Status>
      </div>
    </section>

    <section className="cta">
      <PixelField cell={16} speed={1.2} />
      <div className="shade" />
      <div className="inner">
        <h2>Transform your ideas into design mockups</h2>
        <a className="btn" href="#/shop">Browse designs</a>
      </div>
    </section>
  </>);
}

function Shop({ categoryUid }) {
  const list = useAsync(() => getProducts({ pageSize: 24, categoryUid }), [categoryUid]);
  return <section className="wrap"><h2>{categoryUid ? "Category" : "All designs"}</h2>
    <Status s={list}>{list.data?.length ? <div className="grid">{list.data.map((p) => <ProductCard key={p.uid} p={p} />)}</div> : <p className="note">Nothing here yet.</p>}</Status>
  </section>;
}

function Product({ urlKey }) {
  const [tick, setTick] = useState(0);
  const s = useAsync(() => getProduct(urlKey), [urlKey, tick]);
  return <section className="wrap"><Status s={s}>
    {!s.data ? <p className="note">Product not found.</p> : (() => {
      const p = s.data;
      const imgs = (p.media_gallery || []).filter((m) => !m.disabled).sort((a, b) => a.position - b.position);
      const revs = p.reviews?.items || [];
      return (<>
        <div className="pdp">
          <Slider images={imgs.length ? imgs : [{ url: p.small_image?.url }]} alt={p.name} />
          <div>
            <h1>{p.name}</h1>
            <div className="row"><Stars value={stars5(p.rating_summary)} /><span>{p.review_count} reviews</span></div>
            <p className="price">{price(p)}</p>
            <div className="prose" dangerouslySetInnerHTML={{ __html: p.short_description?.html || p.description?.html || "" }} />
          </div>
        </div>
        <h2>Reviews</h2>
        <div className="wall">{revs.length ? revs.map((r, k) => <ReviewCard key={k} r={r} />) : <p className="note">Be the first to review this design.</p>}</div>
        <ReviewForm sku={p.sku} onDone={() => setTick(tick + 1)} />
      </>);
    })()}
  </Status></section>;
}

export default function App() {
  const [a, b] = useHashRoute();
  return (<>
    <Header />
    <main>{a === "product" ? <Product urlKey={b} /> : a === "shop" ? <Shop categoryUid={b} /> : <Home />}</main>
    <footer className="foot">© Ibrahimos</footer>
  </>);
}
