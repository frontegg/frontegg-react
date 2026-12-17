import { createContext, createElement, FC, ReactNode, useContext } from 'react';

// `require` is declared locally so the build does not depend on @types/node.
// It is intentionally kept as literal `require('<name>')` calls inside try/catch blocks: bundlers
// (webpack, esbuild/Vite, rollup-plugin-commonjs) treat those as optional dependencies, so a missing
// package does not fail the consumer's build and is simply skipped at runtime.
declare const require: (id: string) => any;

type BrowserRouterProps = {
  basename?: string;
  children?: ReactNode;
};

/**
 * The subset of the React Router API used by the SDK. Pass `import * as ReactRouter from 'react-router'`
 * (React Router v8) to `FronteggProvider` via the `router` prop to select the router explicitly.
 */
export type ReactRouterModule = {
  BrowserRouter: any;
  useLocation: any;
  useInRouterContext?: any;
  useNavigate?: any;
  useHistory?: any;
};

const isRouterModule = (module: any): module is ReactRouterModule => !!module && !!module.BrowserRouter;

/**
 * Picks the module that holds the router API: `react-router-dom` when it is installed (v5/v6/v7),
 * otherwise `react-router` (v8). Returns `null` when neither is usable. It never throws.
 */
export const selectRouterModule = (routerDom: any, router: any): ReactRouterModule | null => {
  if (isRouterModule(routerDom)) {
    return routerDom;
  }
  if (isRouterModule(router)) {
    return router;
  }
  return null;
};

let defaultRouterModule: ReactRouterModule | null | undefined;

/**
 * Lazily resolves the router that is auto-detected from the installed packages (nothing is resolved at import time).
 * `react-router` is only tried when `react-router-dom` is absent.
 */
const getDefaultRouterModule = (): ReactRouterModule | null => {
  if (defaultRouterModule !== undefined) {
    return defaultRouterModule;
  }

  let reactRouterDom: any;
  let reactRouter: any;

  // React Router v5, v6 and v7 expose the router API from `react-router-dom`.
  try {
    reactRouterDom = require('react-router-dom');
  } catch (e) {
    reactRouterDom = undefined;
  }

  // React Router v8 removed `react-router-dom`; everything is exported from `react-router`.
  if (!isRouterModule(reactRouterDom)) {
    try {
      reactRouter = require('react-router');
    } catch (e) {
      reactRouter = undefined;
    }
  }

  defaultRouterModule = selectRouterModule(reactRouterDom, reactRouter);
  return defaultRouterModule;
};

/**
 * Holds the router module explicitly chosen through the `router` prop of `FronteggProvider`.
 * When set, it takes precedence over the auto-detected module, so a `react-router-dom` copy that is hoisted
 * from another dependency is never used.
 */
const RouterModuleContext = createContext<ReactRouterModule | undefined>(undefined);
export const RouterModuleProvider = RouterModuleContext.Provider;

const useRouterModule = (): ReactRouterModule | null => {
  const selected = useContext(RouterModuleContext);
  return selected || getDefaultRouterModule();
};

const useRequiredRouterModule = (): ReactRouterModule => {
  const routerModule = useRouterModule();
  if (!routerModule || !routerModule.BrowserRouter) {
    throw new Error(
      '@frontegg/react could not find a React Router. Install "react-router-dom" (v5-v7), or pass the router ' +
        'module through the "router" prop of FronteggProvider (e.g. `import * as ReactRouter from "react-router"` ' +
        'for v8), or pass your own "history" object.'
    );
  }
  return routerModule;
};

export type Path = string;

type Location = {
  pathname: string;
  search: string;
  state: any;
  hash: string;
  key?: string;
};

type LocationDescriptor = string | Location;

export type UseHistory = {
  push(path: Path, state?: any): void;
  push(location: LocationDescriptor): void;
  replace(path: Path, state?: any): void;
  replace(location: LocationDescriptor): void;
};

export const BrowserRouter: FC<BrowserRouterProps> = (props) => {
  const routerModule = useRequiredRouterModule();
  return createElement(routerModule.BrowserRouter, props);
};

export const useLocation = (): { pathname: string; search: string } => useRequiredRouterModule().useLocation();

export const useHistory = (): UseHistory => {
  const routerModule = useRouterModule();
  if (!routerModule) {
    // No router is available: the app is expected to provide its own `history`.
    return (undefined as unknown) as UseHistory;
  }

  const navigate = routerModule.useInRouterContext?.() ? routerModule.useNavigate?.() : null;
  const history = routerModule.useHistory?.();

  if (navigate) {
    const push = (path: Path, state?: any): void => {
      if (state) {
        navigate(path, { state });
      } else {
        navigate(path);
      }
    };

    const replace = (path: Path, state?: any): void => {
      navigate(path, { state, replace: true });
    };

    return { push, replace };
  }
  return history;
};
