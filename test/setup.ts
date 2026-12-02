// Setup for the component and store tests (the jsdom project).
import { Blob as NodeBlob } from 'node:buffer'
import 'fake-indexeddb/auto'

// jsdom's Blob cannot be cloned into fake-indexeddb; Node's own can, as a browser's
// real one would be. Images in these tests are made with `new Blob`, so they use it.
globalThis.Blob = NodeBlob as unknown as typeof Blob

// Object URLs get a unique stand-in, revoked as a no-op: the environment's own cannot
// read Node's Blob. Tests that check revocation spy on URL.revokeObjectURL.
let nextUrl = 0
URL.createObjectURL = () => `blob:test/${++nextUrl}`
URL.revokeObjectURL = () => undefined
