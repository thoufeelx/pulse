'use client'

import { useEffect } from 'react'

/**
 * NovaCart site chrome shared by the listing and product pages.
 * The "Add to Cart" buttons live inside server-injected HTML, so feedback is
 * wired through one delegated click listener instead of per-button handlers.
 */
export function StoreChrome() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const btn = (e.target as HTMLElement).closest?.('.add-cart') as HTMLElement | null
      if (!btn || btn.dataset.busy) return
      btn.dataset.busy = '1'
      const original = btn.textContent
      btn.textContent = 'Added ✓'
      setTimeout(() => {
        btn.textContent = original
        delete btn.dataset.busy
      }, 1200)
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])

  return (
    <header className="nc-head">
      <div className="nc-wrap nc-head-row">
        <a className="nc-logo" href="/pulse_store">
          <span className="nc-cart-dot">🛒</span> NovaCart
        </a>
        <form className="nc-search" onSubmit={(e) => e.preventDefault()} role="search">
          <input type="search" placeholder="Search products…" aria-label="Search products" />
          <button className="nc-go" type="submit">Search</button>
        </form>
        <nav className="nc-nav" aria-hidden="true">
          <span>Deals</span>
          <span>Electronics</span>
          <span>Account</span>
        </nav>
      </div>
    </header>
  )
}
