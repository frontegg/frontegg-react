const missingModule = (name: string) => () => {
  throw new Error(`Cannot find module '${name}'`);
};

const loadRouterProxy = (mocks: { 'react-router-dom'?: () => any; 'react-router'?: () => any }) => {
  jest.resetModules();
  Object.entries(mocks).forEach(([name, factory]) => jest.doMock(name, factory as () => any, { virtual: true }));
  const routerProxy: typeof import('./routerProxy') = require('./routerProxy');
  return routerProxy as typeof import('./routerProxy');
};

describe('routerProxy', () => {
  const { selectRouterModule } = loadRouterProxy({
    'react-router-dom': () => ({ BrowserRouter: () => null }),
  });

  afterEach(() => {
    jest.resetModules();
  });

  describe('selectRouterModule', () => {
    const routerDom = { BrowserRouter: 'dom-browser-router' };
    const router = { BrowserRouter: 'router-browser-router' };

    test('prefers react-router-dom when it is available', () => {
      expect(selectRouterModule(routerDom, router)).toBe(routerDom);
    });

    test('falls back to react-router when react-router-dom is missing', () => {
      expect(selectRouterModule(undefined, router)).toBe(router);
    });

    test('throws a descriptive error when neither package is available', () => {
      expect(() => selectRouterModule(undefined, undefined)).toThrow(/react-router-dom.*react-router/);
    });
  });

  describe('module resolution', () => {
    test('uses react-router-dom (v5-v7) when it is installed', () => {
      const dom = { BrowserRouter: () => null, useLocation: jest.fn(() => ({ pathname: '/dom', search: '' })) };
      const router = jest.fn(() => ({ BrowserRouter: () => null }));
      const { BrowserRouter, useLocation } = loadRouterProxy({ 'react-router-dom': () => dom, 'react-router': () => router() });

      expect(BrowserRouter).toBe(dom.BrowserRouter);
      expect(useLocation()).toEqual({ pathname: '/dom', search: '' });
      expect(router).not.toHaveBeenCalled();
    });

    test('uses react-router (v8) when react-router-dom is not installed', () => {
      const router = { BrowserRouter: () => null, useLocation: jest.fn(() => ({ pathname: '/rr', search: '?a=1' })) };
      const { BrowserRouter, useLocation } = loadRouterProxy({
        'react-router-dom': missingModule('react-router-dom'),
        'react-router': () => router,
      });

      expect(BrowserRouter).toBe(router.BrowserRouter);
      expect(useLocation()).toEqual({ pathname: '/rr', search: '?a=1' });
    });

    test('throws when neither react-router-dom nor react-router is installed', () => {
      expect(() =>
        loadRouterProxy({
          'react-router-dom': missingModule('react-router-dom'),
          'react-router': missingModule('react-router'),
        })
      ).toThrow(/requires "react-router-dom"/);
    });

    test('useHistory navigates through useNavigate (v6+) and keeps the v5 useHistory path', () => {
      const navigate = jest.fn();
      const v6 = { BrowserRouter: () => null, useInRouterContext: () => true, useNavigate: () => navigate };
      loadRouterProxy({ 'react-router-dom': missingModule('react-router-dom'), 'react-router': () => v6 })
        .useHistory()
        .push('/a', { x: 1 });
      expect(navigate).toHaveBeenCalledWith('/a', { state: { x: 1 } });

      const v5History = { push: jest.fn(), replace: jest.fn() };
      const v5 = { BrowserRouter: () => null, useHistory: () => v5History };
      expect(loadRouterProxy({ 'react-router-dom': () => v5 }).useHistory()).toBe(v5History);
    });
  });
});
