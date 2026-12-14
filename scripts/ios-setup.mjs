#!/usr/bin/env node
/**
 * Make the generated iOS project Ethos's (DECISIONS #570). Run it on the
 * Mac after `npx cap add ios`, and again after any `npx cap sync ios` (it
 * is safe twice: every edit writes its whole value). docs/native/ios.md
 * step 3.
 *
 *   1. Copies native/ios/ over ios/: the app icon, the launch face and its
 *      ground (asset catalogs), the launch screen, CapacitorView.swift
 *      with Ethos's ground for the web view, and App.entitlements (Sign in
 *      with Apple).
 *   2. Removes the template's Splash image set, which nothing shows now.
 *   3. Writes Ethos's keys into ios/App/App/Info.plist (scripts/ios-plist.mjs):
 *      the name, the mic and camera words, the sign-in scheme, the
 *      app-bound domains, portrait only, the export answer.
 *   4. Makes the target iPhone only and signs it with App.entitlements.
 *
 *     node scripts/ios-setup.mjs
 */

import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ethosPlist, ethosProject } from "./ios-plist.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ios = path.join(root, "ios");
const plist = path.join(ios, "App/App/Info.plist");
const pbx = path.join(ios, "App/App.xcodeproj/project.pbxproj");

if (!existsSync(plist) || !existsSync(pbx)) {
  console.error("No iOS project yet. Run `npx cap add ios` first (docs/native/ios.md, step 2).");
  process.exit(1);
}

cpSync(path.join(root, "native/ios"), ios, { recursive: true });
rmSync(path.join(ios, "App/App/Assets.xcassets/Splash.imageset"), { recursive: true, force: true });

const before = readFileSync(plist, "utf8");
const after = ethosPlist(before);
if (after !== before) writeFileSync(plist, after);

const proj = readFileSync(pbx, "utf8");
const projAfter = ethosProject(proj);
if (projAfter !== proj) writeFileSync(pbx, projAfter);

console.log("ios/ is Ethos's: icon, launch screen, ground, Info.plist keys, iPhone only, entitlements.");
