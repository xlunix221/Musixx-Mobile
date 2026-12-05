const fs = require('fs');
const path = require('path');

const targetFile = path.join(
  __dirname,
  '..',
  'node_modules',
  'expo-modules-jsi',
  'apple',
  'Sources',
  'ExpoModulesJSI',
  'Runtime',
  'Values',
  'JavaScriptObject.swift',
);

if (!fs.existsSync(targetFile)) {
  process.exit(0);
}

const original = fs.readFileSync(targetFile, 'utf8');
const alreadyPatched = original.includes('let slot = UncheckedSendable(slotPtr)');
if (alreadyPatched) {
  console.log('[fix-expo-jsi-swift] JavaScriptObject.swift already patched.');
  process.exit(0);
}

const searchBlock = `    // The isolated closure below runs synchronously on this thread.
    nonisolated(unsafe) let slot = buffer.baseAddress!
    expo.emplaceUndefined(slot)
    defer {
      expo.destroyValues(slot, 1)
    }
    // The runtime can't be deallocated during a call on its JavaScript thread, so it's borrowed without
    // a retain.
    try runtime._withUnsafeGuaranteedRef { runtime in
      try JavaScriptActor.assumeIsolated {
        try encode(JavaScriptValue.Slot(slot), runtime)
      }
    }
    body(slot.pointee)`;

const replaceBlock = `    // The isolated closure below runs synchronously on this thread.
    let slotPtr = buffer.baseAddress!
    let slot = UncheckedSendable(slotPtr)
    expo.emplaceUndefined(slotPtr)
    defer {
      expo.destroyValues(slotPtr, 1)
    }
    // The runtime can't be deallocated during a call on its JavaScript thread, so it's borrowed without
    // a retain.
    try runtime._withUnsafeGuaranteedRef { runtime in
      try JavaScriptActor.assumeIsolated {
        try encode(JavaScriptValue.Slot(slot.value), runtime)
      }
    }
    body(slotPtr.pointee)`;

const eol = original.includes('\r\n') ? '\r\n' : '\n';
const normalized = original.replace(/\r\n/g, '\n');

if (!normalized.includes(searchBlock)) {
  console.warn('[fix-expo-jsi-swift] Expected snippet not found in JavaScriptObject.swift; skipping.');
  process.exit(0);
}

const updated = normalized.replace(searchBlock, replaceBlock).replace(/\n/g, eol);
fs.writeFileSync(targetFile, updated, 'utf8');
console.log('[fix-expo-jsi-swift] Patched JavaScriptObject.swift for Xcode 26.2+ / Swift 6.2 strict concurrency.');
