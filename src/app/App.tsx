import { useEffect } from 'react';
import { Route, Router, Switch } from 'wouter';
import { useHashLocation } from 'wouter/use-hash-location';
import { useSettings } from '../store/settings';
import { usePrefs } from '../hooks/data';
import { recordOpen } from '../db/repo';
import { Onboarding } from '../features/onboarding/Onboarding';
import { Planner } from '../features/planner/Planner';
import { Closet } from '../features/closet/Closet';
import { AddItems } from '../features/add/AddItems';
import { Builder } from '../features/builder/Builder';
import { Me } from '../features/me/Me';
import { Privacy } from '../features/me/Privacy';
import { About } from '../features/me/About';
import { StatsPage } from '../features/me/Stats';
import { Remix } from '../features/remix/Remix';
import { Gaps } from '../features/gaps/Gaps';
import { MeModel } from '../features/body/MeModel';
import { Check } from '../features/check/Check';
import { TabBar } from './TabBar';
import { Toast } from './Toast';
import { OfflineBanner } from './OfflineBanner';

function useThemeAndLang() {
  const theme = useSettings((s) => s.theme);
  const lang = useSettings((s) => s.lang);
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches);
      document.documentElement.classList.toggle('dark', dark);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0c0a09' : '#047857');
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme]);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
}

export function App() {
  useThemeAndLang();
  const prefs = usePrefs();

  useEffect(() => {
    void recordOpen();
  }, []);

  // Hash routing (#/closet): works on any static host with no server rewrites.
  return (
    <Router hook={useHashLocation}>
      {prefs === undefined ? (
        <div className="min-h-dvh" aria-busy="true" />
      ) : !prefs.onboardedAt ? (
        <Onboarding />
      ) : (
        <div className="mx-auto min-h-dvh max-w-lg pb-24">
          <OfflineBanner />
          <main id="main">
            <Switch>
              <Route path="/" component={Planner} />
              <Route path="/closet" component={Closet} />
              <Route path="/add" component={AddItems} />
              <Route path="/build" component={Builder} />
              <Route path="/me" component={Me} />
              <Route path="/privacy" component={Privacy} />
              <Route path="/about" component={About} />
              <Route path="/stats" component={StatsPage} />
              <Route path="/check" component={Check} />
              <Route path="/me-model" component={MeModel} />
              <Route path="/gaps" component={Gaps} />
              <Route path="/remix/:id">{(p) => <Remix id={decodeURIComponent(p.id)} />}</Route>
              <Route>
                <Planner />
              </Route>
            </Switch>
          </main>
          <TabBar />
        </div>
      )}
      <Toast />
    </Router>
  );
}
