<br />
<div align="center">
<img src="https://fronteggstuff.blob.core.windows.net/frongegg-logos/logo-transparent.png" alt="Frontegg Logo" width="400" height="90">

<h3 align="center">Frontegg React.js</h3>

  <p align="center">
    Frontegg is a web platform where SaaS companies can set up their fully managed, scalable and brand aware - SaaS features and integrate them into their SaaS portals in up to 5 lines of code.
    <br />
</div>

## Installation

Use the package manager [npm](https://www.npmjs.com/) to install frontegg React.JS library.

```bash
npm install @frontegg/react react-router-dom
```

### React Router support

`@frontegg/react` works with React Router v5, v6 and v7 through `react-router-dom`, which is a peer dependency.
No extra configuration is needed.

#### React Router v8

React Router v8 no longer publishes `react-router-dom` and exports everything from `react-router` (v8 requires
React 19.2.7 or later). Pass the router module your app uses to `FronteggProvider` through the `router` prop:

```js
import * as ReactRouter from 'react-router';
import { FronteggProvider } from '@frontegg/react';

<FronteggProvider router={ReactRouter} contextOptions={{ baseUrl: '...' }}>
  <App />
</FronteggProvider>;
```

The explicit `router` prop is recommended on v8 because a `react-router-dom` copy can still end up in your
`node_modules` (it is a peer dependency of this package, and other dependencies may pull it in). Without the prop,
`@frontegg/react` auto-detects `react-router-dom` first and may then use that copy instead of your v8 router, which
leads to two routers being mounted. With the prop, only the module you pass is used. The module must provide at least
`BrowserRouter`, `useLocation`, `useInRouterContext` and `useNavigate`.

When `react-router-dom` is not installed at all, `@frontegg/react` falls back to `react-router` automatically.
You can also skip the router detection entirely by passing your own `history` prop.

## Configuration

Wrap your root component with `Frontegg Provider`:

```js
import React from 'react';
import ReactDOM from 'react-dom'; // For react 17
// For react 18: import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

import { FronteggProvider } from '@frontegg/react';

const contextOptions = {
  baseUrl: 'https://[YOUR_SUBDOMAIN].frontegg.com',
  clientId: '[YOUR-CLIENT-ID]'
};

// For react 18: 
// const root = ReactDOM.createRoot(document.getElementById('root'));
// root.render(
ReactDOM.render(
    <FronteggProvider contextOptions={contextOptions} hostedLoginBox={true}>
        <App />
    </FronteggProvider>,
    document.getElementById('root')
);
```
In order to get your subDomain and clientId, visit our portal.

### Redirect to login

Using the Frontegg useAuth hook, you can determine whether a user is authenticated or not.
If the user is not authenticated, you can redirect the user to login via the useLoginWithRedirect hook as shown below.

```js
import './App.css';
// import { useEffect } from 'react';
import { ContextHolder } from '@frontegg/rest-api';
import { useAuth, useLoginWithRedirect } from '@frontegg/react';

function App() {
  const { user, isAuthenticated } = useAuth();
  const loginWithRedirect = useLoginWithRedirect();

  // Uncomment this to redirect to login automatically
  // useEffect(() => {
  //   if (!isAuthenticated) {
  //     loginWithRedirect();
  //   }
  // }, [isAuthenticated, loginWithRedirect]);

  const logout = () => {
    const baseUrl = ContextHolder.getContext().baseUrl;
    window.location.href = `${baseUrl}/oauth/logout?post_logout_redirect_uri=${window.location}`;
  };

  return (
    <div className='App'>
      {isAuthenticated ? (
        <div>
          <div>
            <img src={user?.profilePictureUrl} alt={user?.name} />
          </div>
          <div>
            <span>Logged in as: {user?.name}</span>
          </div>
          <div>
            <button onClick={() => alert(user.accessToken)}>What is my access token?</button>
          </div>
          <div>
            <button onClick={() => logout()}>Click to logout</button>
          </div>
        </div>
      ) : (
        <div>
          <button onClick={() => loginWithRedirect()}>Click me to login</button>
        </div>
      )}
    </div>
  );
}

export default App;
```

## Integrate Admin Portal

Opening the Admin Portal is available via the following code snippet.

```js
import { AdminPortal } from '@frontegg/react'

const handleClick = () => {
  AdminPortal.show();
};

<button onClick={handleClick}>Settings</button>
```
