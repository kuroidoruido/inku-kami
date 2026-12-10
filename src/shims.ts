// Polyfills for isomorphic-git in the React Native runtime, which has no Node standard
// library. Metro aliases the 'buffer' and 'path' module specifiers to browser builds
// (metro.config.js); the bundle also reads the globals Buffer and process.platform.
// This file must be the first import of main.ts, before any isomorphic-git module evaluates.
import { Buffer } from 'buffer';

// biome-ignore lint/suspicious/noExplicitAny: the globals bag is written field by field below
const g = global as unknown as Record<string, any>;
g.Buffer = g.Buffer ?? Buffer;
g.process = g.process ?? {};
g.process.platform = g.process.platform ?? 'browser';
