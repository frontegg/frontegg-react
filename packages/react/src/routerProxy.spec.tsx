import 'whatwg-fetch';

type Factory = () => any;
type Mocks = { 'react-router-dom'?: Factory; 'react-router'?: Factory };

const missingModule = (name: string) => () => {
  throw new Error(`Cannot find module '${name}'`);
};

/**
 * Loads fresh copies of react, the testing library and the SDK, so every test starts from an empty module
 * registry (the router resolution is memoized per module instance) and with the given router packages "installed".
 */
const load = (mocks: Mocks) => {
  jest.resetModules();
  Object.entries(mocks).forEach(([name, factory]) => jest.doMock(name, factory as Factory, { virtual: true }));
  const React: typeof import('react') = require('react');
  const ReactDOM: typeof import('react-dom') = require('react-dom');
  const { act }: typeof import('react-dom/test-utils') = require('react-dom/test-utils');
  // @testing-library/react registers an afterEach hook on import, which cannot happen inside a test
  const container = document.createElement('div');
  const render = (element: any) => {
    act(() => {
      ReactDOM.render(element, container);
    });
    return { unmount: () => act(() => void ReactDOM.unmountComponentAtNode(container)) };
  };
  const routerProxy: typeof import('./routerProxy') = require('./routerProxy');
  const { FronteggProvider }: typeof import('./FronteggProvider') = require('./FronteggProvider');
  return { React, render, routerProxy, FronteggProvider };
};

const passThroughRouter = () => jest.fn(({ children }: any) => children ?? null);

const fakeRouter = (name: string) => ({
  BrowserRouter: passThroughRouter(),
  useLocation: jest.fn(() => ({ pathname: `/${name}`, search: '' })),
  useInRouterContext: jest.fn(() => false),
  useNavigate: jest.fn(),
});

const providerProps = { contextOptions: { baseUrl: 'mock-base-url' } };

describe('routerProxy', () => {
  afterEach(() => {
    jest.resetModules();
  });

  describe('selectRouterModule', () => {
    const { selectRouterModule } = load({ 'react-router-dom': () => fakeRouter('dom') }).routerProxy;
    const routerDom = { BrowserRouter: 'dom-browser-router' };
    const router = { BrowserRouter: 'router-browser-router' };

    test('prefers react-router-dom when it is available', () => {
      expect(selectRouterModule(routerDom, router)).toBe(routerDom);
    });

    test('falls back to react-router when react-router-dom is missing', () => {
      expect(selectRouterModule(undefined, router)).toBe(router);
    });

    test('returns null instead of throwing when neither package is available', () => {
      expect(selectRouterModule(undefined, undefined)).toBeNull();
    });
  });

  describe('automatic resolution (no `router` prop)', () => {
    test('uses react-router-dom (v5-v7) when it is installed, even if react-router is also resolvable', () => {
      const dom = fakeRouter('dom');
      const routerFactory = jest.fn(() => fakeRouter('router'));
      const { React, render, FronteggProvider } = load({ 'react-router-dom': () => dom, 'react-router': routerFactory });

      render(React.createElement(FronteggProvider, providerProps));

      expect(dom.BrowserRouter).toHaveBeenCalled();
      expect(dom.useLocation).toHaveBeenCalled();
      expect(routerFactory).not.toHaveBeenCalled();
    });

    test('falls back to react-router (v8) only when react-router-dom is not installed', () => {
      const router = fakeRouter('router');
      const { React, render, FronteggProvider } = load({
        'react-router-dom': missingModule('react-router-dom'),
        'react-router': () => router,
      });

      render(React.createElement(FronteggProvider, providerProps));

      expect(router.BrowserRouter).toHaveBeenCalled();
      expect(router.useLocation).toHaveBeenCalled();
    });

    test('useHistory keeps the v5 history path and the v6+ navigate path', () => {
      const v5History = { push: jest.fn(), replace: jest.fn() };
      const v5 = { BrowserRouter: () => null, useHistory: () => v5History };
      let loaded = load({ 'react-router-dom': () => v5 });
      let result: any;
      const Probe = (useHistory: () => any) => () => {
        result = useHistory();
        return null;
      };
      loaded.render(loaded.React.createElement(Probe(loaded.routerProxy.useHistory)));
      expect(result).toBe(v5History);

      const navigate = jest.fn();
      const v6 = { BrowserRouter: () => null, useInRouterContext: () => true, useNavigate: () => navigate };
      loaded = load({ 'react-router-dom': () => v6 });
      loaded.render(loaded.React.createElement(Probe(loaded.routerProxy.useHistory)));
      result.push('/a', { x: 1 });
      expect(navigate).toHaveBeenCalledWith('/a', { state: { x: 1 } });
    });
  });

  describe('explicit `router` prop (mixed dependency tree)', () => {
    test('uses the given router and never touches a hoisted react-router-dom', () => {
      const hoistedDomFactory = jest.fn(() => fakeRouter('hoisted-dom'));
      const v8 = fakeRouter('v8');
      const { React, render, FronteggProvider } = load({
        'react-router-dom': hoistedDomFactory,
        'react-router': () => v8,
      });

      render(React.createElement(FronteggProvider, { ...providerProps, router: v8 }));

      expect(v8.BrowserRouter).toHaveBeenCalled();
      expect(v8.useLocation).toHaveBeenCalled();
      expect(hoistedDomFactory).not.toHaveBeenCalled();
    });

    test('works inside the app router of the given module without mounting a second router', () => {
      const hoistedDomFactory = jest.fn(() => fakeRouter('hoisted-dom'));
      const navigate = jest.fn();
      const v8 = { ...fakeRouter('v8'), useInRouterContext: () => true, useNavigate: () => navigate };
      const { React, render, FronteggProvider } = load({ 'react-router-dom': hoistedDomFactory });

      render(React.createElement(FronteggProvider, { ...providerProps, router: v8 }));

      expect(v8.BrowserRouter).not.toHaveBeenCalled();
      expect(hoistedDomFactory).not.toHaveBeenCalled();
    });
  });

  describe('no router installed', () => {
    const none = {
      'react-router-dom': missingModule('react-router-dom'),
      'react-router': missingModule('react-router'),
    };

    test('does not throw at import time', () => {
      expect(() => load(none)).not.toThrow();
    });

    test('does not throw when the app passes its own `history`', () => {
      const { React, render, FronteggProvider } = load(none);
      const history = { push: jest.fn(), replace: jest.fn() };

      expect(() => render(React.createElement(FronteggProvider, { ...providerProps, history }))).not.toThrow();
    });

    test('throws a clear error only when a router is actually needed', () => {
      const { React, render, FronteggProvider } = load(none);
      const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);

      expect(() => render(React.createElement(FronteggProvider, providerProps))).toThrow(/"router" prop/);
      consoleError.mockRestore();
    });
  });
});
