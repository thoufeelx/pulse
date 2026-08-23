import { seedStoreFromCatalog } from '@/lib/store/service'
import { renderCardHtml } from '@/lib/store/render'
import { getSiteOrigin } from '@/lib/store/origin'
import type { StorePage } from '@/lib/store/types'
import { StoreChrome } from './chrome'

export const dynamic = 'force-dynamic'

/**
 * NovaCart — the demo storefront.
 *
 * Cards are injected verbatim from renderCardHtml(): the exact markup served
 * here is what Bright Data's collector scrapes and what the Resilience Lab
 * displays to operators. One source of truth end to end.
 */

const CSS = `
.nc-root{min-height:100vh;background:#f6f7f9;color:#131a22;font-family:'Segoe UI',system-ui,-apple-system,'Inter',sans-serif;}
.nc-wrap{max-width:1180px;margin:0 auto;padding:0 24px;}
.nc-head{background:#fff;border-bottom:1px solid #e6e8ec;position:sticky;top:0;z-index:5;}
.nc-head-row{display:flex;align-items:center;gap:16px;height:64px;}
@media(max-width:720px){.nc-head-row{gap:12px;}}
.nc-logo{font-size:24px;font-weight:800;letter-spacing:-.5px;color:#0f62d6;text-decoration:none;display:flex;align-items:center;gap:8px;}
.nc-logo .nc-cart-dot{width:26px;height:26px;border-radius:8px;background:#0f62d6;color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:14px;}
.nc-search{flex:1 1 0;min-width:0;display:flex;max-width:520px;border:2px solid #e6e8ec;border-radius:10px;overflow:hidden;background:#f6f7f9;}
.nc-search input{flex:1 1 0;min-width:0;width:100%;border:none;background:transparent;padding:10px 14px;font-size:14px;outline:none;}
.nc-search .nc-go{border:none;background:#0f62d6;color:#fff;padding:0 18px;font-weight:700;cursor:pointer;}
.nc-nav{display:flex;gap:20px;font-size:13.5px;color:#42526b;margin-left:auto;}
.nc-strip{background:linear-gradient(90deg,#0f62d6,#3b8bff);color:#fff;font-size:13px;padding:8px 0;text-align:center;}
.nc-main{padding:30px 0 60px;}
.nc-crumb{font-size:12.5px;color:#7a8699;margin-bottom:16px;}
.nc-grid-title{font-size:20px;font-weight:700;margin-bottom:4px;}
.nc-grid-sub{font-size:13px;color:#7a8699;margin-bottom:22px;}
.nc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:20px;}
.nc-foot{border-top:1px solid #e6e8ec;background:#fff;padding:26px 0;font-size:12.5px;color:#7a8699;}
.nc-foot-cols{display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap;}

/* Product cards — markup comes verbatim from renderCardHtml() */
.product-card{background:#fff;border:1px solid #e6e8ec;border-radius:14px;overflow:hidden;display:flex;flex-direction:column;transition:box-shadow .25s,transform .25s;}
.product-card:hover{box-shadow:0 10px 32px rgba(19,26,34,.1);transform:translateY(-2px);}
.card-media{display:block;background:#eef1f5;text-align:center;padding:18px 0 6px;}
.card-media img{width:100%;height:190px;object-fit:contain;}
.media-fallback{display:flex;width:100%;height:190px;align-items:center;justify-content:center;font-size:64px;font-weight:800;color:#b9c4d4;}
.card-body{padding:14px 16px 18px;display:flex;flex-direction:column;gap:7px;}
.product-name{font-size:15px;font-weight:600;line-height:1.35;color:#131a22;margin:0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:40px;}
.rating-row{font-size:12px;color:#42526b;display:flex;align-items:center;gap:4px;}
.rating-star{color:#f5a623;}
.rating-count{color:#7a8699;}
.price-row{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;}
.price-current{font-size:21px;font-weight:800;color:#131a22;}
.price-mrp{font-size:13px;color:#98a2b3;text-decoration:line-through;}
.discount-badge{font-size:11.5px;font-weight:700;color:#0c7a3d;background:#e2f5ea;border-radius:6px;padding:2px 7px;}
.stock-status{font-size:12.5px;font-weight:600;color:#0c7a3d;width:fit-content;}
.add-cart{margin-top:6px;border:none;border-radius:9px;background:#0f62d6;color:#fff;font-weight:700;font-size:13.5px;padding:10px 0;cursor:pointer;transition:background .2s;}
.add-cart:hover{background:#0b4fae;}
@media(max-width:720px){.nc-nav{display:none;}.nc-search{max-width:none;}}
`

export default async function PulseStorePage() {
  let pages: StorePage[] = []
  let error: string | null = null
  try {
    pages = await seedStoreFromCatalog(3)
  } catch (err) {
    error = err instanceof Error ? err.message : 'Store unavailable'
  }
  const origin = await getSiteOrigin()

  return (
    <div className="nc-root">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <StoreChrome />

      <div className="nc-strip">Free delivery on orders above ₹499 · 7-day easy returns</div>

      <main className="nc-wrap nc-main">
        {error ? (
          <p style={{ color: '#b3261e' }}>{error}</p>
        ) : (
          <>
            <nav className="nc-crumb">Home / All Products</nav>
            <h1 className="nc-grid-title">Deals of the Day</h1>
            <p className="nc-grid-sub">{pages.length} products · updated live</p>
            <div className="nc-grid">
              {pages.map((page) => (
                <div key={page.id} dangerouslySetInnerHTML={{ __html: renderCardHtml(page, origin) }} />
              ))}
            </div>
          </>
        )}
      </main>

      <footer className="nc-foot">
        <div className="nc-wrap nc-foot-cols">
          <span>© 2026 NovaCart Retail Pvt. Ltd.</span>
          <span>Shipping · Returns · Privacy · Terms</span>
        </div>
      </footer>
    </div>
  )
}
