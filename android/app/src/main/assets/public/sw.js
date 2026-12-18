/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-8d0d8005'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "8f54f88d8b0f4304c52a4eabba157b12"
  }, {
    "url": "pwa-512x512.png",
    "revision": "3c6df5c36a0f14864a40dfad540a32e9"
  }, {
    "url": "pwa-192x192.png",
    "revision": "026671c14e01949f45a2f0503a23a117"
  }, {
    "url": "manifest.webmanifest",
    "revision": "b4283d9df3ac35457dcf18eaf9b5e4b4"
  }, {
    "url": "index.html",
    "revision": "97ddf802a5663d0d2d4a83cdbff2b92d"
  }, {
    "url": "icon.svg",
    "revision": "a0f4a82c2bafa044687063cbf3737885"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "28fbf68917867d0f68e7e2eb8a1702b6"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/web-oWZW6bTl.js",
    "revision": null
  }, {
    "url": "assets/web-BlF3-S3G.js",
    "revision": null
  }, {
    "url": "assets/noto-sans-devanagari-devanagari-700-normal-3-5MhxeQ.woff2",
    "revision": null
  }, {
    "url": "assets/noto-sans-devanagari-devanagari-700-normal-22nvNYos.woff",
    "revision": null
  }, {
    "url": "assets/noto-sans-devanagari-devanagari-600-normal-EPezCIjm.woff2",
    "revision": null
  }, {
    "url": "assets/noto-sans-devanagari-devanagari-600-normal-Dtupgvsl.woff",
    "revision": null
  }, {
    "url": "assets/noto-sans-devanagari-devanagari-500-normal-DRW-tU1m.woff",
    "revision": null
  }, {
    "url": "assets/noto-sans-devanagari-devanagari-500-normal-B-jOcx7y.woff2",
    "revision": null
  }, {
    "url": "assets/noto-sans-devanagari-devanagari-400-normal-yv3M94G_.woff2",
    "revision": null
  }, {
    "url": "assets/noto-sans-devanagari-devanagari-400-normal-C3l858Lb.woff",
    "revision": null
  }, {
    "url": "assets/index-D_ApY0x7.css",
    "revision": null
  }, {
    "url": "assets/index-Bm-9RSvz.js",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "28fbf68917867d0f68e7e2eb8a1702b6"
  }, {
    "url": "icon.svg",
    "revision": "a0f4a82c2bafa044687063cbf3737885"
  }, {
    "url": "pwa-192x192.png",
    "revision": "026671c14e01949f45a2f0503a23a117"
  }, {
    "url": "pwa-512x512.png",
    "revision": "3c6df5c36a0f14864a40dfad540a32e9"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "8f54f88d8b0f4304c52a4eabba157b12"
  }, {
    "url": "manifest.webmanifest",
    "revision": "b4283d9df3ac35457dcf18eaf9b5e4b4"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(({
    sameOrigin,
    url,
    request
  }) => sameOrigin && request.method === "GET" && !url.pathname.endsWith("sw.js") && !url.search.includes("dev-sw"), new workbox.NetworkFirst({
    "cacheName": "same-origin-app-cache",
    "networkTimeoutSeconds": 3,
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 250,
      maxAgeSeconds: 2592000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
