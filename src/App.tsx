import React, { Suspense, useEffect, useRef } from 'react';
import { LanguageProvider } from './context/LanguageContext';
import Footer from './components/layout/Footer';
import Header from './components/layout/Header';
import LoadGuard from './components/ui/LoadGuard';
import { SITE_SHORT, today } from './config/site';
import Home from './pages/Home';
import { pageTitle, startRouter, useRoute, type PageId, type Route } from './utils/route';

const AddressLookup = React.lazy(() => import('./tabs/AddressLookup'));
const Neighborhoods = React.lazy(() => import('./pages/Neighborhoods'));
const Topics = React.lazy(() => import('./pages/Topics'));
const Story = React.lazy(() => import('./pages/Story'));
const TaxBreakStory = React.lazy(() => import('./pages/TaxBreakStory'));
const CompanyStory = React.lazy(() => import('./pages/CompanyStory'));
const EvictionStory = React.lazy(() => import('./pages/EvictionStory'));
const PoliceStory = React.lazy(() => import('./pages/PoliceStory'));
const ClimateStory = React.lazy(() => import('./pages/ClimateStory'));
const MeetingSheet = React.lazy(() => import('./pages/MeetingSheet'));
const PoliceAccountability = React.lazy(() => import('./tabs/PoliceAccountability'));
const Housing = React.lazy(() => import('./pages/Housing'));
const Accessibility = React.lazy(() => import('./tabs/Accessibility'));
const LeadSafety = React.lazy(() => import('./tabs/LeadSafety'));
const TaxRevenue = React.lazy(() => import('./tabs/TaxRevenue'));
const Climate = React.lazy(() => import('./tabs/Climate'));
const Citywide = React.lazy(() => import('./tabs/Citywide'));
const About = React.lazy(() => import('./tabs/About'));

startRouter();

function Page({ route }: { route: Route }) {
  const pages: Record<PageId, () => React.ReactNode> = {
    home: () => <Home />,
    address: () => <AddressLookup />,
    neighborhoods: () => <Neighborhoods route={route} />,
    topics: () => <Topics />,
    story: () => {
      if (route.parts[0] === 'tax-breaks') return <TaxBreakStory route={route} />;
      if (route.parts[0] === 'company-houses') return <CompanyStory route={route} />;
      if (route.parts[0] === 'evictions') return <EvictionStory route={route} />;
      if (route.parts[0] === 'police-reform') return <PoliceStory route={route} />;
      if (route.parts[0] === 'climate-haven') return <ClimateStory route={route} />;
      return <Story route={route} />;
    },
    sheet: () => <MeetingSheet route={route} />,
    displacement: () => <Housing route={route} />,
    lead: () => <LeadSafety route={route} />,
    police: () => <PoliceAccountability route={route} />,
    accessibility: () => <Accessibility route={route} />,
    tax: () => <TaxRevenue />,
    climate: () => <Climate route={route} />,
    citywide: () => <Citywide route={route} />,
    about: () => <About route={route} />,
  };
  return <>{pages[route.page]()}</>;
}

function Site() {
  const route = useRoute();
  const main = useRef<HTMLElement>(null);
  const title = pageTitle(route);

  useEffect(() => { document.title = title; }, [title]);

  // After following a link, a keyboard or screen reader starts at the new page's top.
  // The title is what tells pages apart: opening a question on a page doesn't change it.
  const last = useRef(title);
  useEffect(() => {
    if (last.current === title) return;
    last.current = title;
    main.current?.focus({ preventScroll: true });
  }, [title]);

  return (
    <>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus(); }}>Skip to the page</a>
      <Header page={route.page} />
      <main ref={main} id="main" tabIndex={-1}>
        {/* Blank rather than a spinner: pages arrive in a fraction of a second. */}
        <LoadGuard what="This page" at={[route.page, ...route.parts].join('/')}>
          <Suspense fallback={<div className="page-wait" />}>
            <Page route={route} />
          </Suspense>
        </LoadGuard>
      </main>
      {/* The meeting sheet says this for itself. An address is never in the link. */}
      {route.page !== 'sheet' && (
        <p className="print-only print-from">
          From {SITE_SHORT}/{window.location.hash}, {today()}. Records change, so check the page before you quote a figure.
        </p>
      )}
      <Footer />
    </>
  );
}

const App: React.FC = () => (
  <LanguageProvider>
    <Site />
  </LanguageProvider>
);

export default App;
