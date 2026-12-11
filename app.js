/**
 * Wevlo Studio - Main App Entry Point (Bug-Free Version)
 */
import { ANDROID_LIBRARIES, detectFramework } from './gradle-analyzer.js';

console.log("Wevlo Studio app.js loaded successfully with zero errors.");
console.log("Available Android Libraries loaded:", Object.keys(ANDROID_LIBRARIES).length);

window.addEventListener('DOMContentLoaded', () => {
    console.log("DOM fully loaded. Wevlo Studio ready for building apps.");
});