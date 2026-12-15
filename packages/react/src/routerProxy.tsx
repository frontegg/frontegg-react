import { FC, ReactNode } from 'react';

// `require` is declared locally so the build does not depend on @types/node.
// It is intentionally kept as literal `require('<name>')` calls inside try/catch blocks: bundlers
// (webpack, esbuild/Vite, rollup-plugin-commonjs) treat those as optional dependencies, so a missing
// package does not fail the consumer's build and is simply skipped at runtime.
declare const require: (id: string) => any;

type BrowserRouterProps = {
  basename?: string;
  children?: ReactNode;
};

let reactRouterDom: any;
let reactRouter: any;

// React Router v5, v6 and v7 expose the router API from `react-router-dom`.
try {
  reactRouterDom = require('react-router-dom');
} catch (e) {
  reactRouterDom = undefined;
}

// React Router v8 removed `react-router-dom`; everything is exported from `react-router`.
// It is only needed when `react-router-dom` is not installed.
if (!reactRouterDom || !reactRouterDom.BrowserRouter) {
  try {
    reactRouter = require('react-router');
  } catch (e) {
    reactRouter = undefined;
  }
}

/**
 * Picks the module that holds the router API: `react-router-dom` when it is installed (v5/v6/v7),
 * otherwise `react-router` (v8).
 */
export const selectRouterModule = (routerDom: any, router: any): any => {
  if (routerDom && routerDom.BrowserRouter) {
    return routerDom;
  }
  if (router && router.BrowserRouter) {
    return router;
  }
  throw new Error('@frontegg/react requires "react-router-dom" (v5-v7) or "react-router" (v8+) to be installed');
};

const ReactRouter = selectRouterModule(reactRouterDom, reactRouter);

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

export const BrowserRouter: FC<BrowserRouterProps> = ReactRouter.BrowserRouter as FC<BrowserRouterProps>;

export const useLocation = (): { pathname: string; search: string } => ReactRouter.useLocation();

export const useHistory = (): UseHistory => {
  const navigate = ReactRouter.useInRouterContext?.() ? ReactRouter.useNavigate?.() : null;
  const history = ReactRouter.useHistory?.();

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
