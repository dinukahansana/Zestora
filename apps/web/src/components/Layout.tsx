import { JuiceLoader } from './JuiceLoader';
import { Globe2, Menu, ShoppingBag, UserRound, X } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { orderingEnabled } from '../commerce/api';
import { useCart } from '../commerce/cart';
import { useShopContact, useShopPresentation } from '../content/shopSettings';
import { useCatalogue } from '../content/useCatalogue';
import { chooseLanguage, languageOf, applyShopDefaultLanguage } from '../i18n';

const CartContents = lazy(() => import('../pages/CartCheckout').then(module => ({ default: module.CartContents })));

function CartButton({ count }: { count: number }) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const [visible, setVisible] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { dialog.current?.close(); }, [pathname]);
  return <>
    <button className="bag-control" aria-label={t('commerce.cart')} aria-haspopup="dialog" onClick={() => {
      setVisible(true);
      dialog.current?.showModal();
    }}>
      <ShoppingBag size={23} aria-hidden="true" />
      {count > 0 && <span key={count}>{count}</span>}
    </button>
    <dialog className="bag-drawer" ref={dialog} aria-label={t('commerce.cart')} onClose={() => setVisible(false)}
      onClick={event => {
        if (event.target === event.currentTarget || (event.target as Element).closest('a')) event.currentTarget.close();
      }}>
      <div className="min-h-full p-5 sm:p-7">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-4xl">{t('commerce.cart')}</h2>
          <button className="grid size-11 place-items-center rounded-full border border-line"
            onClick={() => dialog.current?.close()} aria-label={t('scene.close')}><X /></button>
        </div>
        {visible && <Suspense fallback={<JuiceLoader />}><CartContents drawer /></Suspense>}
      </div>
    </dialog>
  </>;
}

const links = [
  { path: '/', name: 'nav.home' },
  { path: '/menu', name: 'nav.menu' },
  { path: '/about', name: 'nav.about' },
  { path: '/gallery', name: 'nav.gallery' },
  { path: '/contact', name: 'nav.contact' },
];

const policies = [
  { path: '/faq', name: 'nav.faq' },
  { path: '/privacy', name: 'policy.privacy.title' },
  { path: '/terms', name: 'policy.terms.title' },
  { path: '/refunds', name: 'policy.refunds.title' },
  { path: '/cancellation', name: 'policy.cancellation.title' },
];

function Brand() {
  const { t } = useTranslation();
  const settings = useShopPresentation();
  const name = settings.data?.name || t('common.brand');
  return (
    <Link to="/" className="wordmark" aria-label={name}>
      {settings.data?.logo ? <img src={settings.data.logo} alt="" /> : <i aria-hidden="true" />}
      <span>{name}</span>
    </Link>
  );
}

function Header() {
  const { t, i18n } = useTranslation();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const language = languageOf(i18n.resolvedLanguage);

  const cartCount = useCart(state => state.items.reduce((count, item) => count + item.quantity, 0));
  function renderLinks(mobile = false) {
    const availableLinks = mobile && orderingEnabled ? [...links, { path: '/cart', name: 'commerce.cart' }, { path: '/account', name: 'account.title' }, { path: '/track', name: 'commerce.track' }] : links;
    return availableLinks.map(({ path, name }) => (
      <NavLink
        key={path}
        to={path}
        end={path === '/'}
        onClick={() => setOpen(false)}
        className="nav-link"
      >
        {t(name)}
      </NavLink>
    ));
  }

  return (
    <header className={pathname === '/' ? 'site-nav over-hero' : 'site-nav'} onKeyDown={event => {
      if (open && event.key === 'Escape') {
        setOpen(false);
        menuButton.current?.focus();
      }
    }}>
      <div className="nav-row">
        <Brand />
        <nav aria-label={t('nav.primary')} className="hidden gap-7 lg:flex">{renderLinks()}</nav>
        <div className="nav-actions">
          <div className="language-picker">
            <Globe2 size={21} aria-hidden="true" className="hidden shrink-0 min-[360px]:block" />
            <select
              aria-label={t('nav.language')}
              className="ml-1 min-w-0 cursor-pointer bg-transparent p-0.5 text-xs font-extrabold"
              value={language}
              onChange={event => void chooseLanguage(languageOf(event.target.value))}
            >
              <option value="en" lang="en">EN</option>
              <option value="si" lang="si">සිංහල</option>
            </select>
          </div>
          {orderingEnabled ? <>
            <Link to="/account" aria-label={t('account.title')} className="hidden size-11 place-items-center sm:grid"><UserRound size={23} aria-hidden="true" /></Link>
            <CartButton count={cartCount} />
          </> : <Link className="button button-light hidden xl:inline-flex" to="/menu">{t('nav.order')}</Link>}
          <button
            ref={menuButton}
            type="button"
            aria-label={t(open ? 'nav.close' : 'nav.open')}
            aria-expanded={open}
            aria-controls="mobile-navigation"
            className="grid size-10 place-items-center rounded-full border border-line lg:hidden"
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
      <nav
        id="mobile-navigation"
        aria-label={t('nav.primary')}
        hidden={!open}
        className="mobile-links px-5 py-4 lg:hidden"
      >
        <div className="flex flex-col gap-1">{renderLinks(true)}</div>
      </nav>
    </header>
  );
}

function Footer() {
  const { t, i18n } = useTranslation();
  const demo = useCatalogue().data?.demo;
  const contact = useShopContact();
  const language = languageOf(i18n.resolvedLanguage);
  const hours = contact.hours[language] ?? contact.hours.en;
  return (
    <footer className="bg-forest pt-13 text-cream">
      <div className="container-wide grid gap-9 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1fr]">
        <section>
          <Brand />
          <p className="mt-5 text-sm text-cream/80">{t('common.tagline')}</p>
        </section>
        <section>
          <h2 className="mb-3 text-sm font-extrabold text-lime">{t('footer.explore')}</h2>
          <ul className="space-y-2 text-sm">{links.slice(1).map(link => <li key={link.path}><Link className="hover:underline" to={link.path}>{t(link.name)}</Link></li>)}</ul>
        </section>
        <section>
          <h2 className="mb-3 text-sm font-extrabold text-lime">{t('footer.help')}</h2>
          <ul className="space-y-2 text-sm">{policies.map(link => <li key={link.path}><Link className="hover:underline" to={link.path}>{t(link.name)}</Link></li>)}{orderingEnabled && <><li><Link className="hover:underline" to="/track">{t('commerce.track')}</Link></li><li><Link className="hover:underline" to="/assistant">{t('ai.assistant')}</Link></li></>}</ul>
        </section>
        <section>
          <h2 className="mb-3 text-sm font-extrabold text-lime">{t('footer.contact')}</h2>
          <div className="space-y-2 text-sm">
            {contact.address[language] && <p>{contact.address[language]}</p>}
            {hours && <p>{hours}</p>}
            {contact.email ? <a className="block break-words hover:underline" href={`mailto:${contact.email}`}>{contact.email}</a> : <Link className="hover:underline" to="/contact">{t('home.contactAction')}</Link>}
          </div>
        </section>
      </div>
      <div className="container-wide mt-11 flex flex-wrap justify-between gap-2 border-t border-white/15 py-5 text-xs text-cream/75">
        <p>{t('footer.copyright', { year: new Date().getFullYear() })}</p>
        {demo && <p>{t('footer.demo')}</p>}
      </div>
    </footer>
  );
}

export function Layout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const previousPath = useRef(pathname);
  const shopLanguage = useShopPresentation().data?.defaultLanguage;
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    if (shopLanguage) applyShopDefaultLanguage(shopLanguage);
  }, [shopLanguage]);

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-30 focus:rounded-lg focus:bg-paper focus:p-3">{t('nav.skip')}</a>
      <Header />
      <main id="main-content" ref={main} tabIndex={-1} className={`min-h-[55vh] focus:outline-none ${pathname.startsWith('/admin') ? '' : 'customer-page'}`}>
        <Suspense key={pathname} fallback={<JuiceLoader />}><Outlet /></Suspense>
      </main>
      <Footer />
    </>
  );
}
