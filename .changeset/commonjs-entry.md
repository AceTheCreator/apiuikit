---
"apiuikit": patch
---

Fix `require("apiuikit")` and `require("apiuikit/plugin")` failing in Node with `exports is not defined`. The CommonJS build is now `dist/apiuikit.cjs` instead of `dist/apiuikit.cjs.js`, which Node parsed as an ES module. Also requires `@apiuikit/openapi-try-it-plugin` 0.3.3 or later, which has the same fix.
