"use strict";

const fs = require("fs");
const path = require("path");

const cssPath = path.join(__dirname, "..", "css", "tailwind.css");
let css = fs.readFileSync(cssPath, "utf8");

// Fix Tailwind CSS v3 Preflight lint warnings in VS Code CSS validator:
// 1. Add standard `appearance` alongside `-webkit-appearance` on button/search resets.
// 2. Remove `vertical-align:middle` on the `display:block` media reset rule.
const replacements = [
  [
    "{-webkit-appearance:button;background-color:transparent;background-image:none}",
    "{-webkit-appearance:button;appearance:button;background-color:transparent;background-image:none}",
  ],
  [
    "[type=search]{-webkit-appearance:textfield;outline-offset:-2px}",
    "[type=search]{-webkit-appearance:textfield;appearance:textfield;outline-offset:-2px}",
  ],
  [
    "audio,canvas,embed,iframe,img,object,svg,video{display:block;vertical-align:middle}",
    "audio,canvas,embed,iframe,img,object,svg,video{display:block}",
  ],
];

for (const [target, replacement] of replacements) {
  css = css.replace(target, replacement);
}

fs.writeFileSync(cssPath, css, "utf8");
