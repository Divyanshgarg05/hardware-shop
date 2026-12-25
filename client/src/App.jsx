import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import toast, { Toaster } from 'react-hot-toast'
import api, { getErrorMessage } from './api'
import shop from './config/shop'
import shriRadhaLogo from './assets/shri-radha-logo.jpeg'

const currentYear = new Date().getFullYear()

function currentPageLink() {
  return `${window.location.origin}${window.location.pathname}${window.location.search}`
}

function contactMessage(itemName = shop.name, pageLink = currentPageLink()) {
  return `Hello ${shop.name}, I would like to enquire about ${itemName}. Page: ${pageLink}`
}

function whatsappHref(itemName, pageLink) {
  return `https://wa.me/${shop.phoneDigits}?text=${encodeURIComponent(contactMessage(itemName, pageLink))}`
}

function emailHref(itemName, pageLink) {
  const subject = `Enquiry about ${itemName}`
  return `mailto:${shop.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(contactMessage(itemName, pageLink))}`
}

function money(item) {
  if (item.price === undefined || item.price === null || item.price === '') return 'Ask for price'
  return `₹${Number(item.price).toLocaleString('en-IN')}${item.unit ? ` / ${item.unit}` : ''}`
}

function WoodMark({ small = false }) {
  return (
    <Link className={`wood-mark${small ? ' wood-mark-small' : ''}`} to="/" aria-label={`${shop.name} home`}>
      <span className="mark-emblem" aria-hidden="true">
        <img src={shriRadhaLogo} alt="" />
      </span>
      <span className="mark-copy">
        <strong>{shop.name}</strong>
        <small>FOR THE WORK AHEAD</small>
      </span>
    </Link>
  )
}

function Header() {
  return (
    <header className="site-header wood-grain">
      <div className="header-inner">
        <WoodMark />
        <nav className="main-nav" aria-label="Main navigation">
          <NavLink to="/" end>Home</NavLink>
          <NavLink to="/catalogue">Catalogue</NavLink>
          <Link className="request-nav-link" to="/#request-item">Request an item</Link>
          <NavLink to="/contact">Contact</NavLink>
        </nav>
        <a className="header-call" href={`tel:${shop.phone.replaceAll(' ', '')}`}>
          <span className="call-dot" aria-hidden="true">↗</span>
          <span><small>Call our shop</small><strong>{shop.phone}</strong></span>
        </a>
      </div>
    </header>
  )
}

function Footer() {
  return (
    <footer className="site-footer wood-grain">
      <div className="footer-inner">
        <div><WoodMark small /><p>Good tools. Solid advice. Built to last.</p></div>
        {(shop.address || shop.timings) && (
          <div className="footer-details">
            {shop.address && <p><strong>Address</strong><br />{shop.address}</p>}
            {shop.timings && <p><strong>Shop hours</strong><br />{shop.timings}</p>}
          </div>
        )}
        <div className="footer-links">
          <Link to="/catalogue">Browse catalogue</Link>
          <Link to="/contact">Get in touch</Link>
          <a href={emailHref(shop.name)}>{shop.email}</a>
        </div>
      </div>
      <div className="footer-bottom"><span>© {currentYear} {shop.name}</span><span>Made for people who build.</span></div>
    </footer>
  )
}

function WhatsAppFloat() {
  return (
    <a className="whatsapp-float" href={whatsappHref(shop.name)} target="_blank" rel="noreferrer" aria-label={`Message ${shop.name} on WhatsApp`}>
      <span aria-hidden="true">WA</span><span className="float-label">Chat with us</span>
    </a>
  )
}

function PublicLayout() {
  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <ScrollToHash />
      <Header />
      <main id="main-content"><Outlet /></main>
      <Footer />
      <WhatsAppFloat />
    </>
  )
}

function ScrollToHash() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (!hash) return
    const target = document.getElementById(hash.slice(1))
    target?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [pathname, hash])
  return null
}

function Loading({ label = 'Loading…' }) {
  return <div className="status-panel" role="status"><span className="spinner" aria-hidden="true" />{label}</div>
}

function ErrorPanel({ message, onRetry }) {
  return (
    <div className="status-panel error-panel" role="alert">
      <strong>We couldn’t load this right now.</strong>
      <span>{message}</span>
      {onRetry && <button className="button button-outline" type="button" onClick={onRetry}>Try again</button>}
    </div>
  )
}

function EmptyPanel({ title = 'Nothing here just yet.', children }) {
  return <div className="empty-panel"><span className="empty-mark" aria-hidden="true">✳</span><h3>{title}</h3>{children}</div>
}

function SectionHeading({ eyebrow, title, copy, link, linkText }) {
  return (
    <div className="section-heading">
      <div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{copy && <p>{copy}</p>}</div>
      {link && <Link className="text-link" to={link}>{linkText} <span aria-hidden="true">↗</span></Link>}
    </div>
  )
}

function ProductCard({ item }) {
  const [failedImageUrl, setFailedImageUrl] = useState('')
  return (
    <article className="product-card">
      <Link className="product-photo" to={`/item/${item._id || item.id}`} aria-label={`View ${item.name}`}>
        {item.image?.url && failedImageUrl !== item.image.url
          ? <img src={item.image.url} alt={item.name} loading="lazy" onError={() => setFailedImageUrl(item.image.url)} />
          : <span className="photo-fallback">Photo unavailable</span>}
        <span className="category-chip">{item.category}</span>
        <span className="price-tag">{money(item)}</span>
      </Link>
      <div className="product-ledge" aria-hidden="true" />
      <div className="product-info">
        <div className="product-title-line">
          <h3><Link to={`/item/${item._id || item.id}`}>{item.name}</Link></h3>
          {item.inStock === false && <span className="stock-dot out" title="Out of stock" aria-label="Out of stock" />}
        </div>
        {item.brand && <p className="product-brand">{item.brand}</p>}
        <Link className="product-more" to={`/item/${item._id || item.id}`}>Product details <span aria-hidden="true">→</span></Link>
      </div>
    </article>
  )
}

function useItemList(params) {
  const key = new URLSearchParams(params).toString()
  const [state, setState] = useState({ key: '', items: [], pagination: null, loading: true, error: '' })
  const [revision, setRevision] = useState(0)
  const requestKey = `${key}:${revision}`
  useEffect(() => {
    let active = true
    api.get(`/items?${key}`).then(({ data }) => {
      if (active) setState({ key: requestKey, items: data.items, pagination: data.pagination, loading: false, error: '' })
    }).catch((error) => {
      if (active) setState({ key: requestKey, items: [], pagination: null, loading: false, error: getErrorMessage(error) })
    })
    return () => { active = false }
  }, [key, requestKey])
  const retry = () => {
    setState((previous) => ({ ...previous, loading: true, error: '' }))
    setRevision((value) => value + 1)
  }
  return { ...state, loading: state.key !== requestKey || state.loading, retry }
}

function HomePage() {
  const { items, loading, error, retry } = useItemList({ page: 1, limit: 100 })
  const categories = [...new Set(items.map((item) => item.category).filter(Boolean))]
  return (
    <>
      <section className="hero-section">
        <div className="hero-inner">
          <div className="hero-copy">
            <span className="eyebrow eyebrow-light"><span className="eyebrow-rule" /> YOUR NEIGHBOURHOOD HARDWARE SHOP</span>
            <h1>For the hands<br />that <em>make</em> things.</h1>
            <p>Find the right tools and materials for the work you’re proud to put your name on.</p>
            <div className="hero-actions">
              <Link className="button button-brass" to="/catalogue">Explore the catalogue <span aria-hidden="true">↗</span></Link>
              <a className="hero-phone" href={`tel:${shop.phone.replaceAll(' ', '')}`}>Talk to us <strong>{shop.phone}</strong></a>
            </div>
          </div>
          <div className="signboard-wrap" aria-label={`${shop.name} carved wooden signboard`}>
            <div className="signboard">
              <span className="screw screw-tl" /><span className="screw screw-tr" />
              <span className="signboard-kicker">MADE FOR THE MAKING SPIRIT</span>
              <strong>{shop.name}</strong>
              <span className="signboard-divider"><i /> BUILT ON TRUST <i /></span>
              <span className="screw screw-bl" /><span className="screw screw-br" />
            </div>
            <span className="signboard-shadow" />
          </div>
          <div className="hero-stamp" aria-hidden="true"><span>THE<br />BUILDER’S<br />CORNER</span><i>✳</i></div>
        </div>
        <div className="hero-bottom"><span>TOOLS THAT WORK AS HARD AS YOU DO</span><span>SCROLL TO EXPLORE ↓</span></div>
      </section>

      <section className="home-section categories-section">
        <div className="content-wrap">
          <SectionHeading eyebrow="SHOP BY WHAT YOU NEED" title="A place for every project" copy="Browse the categories on our shelves." link="/catalogue" linkText="View all items" />
          {loading ? <Loading label="Finding what’s on our shelves…" /> : error ? <ErrorPanel message={error} onRetry={retry} /> : categories.length
            ? <div className="category-grid">{categories.slice(0, 8).map((category, index) => (
              <Link className="category-tile" key={category} to={`/catalogue?category=${encodeURIComponent(category)}`}>
                <span className="category-number">0{index + 1}</span><span className="category-symbol" aria-hidden="true">{['⌁', '✳', '◇', '⌗'][index % 4]}</span>
                <strong>{category}</strong><span className="category-arrow" aria-hidden="true">↗</span>
              </Link>
            ))}</div>
            : <EmptyPanel title="Our shelves are getting ready."><p>Check back soon or get in touch with the shop.</p><Link className="text-link" to="/contact">Contact us <span aria-hidden="true">↗</span></Link></EmptyPanel>}
        </div>
      </section>

      <section className="home-section latest-section">
        <div className="content-wrap">
          <SectionHeading eyebrow="RECENTLY ADDED" title="From our shelves" copy="Take a look at the latest items in the shop." link="/catalogue" linkText="Browse catalogue" />
          {loading ? <Loading label="Loading the latest items…" /> : error ? <ErrorPanel message={error} onRetry={retry} /> : items.length
            ? <div className="product-grid">{items.slice(0, 4).map((item) => <ProductCard key={item._id || item.id} item={item} />)}</div>
            : <EmptyPanel title="No items listed yet."><p>We’ll have the shelves online as soon as the catalogue is ready.</p></EmptyPanel>}
        </div>
      </section>

      <RequestItemSection />
      <ContactStrip />
    </>
  )
}

function RequestItemSection() {
  const [values, setValues] = useState({ product: '', minimum: '', maximum: '', brand: '', details: '', phone: '' })
  const [errors, setErrors] = useState({})
  const [feedback, setFeedback] = useState('')
  const [whatsappUrl, setWhatsappUrl] = useState('')

  const updateField = (event) => {
    const { name, value } = event.target
    setValues((previous) => ({ ...previous, [name]: value }))
    setErrors((previous) => ({ ...previous, [name]: '', ...(name === 'minimum' || name === 'maximum' ? { maximum: '' } : {}) }))
    setFeedback('')
    setWhatsappUrl('')
  }

  const submitRequest = (event) => {
    event.preventDefault()
    const nextErrors = {}
    const hasMinimum = Boolean(values.minimum.trim())
    const hasMaximum = Boolean(values.maximum.trim())
    const minimum = hasMinimum ? Number(values.minimum) : null
    const maximum = hasMaximum ? Number(values.maximum) : null

    if (!values.product.trim()) nextErrors.product = 'Enter the product you need.'
    if (hasMinimum && (!Number.isFinite(minimum) || minimum < 0)) {
      nextErrors.minimum = 'Enter a minimum price of ₹0 or more, or leave it empty.'
    }
    if (hasMaximum && (!Number.isFinite(maximum) || maximum < 0)) {
      nextErrors.maximum = 'Enter a maximum price of ₹0 or more, or leave it empty.'
    } else if (hasMinimum && hasMaximum && Number.isFinite(minimum) && minimum >= 0 && maximum < minimum) {
      nextErrors.maximum = 'Maximum price must be at least the minimum price.'
    }
    if (values.phone.trim() && !/^[6-9]\d{9}$/.test(values.phone.trim())) {
      nextErrors.phone = 'Enter a valid 10-digit Indian mobile number.'
    }

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors)
      setFeedback('')
      setWhatsappUrl('')
      const firstInvalid = ['product', 'minimum', 'maximum', 'phone'].find((field) => nextErrors[field])
      document.getElementById(`request-${firstInvalid}`)?.focus()
      return
    }

    const optionalLines = [
      ['Brand', values.brand],
      ['Details', values.details],
      ['My number', values.phone],
    ].filter(([, value]) => value.trim()).map(([label, value]) => `${label}: ${value.trim()}`)
    const priceLine = hasMinimum && hasMaximum
      ? `Price range: ₹${values.minimum} to ₹${values.maximum}`
      : hasMinimum
        ? `Price range: ₹${values.minimum} or more`
        : hasMaximum
          ? `Price range: up to ₹${values.maximum}`
          : ''
    const message = [
      `Hello ${shop.name}, I am looking for an item.`,
      `Product: ${values.product.trim()}`,
      ...(priceLine ? [priceLine] : []),
      ...optionalLines,
    ].join('\n')
    const url = `https://wa.me/${shop.phoneDigits}?text=${encodeURIComponent(message)}`
    setErrors({})
    setWhatsappUrl(url)
    setFeedback('Your request is ready in WhatsApp. Press Send there to send it. If WhatsApp did not open, use the link below.')
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <section className="request-section" id="request-item" aria-labelledby="request-item-heading">
      <div className="content-wrap request-section-inner">
        <div className="request-intro">
          <span className="eyebrow">CAN’T FIND WHAT YOU NEED?</span>
          <h2 id="request-item-heading">Request an item.</h2>
          <p>Tell us what you’re looking for and, if you know it, the price range that works for you. We’ll prepare a message to the shop in WhatsApp.</p>
          <span className="request-note">You’ll review it and press Send in WhatsApp.</span>
        </div>
        <form className="request-form" onSubmit={submitRequest} noValidate>
          <div className="request-fields">
            <label className="request-field request-field-wide" htmlFor="request-product">
              <span>Product needed <span className="required-label">*</span></span>
              <input id="request-product" name="product" value={values.product} onChange={updateField} aria-invalid={Boolean(errors.product)} aria-describedby={errors.product ? 'request-product-error' : undefined} autoComplete="off" />
              {errors.product && <span className="field-error" id="request-product-error">{errors.product}</span>}
            </label>
            <label className="request-field" htmlFor="request-minimum">
              <span>Minimum price (₹) <span className="optional-label">(optional)</span></span>
              <input id="request-minimum" name="minimum" type="number" min="0" step="any" inputMode="decimal" value={values.minimum} onChange={updateField} aria-invalid={Boolean(errors.minimum)} aria-describedby={errors.minimum ? 'request-minimum-error' : undefined} />
              {errors.minimum && <span className="field-error" id="request-minimum-error">{errors.minimum}</span>}
            </label>
            <label className="request-field" htmlFor="request-maximum">
              <span>Maximum price (₹) <span className="optional-label">(optional)</span></span>
              <input id="request-maximum" name="maximum" type="number" min="0" step="any" inputMode="decimal" value={values.maximum} onChange={updateField} aria-invalid={Boolean(errors.maximum)} aria-describedby={errors.maximum ? 'request-maximum-error' : undefined} />
              {errors.maximum && <span className="field-error" id="request-maximum-error">{errors.maximum}</span>}
            </label>
            <label className="request-field" htmlFor="request-brand">
              <span>Brand <span className="optional-label">(optional)</span></span>
              <input id="request-brand" name="brand" value={values.brand} onChange={updateField} autoComplete="organization" />
            </label>
            <label className="request-field" htmlFor="request-phone">
              <span>Your phone number <span className="optional-label">(optional)</span></span>
              <input id="request-phone" name="phone" type="tel" inputMode="numeric" maxLength="10" placeholder="10-digit Indian mobile" value={values.phone} onChange={updateField} aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? 'request-phone-error' : undefined} autoComplete="tel-national" />
              {errors.phone && <span className="field-error" id="request-phone-error">{errors.phone}</span>}
            </label>
            <label className="request-field request-field-wide" htmlFor="request-details">
              <span>Quantity or details, e.g. size <span className="optional-label">(optional)</span></span>
              <textarea id="request-details" name="details" rows="3" value={values.details} onChange={updateField} />
            </label>
          </div>
          <button className="button button-green request-submit" type="submit">Send request on WhatsApp <span aria-hidden="true">↗</span></button>
          {feedback && <div className="request-feedback" role="status">{feedback}{whatsappUrl && <a href={whatsappUrl} target="_blank" rel="noreferrer">Open the prefilled WhatsApp message</a>}</div>}
        </form>
      </div>
    </section>
  )
}

function CataloguePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const category = searchParams.get('category') || ''
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const urlSearch = searchParams.get('search') || ''
  const [searchDraft, setSearchDraft] = useState({ from: urlSearch, value: urlSearch })
  const searchInput = searchDraft.from === urlSearch ? searchDraft.value : urlSearch
  const { items, pagination, loading, error, retry } = useItemList({
    page,
    limit: 8,
    ...(category ? { category } : {}),
    ...(searchParams.get('search') ? { search: searchParams.get('search') } : {}),
  })
  const categoryData = useItemList({ page: 1, limit: 100 })
  const categories = [...new Set(categoryData.items.map((item) => item.category).filter(Boolean))].sort()
  const updateQuery = (updates) => {
    const next = new URLSearchParams(searchParams)
    Object.entries(updates).forEach(([key, value]) => value ? next.set(key, value) : next.delete(key))
    setSearchParams(next)
  }
  const submitSearch = (event) => {
    event.preventDefault()
    updateQuery({ search: searchInput.trim(), page: '' })
  }
  const changeSearch = (event) => setSearchDraft({ from: urlSearch, value: event.target.value })
  return (
    <section className="catalogue-page">
      <div className="page-banner wood-grain"><div className="content-wrap"><span className="eyebrow eyebrow-light">THE MANGALAM HARDWARE COLLECTION</span><h1>Our catalogue</h1><p>Good gear for jobs big, small, and still on the drawing board.</p></div></div>
      <div className="content-wrap catalogue-content">
        <form className="catalogue-tools" onSubmit={submitSearch}>
          <label className="search-field"><span className="sr-only">Search items</span><span aria-hidden="true">⌕</span><input value={searchInput} onChange={changeSearch} placeholder="Search tools, brands, materials…" /><button type="submit">Search</button></label>
          <label className="filter-field"><span className="sr-only">Filter by category</span><select value={category} onChange={(event) => updateQuery({ category: event.target.value, page: '' })}><option value="">All categories</option>{categories.map((name) => <option value={name} key={name}>{name}</option>)}</select></label>
        </form>
        {categoryData.error && <p className="inline-note" role="status">Category list unavailable: {categoryData.error}</p>}
        {!loading && !error && <div className="results-meta"><span>{pagination?.total ?? 0} {pagination?.total === 1 ? 'item' : 'items'} found</span>{(category || urlSearch) && <button type="button" className="clear-filters" onClick={() => setSearchParams({})}>Clear filters ×</button>}</div>}
        {loading ? <Loading label="Loading catalogue…" /> : error ? <ErrorPanel message={error} onRetry={retry} /> : items.length
          ? <>
            <div className="product-grid">{items.map((item) => <ProductCard key={item._id || item.id} item={item} />)}</div>
            {pagination?.pages > 1 && <nav className="pagination" aria-label="Catalogue pages">
              <button type="button" className="button button-outline" disabled={page <= 1} onClick={() => updateQuery({ page: String(page - 1) })}>← Previous</button>
              <span>Page <strong>{page}</strong> of {pagination.pages}</span>
              <button type="button" className="button button-outline" disabled={page >= pagination.pages} onClick={() => updateQuery({ page: String(page + 1) })}>Next →</button>
            </nav>}
          </>
          : <EmptyPanel title="No matching items."><p>Try a different search or clear the filters.</p><button className="button button-outline" type="button" onClick={() => setSearchParams({})}>Clear filters</button><Link className="text-link" to="/#request-item">Request an item instead <span aria-hidden="true">↗</span></Link></EmptyPanel>}
      </div>
    </section>
  )
}

function ItemPage() {
  const { id } = useParams()
  const [request, setRequest] = useState({ id: null, item: null, loading: true, error: '', missing: false })
  const loading = request.id !== id || request.loading
  const { item, error, missing } = request
  const [failedImageUrl, setFailedImageUrl] = useState('')
  useEffect(() => {
    let active = true
    api.get(`/items/${id}`).then(({ data }) => {
      if (active) setRequest({ id, item: data.item, loading: false, error: '', missing: false })
    }).catch((requestError) => {
      if (active) {
        setRequest({ id, item: null, loading: false, missing: requestError.response?.status === 404, error: getErrorMessage(requestError) })
      }
    })
    return () => { active = false }
  }, [id])
  if (loading) return <div className="content-wrap detail-state"><Loading label="Loading item details…" /></div>
  if (error) return <div className="content-wrap detail-state">{missing ? <EmptyPanel title="We couldn’t find that item."><Link className="button button-outline" to="/catalogue">Back to catalogue</Link></EmptyPanel> : <ErrorPanel message={error} />}</div>
  const pageLink = currentPageLink()
  return (
    <section className="detail-page content-wrap">
      <div className="breadcrumbs"><Link to="/">Home</Link><span>/</span><Link to="/catalogue">Catalogue</Link><span>/</span><span>{item.name}</span></div>
      <div className="detail-layout">
        <div className="detail-photo">
          {item.image?.url && failedImageUrl !== item.image.url ? <img src={item.image.url} alt={item.name} onError={() => setFailedImageUrl(item.image.url)} /> : <span className="photo-fallback">Photo unavailable</span>}
          <span className="detail-photo-corner">MANGALAM<br />HARDWARE</span>
        </div>
        <div className="detail-copy">
          <span className="eyebrow">{item.category}</span>
          <h1>{item.name}</h1>
          {item.brand && <p className="detail-brand">By {item.brand}</p>}
          <p className="detail-price">{money(item)}</p>
          <p className={`stock-status${item.inStock === false ? ' stock-unavailable' : ''}`}><span className="stock-dot" />{item.inStock === false ? 'Currently unavailable' : 'Available in shop'}</p>
          {item.description && <div className="detail-description"><h2>About this item</h2><p>{item.description}</p></div>}
          <div className="detail-actions">
            <a className="button button-green" href={whatsappHref(item.name, pageLink)} target="_blank" rel="noreferrer">Ask on WhatsApp <span aria-hidden="true">↗</span></a>
            <a className="button button-outline" href={emailHref(item.name, pageLink)}>Email about this item <span aria-hidden="true">↗</span></a>
          </div>
          <p className="detail-footnote">Have a question? We’re happy to help you find the right fit.</p>
        </div>
      </div>
    </section>
  )
}

function ContactStrip() {
  const pageLink = currentPageLink()
  return (
    <section className="contact-strip">
      <div className="content-wrap contact-strip-inner">
        <div><span className="eyebrow eyebrow-light">GOOD PROJECTS START WITH A CONVERSATION</span><h2>Need a hand finding<br />the right thing?</h2><p>Tell us what you’re working on. We’ll help you get started.</p></div>
        <div className="strip-actions"><a className="button button-brass" href={whatsappHref(shop.name, pageLink)} target="_blank" rel="noreferrer">Chat on WhatsApp ↗</a><a href={`tel:${shop.phone.replaceAll(' ', '')}`}>Or call {shop.phone}</a></div>
      </div>
    </section>
  )
}

function ContactPage() {
  const pageLink = currentPageLink()
  return (
    <section className="contact-page">
      <div className="page-banner wood-grain"><div className="content-wrap"><span className="eyebrow eyebrow-light">WE’RE HERE TO HELP</span><h1>Come say hello.</h1><p>A good conversation is part of every good project.</p></div></div>
      <div className="content-wrap contact-content">
        <div className="contact-intro"><span className="eyebrow">MANGALAM HARDWARE</span><h2>Let’s get your<br />next project moving.</h2><p>Questions about an item, a project, or what tool to pick? Get in touch the way that works for you.</p></div>
        <div className="contact-options">
          <a className="contact-option" href={whatsappHref(shop.name, pageLink)} target="_blank" rel="noreferrer"><span className="contact-icon">WA</span><span><small>QUICK QUESTION?</small><strong>Message on WhatsApp</strong><em>{shop.phone}</em></span><b aria-hidden="true">↗</b></a>
          <a className="contact-option" href={`tel:${shop.phone.replaceAll(' ', '')}`}><span className="contact-icon">TEL</span><span><small>PREFER A CALL?</small><strong>{shop.phone}</strong><em>Call the shop</em></span><b aria-hidden="true">↗</b></a>
          <a className="contact-option" href={emailHref(shop.name, pageLink)}><span className="contact-icon">@</span><span><small>HAVE A LITTLE MORE TO SAY?</small><strong>Email us</strong><em>{shop.email}</em></span><b aria-hidden="true">↗</b></a>
          {shop.address && <div className="contact-option contact-static"><span className="contact-icon">⌖</span><span><small>FIND THE SHOP</small><strong>Visit us</strong><em>{shop.address}</em></span></div>}
          {shop.timings && <div className="contact-option contact-static"><span className="contact-icon">◷</span><span><small>WHEN TO DROP BY</small><strong>Shop hours</strong><em>{shop.timings}</em></span></div>}
        </div>
      </div>
    </section>
  )
}

function AdminLogin() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let active = true
    api.get('/auth/me').then(() => { if (active) navigate('/admin', { replace: true }) }).catch(() => {})
    return () => { active = false }
  }, [navigate])
  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (!email.trim() || !password) { setError('Enter your email and password to continue.'); return }
    setBusy(true)
    try {
      await api.post('/auth/login', { email: email.trim(), password })
      toast.success('Welcome back.')
      navigate('/admin', { replace: true })
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to sign in. Please try again.'))
    } finally { setBusy(false) }
  }
  return (
    <main className="admin-login-page">
      <div className="admin-login-top"><WoodMark /><Link to="/">← Back to shop</Link></div>
      <div className="admin-login-card">
        <span className="eyebrow">SHOPKEEPER’S ENTRY</span><h1>Welcome back.</h1><p>Sign in to manage your shop catalogue.</p>
        <form onSubmit={submit} noValidate>
          <label>Email address<input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-green button-full" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in to dashboard'}</button>
        </form>
        <p className="login-note">Your sign-in is protected by a secure shop session.</p>
      </div>
    </main>
  )
}

function AdminGuard() {
  const [admin, setAdmin] = useState(null)
  const [state, setState] = useState('loading')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    api.get('/auth/me').then(({ data }) => {
      if (active) { setAdmin(data.admin); setState('ready') }
    }).catch((error) => {
      if (active && error.response?.status !== 401) setState('error')
    })
    return () => { active = false }
  }, [revision])
  if (state === 'loading') return <div className="admin-loading"><Loading label="Checking your shop session…" /></div>
  if (state === 'error') return <div className="admin-loading"><ErrorPanel message="The admin session could not be checked." onRetry={() => { setState('loading'); setRevision((value) => value + 1) }} /></div>
  return <AdminDashboard admin={admin} />
}

function AdminDashboard({ admin }) {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [list, setList] = useState({ key: '', items: [], pagination: null, loading: true, error: '' })
  const [refresh, setRefresh] = useState(0)
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const [form, setForm] = useState({ name: '', category: '', brand: '', description: '', price: '', unit: 'piece', inStock: true })
  const [photo, setPhoto] = useState(null)
  const photoInputRef = useRef(null)
  const listKey = `${page}:${refresh}`
  const listLoading = list.key !== listKey || list.loading
  const preview = photo?.url || editing?.image?.url || ''
  useEffect(() => {
    let active = true
    api.get('/items', { params: { page, limit: 20 } }).then(({ data }) => {
      if (active) setList({ key: listKey, items: data.items, pagination: data.pagination, loading: false, error: '' })
    }).catch((error) => {
      if (active) setList({ key: listKey, items: [], pagination: null, loading: false, error: getErrorMessage(error) })
    })
    return () => { active = false }
  }, [page, listKey])
  useEffect(() => {
    if (photo?.url) return () => URL.revokeObjectURL(photo.url)
    return undefined
  }, [photo, editing])
  const startCreate = () => {
    setEditing(null); setPhoto(null); setFormError('')
    setForm({ name: '', category: '', brand: '', description: '', price: '', unit: 'piece', inStock: true })
    document.getElementById('item-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const startEdit = (item) => {
    setEditing(item); setPhoto(null); setFormError('')
    setForm({ name: item.name || '', category: item.category || '', brand: item.brand || '', description: item.description || '', price: item.price ?? '', unit: item.unit || 'piece', inStock: item.inStock !== false })
    document.getElementById('item-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const cancelEdit = () => {
    setEditing(null); setPhoto(null); setFormError('')
    setForm({ name: '', category: '', brand: '', description: '', price: '', unit: 'piece', inStock: true })
    if (photoInputRef.current) photoInputRef.current.value = ''
  }
  const setField = (event) => {
    const { name, value, type, checked } = event.target
    setForm((previous) => ({ ...previous, [name]: type === 'checkbox' ? checked : value }))
  }
  const saveItem = async (event) => {
    event.preventDefault(); setFormError('')
    if (!form.name.trim() || !form.category.trim()) { setFormError('Item name and category are required.'); return }
    if (!editing && !photo) { setFormError('Choose a product photo before adding this item.'); return }
    if (form.price !== '' && (!Number.isFinite(Number(form.price)) || Number(form.price) < 0)) { setFormError('Enter a valid non-negative price.'); return }
    if (photo && (!['image/jpeg', 'image/png', 'image/webp'].includes(photo.file.type) || photo.file.size > 5 * 1024 * 1024)) { setFormError('Choose a JPG, PNG, or WEBP photo no larger than 5 MB.'); return }
    const body = new FormData()
    body.append('name', form.name.trim())
    body.append('category', form.category.trim())
    body.append('brand', form.brand.trim())
    body.append('description', form.description.trim())
    if (form.price !== '') body.append('price', form.price)
    body.append('unit', form.unit.trim())
    body.append('inStock', String(form.inStock))
    if (photo) body.append('image', photo.file)
    setBusy(true)
    try {
      if (editing) await api.put(`/items/${editing._id || editing.id}`, body)
      else await api.post('/items', body)
      toast.success(editing ? 'Item updated.' : 'Item added to the catalogue.')
      cancelEdit()
      setRefresh((value) => value + 1)
    } catch (error) { setFormError(getErrorMessage(error, 'Could not save this item.')) }
    finally { setBusy(false) }
  }
  const removeItem = async (item) => {
    if (!window.confirm(`Delete “${item.name}” from the catalogue? This cannot be undone.`)) return
    try {
      await api.delete(`/items/${item._id || item.id}`)
      toast.success('Item deleted.')
      if (list.items.length === 1 && page > 1) setPage((value) => value - 1)
      else setRefresh((value) => value + 1)
    } catch (error) { toast.error(getErrorMessage(error, 'Could not delete this item.')) }
  }
  const toggleStock = async (item) => {
    const body = new FormData()
    body.append('inStock', String(item.inStock === false))
    try {
      await api.put(`/items/${item._id || item.id}`, body)
      toast.success(item.inStock === false ? 'Marked in stock.' : 'Marked out of stock.')
      setRefresh((value) => value + 1)
    } catch (error) { toast.error(getErrorMessage(error, 'Could not update stock status.')) }
  }
  const logout = async () => {
    try { await api.post('/auth/logout') } catch (error) { toast.error(getErrorMessage(error, 'Could not end the session.')); return }
    navigate('/admin/login', { replace: true })
  }
  return (
    <main className="admin-page">
      <header className="admin-header wood-grain">
        <div className="admin-header-inner"><WoodMark small /><div className="admin-session"><span>{admin?.email}</span><button type="button" onClick={logout}>Sign out</button></div></div>
      </header>
      <div className="admin-content">
        <div className="admin-title-row"><div><span className="eyebrow">THE SHOP COUNTER</span><h1>Catalogue manager</h1><p>Add, update, and keep track of the items on your shelves.</p></div><button className="button button-green" type="button" onClick={startCreate}>＋ Add an item</button></div>
        <section className="admin-editor" id="item-editor">
          <div className="editor-heading"><div><span className="eyebrow">{editing ? 'MAKE A CHANGE' : 'NEW ON THE SHELF'}</span><h2>{editing ? 'Edit item' : 'Add an item'}</h2></div>{editing && <button className="text-button" type="button" onClick={cancelEdit}>Cancel edit ×</button>}</div>
          <form className="item-form" onSubmit={saveItem} noValidate>
            <div className="item-form-fields">
              <label>Item name *<input name="name" value={form.name} onChange={setField} required /></label>
              <label>Category *<input name="category" value={form.category} onChange={setField} required /></label>
              <label>Brand<input name="brand" value={form.brand} onChange={setField} /></label>
              <div className="form-row">
                <label>Price (₹)<input name="price" type="number" min="0" step="0.01" value={form.price} onChange={setField} placeholder={editing ? 'Leave empty to keep current' : 'Leave empty to ask'} /></label>
                <label>Unit<input name="unit" value={form.unit} onChange={setField} placeholder="piece" /></label>
              </div>
              <label>Description<textarea name="description" rows="3" value={form.description} onChange={setField} /></label>
              <label className="stock-checkbox"><input type="checkbox" name="inStock" checked={form.inStock} onChange={setField} /> Available in shop</label>
              {formError && <p className="form-error" role="alert">{formError}</p>}
              <div className="editor-actions"><button className="button button-green" type="submit" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Add item'}</button><button className="button button-outline" type="button" onClick={cancelEdit} disabled={busy}>Clear form</button></div>
            </div>
            <div className="photo-field">
              <span className="field-label">Product photo {editing ? '(optional)' : '*'}</span>
              <div className="photo-preview">{preview ? <img src={preview} alt="Product preview" /> : <span aria-hidden="true">▧</span>}</div>
              <label className="file-picker">Choose photo<input ref={photoInputRef} type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={(event) => { const file = event.target.files?.[0]; setPhoto(file ? { file, url: URL.createObjectURL(file) } : null) }} /></label>
              <small>JPG, PNG, or WEBP · max 5 MB</small>
            </div>
          </form>
        </section>
        <section className="admin-items">
          <div className="editor-heading"><div><span className="eyebrow">CURRENTLY ON THE SHELVES</span><h2>All items <span className="item-count">{list.pagination?.total ?? ''}</span></h2></div></div>
          {listLoading ? <Loading label="Loading items…" /> : list.error ? <ErrorPanel message={list.error} onRetry={() => setRefresh((value) => value + 1)} /> : list.items.length
            ? <>
              <div className="admin-item-list">{list.items.map((item) => (
                <article className="admin-item-row" key={item._id || item.id}>
                  <img className="admin-item-thumb" src={item.image?.url} alt="" />
                  <div className="admin-item-main"><strong>{item.name}</strong><span>{item.category}{item.brand ? ` · ${item.brand}` : ''}</span><small>{money(item)}</small></div>
                  <span className={`admin-stock${item.inStock === false ? ' admin-stock-out' : ''}`}>{item.inStock === false ? 'Out of stock' : 'In stock'}</span>
                  <div className="admin-row-actions"><button type="button" onClick={() => toggleStock(item)} aria-label={`Mark ${item.name} ${item.inStock === false ? 'in stock' : 'out of stock'}`}>{item.inStock === false ? 'Restock' : 'Mark out'}</button><button type="button" onClick={() => startEdit(item)}>Edit</button><button className="delete-action" type="button" onClick={() => removeItem(item)}>Delete</button></div>
                </article>
              ))}</div>
              {list.pagination?.pages > 1 && <nav className="pagination admin-pagination" aria-label="Admin item pages"><button className="button button-outline" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>← Previous</button><span>Page <strong>{page}</strong> of {list.pagination.pages}</span><button className="button button-outline" disabled={page >= list.pagination.pages} onClick={() => setPage((value) => value + 1)}>Next →</button></nav>}
            </>
            : <EmptyPanel title="Your catalogue is ready for its first item."><p>Add an item above to get started.</p></EmptyPanel>}
        </section>
      </div>
      <footer className="admin-footer"><Link to="/">← Back to public shop</Link><span>Signed in as {admin?.email}</span></footer>
    </main>
  )
}

function NotFound() {
  return <section className="not-found"><span className="eyebrow">NOT ON THESE SHELVES</span><h1>That page went<br />missing.</h1><p>Let’s get you back to something useful.</p><div><Link className="button button-green" to="/">Back to home</Link><Link className="button button-outline" to="/catalogue">Browse catalogue</Link></div></section>
}

function App() {
  return (
    <>
      <Toaster position="top-center" toastOptions={{ duration: 3500 }} />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/catalogue" element={<CataloguePage />} />
          <Route path="/item/:id" element={<ItemPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminGuard />} />
      </Routes>
    </>
  )
}

export default App
