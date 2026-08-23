import { notFound } from 'next/navigation'
import { getStorePage, seedStoreFromCatalog } from '@/lib/store/service'
import { resolveView, formatMoney } from '@/lib/store/render'
import { absolutizeWith, getSiteOrigin } from '@/lib/store/origin'
import { StoreChrome } from '../../chrome'

export const dynamic = 'force-dynamic'

/**
 * NovaCart product page. Values come from resolveView() — the same resolved
 * state the listing card serves — so an operator's lab edit is visible here
 * too (that visibility is the point: the anomaly verdict links judges to this
 * page to verify with their own eyes).
 */

const CSS = `
.np-root{min-height:100vh;background:#f6f7f9;color:#131a22;font-family:'Segoe UI',system-ui,-apple-system,'Inter',sans-serif;}
.np-wrap{max-width:1080px;margin:0 auto;padding:28px 24px 70px;}
.np-crumb{font-size:12.5px;color:#7a8699;margin-bottom:20px;}
.np-card{display:grid;grid-template-columns:minmax(280px,460px) 1fr;gap:36px;background:#fff;border:1px solid #e6e8ec;border-radius:16px;padding:30px;}
@media(max-width:820px){.np-card{grid-template-columns:1fr;}}
.np-media{background:#eef1f5;border-radius:12px;display:flex;align-items:center;justify-content:center;min-height:340px;}
.np-media img{max-width:100%;max-height:360px;object-fit:contain;}
.media-fallback{font-size:120px;font-weight:800;color:#b9c4d4;}
.np-brand{font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#0f62d6;margin-bottom:6px;}
.np-name{font-size:26px;font-weight:700;line-height:1.25;margin:0 0 10px;}
.np-stock{font-size:13px;font-weight:600;color:#0c7a3d;margin-bottom:16px;width:fit-content;}
.np-price-row{display:flex;align-items:baseline;gap:12px;padding:14px 0;border-top:1px dashed #e6e8ec;border-bottom:1px dashed #e6e8ec;margin-bottom:16px;}
.np-price{font-size:32px;font-weight:800;}
.np-mrp{font-size:15px;color:#98a2b3;text-decoration:line-through;}
.np-desc{font-size:14px;line-height:1.7;color:#42526b;margin-bottom:22px;}
.np-actions{display:flex;gap:12px;flex-wrap:wrap;}
.add-cart{border:none;border-radius:10px;background:#0f62d6;color:#fff;font-weight:700;font-size:15px;padding:13px 34px;cursor:pointer;transition:background .2s;}
.add-cart:hover{background:#0b4fae;}
`

export default async function StoreProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  try {
    await seedStoreFromCatalog(3)
  } catch {
    /* listing page surfaces schema errors; here we just try to load */
  }
  const page = await getStorePage(slug)
  if (!page) notFound()
  const origin = await getSiteOrigin()
  const imgSrc = absolutizeWith(page.image_url, origin)

  const v = resolveView(page)
  const inStock = v.availability.text === 'In Stock'

  return (
    <div className="np-root">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <StoreChrome />
      <main className="np-wrap">
        <nav className="np-crumb">
          <a href="/pulse_store" style={{ color: 'inherit' }}>Home</a> / Products / {page.name}
        </nav>
        <div className="np-card">
          <div className="np-media">
            {imgSrc ? (
              // eslint-disable-next-line @next/next/no-img-element -- remote retailer URLs, plain img keeps parity with the scrape surface
              <img src={imgSrc} alt={v.name.text} />
            ) : (
              <span className="media-fallback" aria-hidden="true">{(v.name.text.trim()[0] || '·').toUpperCase()}</span>
            )}
          </div>
          <div>
            {page.brand && <div className="np-brand">{page.brand}</div>}
            <h1 className="np-name">{v.name.text}</h1>
            <span className="np-stock" style={inStock ? undefined : { color: '#b3261e' }}>{inStock ? 'In Stock · ships in 24h' : 'Out of Stock'}</span>
            <div className="np-price-row">
              <span className="np-price">{v.price.text}</span>
              {page.mrp && page.mrp > page.price && <span className="np-mrp">{formatMoney(page.mrp, page.currency)}</span>}
            </div>
            <p className="np-desc">{page.description}</p>
            <div className="np-actions">
              <button className="add-cart" type="button">Add to Cart</button>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
